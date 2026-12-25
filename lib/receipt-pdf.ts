import { defaults } from './business'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { clock, dateLabel, type Visit } from './model'

export async function depositReceipt(v: Visit, shop = defaults) {
  if (!v.credit) throw new Error('No verified deposit is available.')
  const pdf = await PDFDocument.create()
  pdf.setTitle(shop.name + ' deposit acknowledgment ' + v.code)
  const page = pdf.addPage([595, 842])
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(0.08, 0.12, 0.2),
    blue = rgb(
      ...([1, 3, 5].map((i) => parseInt(shop.primary.slice(i, i + 2), 16) / 255) as [
        number,
        number,
        number,
      ]),
    )
  const safe = (text: string) =>
    [...text]
      .map((char) => {
        try {
          regular.encodeText(char)
          return char
        } catch {
          return '?'
        }
      })
      .join('')
  const draw = (text: string, y: number, size = 12, strong = false) => {
    const font = strong ? bold : regular
    let line = safe(text)
    while (font.widthOfTextAtSize(line, size) > 495 && line.length > 3) line = line.slice(0, -4) + '...'
    page.drawText(line, { x: 50, y, size, font, color: ink })
  }
  page.drawRectangle({ x: 50, y: 770, width: 495, height: 4, color: blue })
  draw(shop.name.toUpperCase(), 790, 16, true)
  draw('Deposit acknowledgment', 722, 24, true)
  draw('Booking reference: ' + v.code, 680)
  draw('Service: ' + v.title, 650)
  draw('Visit: ' + dateLabel(v.starts_at) + ' at ' + clock(v.starts_at), 625)
  draw('Payment method: GCash', 600)
  if (v.verified_at) draw('Recorded: ' + dateLabel(v.verified_at) + ' at ' + clock(v.verified_at), 575)
  const amount = (n: number) => shop.currency + ' ' + (n / 100).toFixed(2)
  draw('Full price', 520)
  page.drawText(amount(v.price), { x: 400, y: 520, size: 12, font: regular, color: ink })
  draw('Verified deposit', 492, 12, true)
  page.drawText(amount(v.credit), { x: 400, y: 492, size: 12, font: bold, color: ink })
  draw('Remaining balance', 464, 12, true)
  page.drawText(amount(Math.max(0, v.price - v.credit)), {
    x: 400,
    y: 464,
    size: 12,
    font: bold,
    color: ink,
  })
  draw('This acknowledges the recorded deposit. It is not a tax invoice.', 400, 10)
  draw(shop.receipt, 355, 11, true)
  draw([shop.location, shop.phone].filter(Boolean).join(' | '), 332, 10)
  return pdf.save()
}
