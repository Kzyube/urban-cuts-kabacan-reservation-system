import { expect, test, type Page } from '@playwright/test'
import { addDay, dayOf } from '../lib/model'
const day = (n: number) => addDay(dayOf(Date.now()), n)
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const overflow = async (p: Page) =>
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
    1,
  )
async function signin(p: Page, user = 'owner') {
  await p.goto('/staff/login')
  await p.getByLabel('Email address').fill(user + '@example.test')
  await p.getByLabel('Password', { exact: false }).first().fill('LibreBarber!2026')
  const documents: string[] = []
  const record = (request: import('@playwright/test').Request) => {
    if (request.isNavigationRequest()) documents.push(request.url())
  }
  p.on('request', record)
  await button(p, 'Staff sign-in').click()
  await expect(p.getByText('Chairs right now')).toBeVisible()
  p.off('request', record)
  expect(documents).toEqual([])
}
async function checkout(p: Page, n: number) {
  await p.goto('/book?service=regular')
  await button(p, 'See available times').click()
  await p.getByLabel('Calendar date').fill(day(n))
  await p.locator('.time').first().click()
  await button(p, 'Continue').click()
  await p.getByLabel('Your name').fill(n === 4 ? 'Alex Test' : 'Test Guest')
  await p.getByLabel('Mobile number').fill('0912 000 00' + String(n).padStart(2, '0'))
}
test('focus and visibility events share one catalog refresh', async ({ page }) => {
  await page.goto('/book')
  await expect(button(page, 'See available times')).toBeVisible()
  let calls = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/api/catalog')) calls++
  })
  const refreshed = page.waitForResponse((r) => r.url().endsWith('/api/catalog'))
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('online'))
  })
  await refreshed
  expect(calls).toBe(1)
})
test('home and booking layouts fit 360, 390, tablet and desktop', async ({ page: p }) => {
  for (const width of [1440, 390, 360, 768]) {
    await p.setViewportSize({ width, height: width === 1440 ? 900 : 844 })
    await p.goto('/')
    await expect(p).toHaveTitle(/LibreBarber/)
    await expect(p.getByRole('link', { name: 'LibreBarber home' }).first()).toBeVisible()
    await expect(p.getByRole('link', { name: 'Get directions' })).toHaveCount(0)
    await expect(p.locator('body')).not.toContainText(/Urban Cuts|Kabacan/i)
    await expect(p.locator('h1')).toHaveText('Good cuts. Good days.')
    await p.evaluate(() => document.fonts.ready)
    await p.locator('.editorial-hero-photo').waitFor()
    await overflow(p)
    if ([1440, 390].includes(width)) await p.screenshot({ path: 'screenshots/home-' + width + '.png' })
    await p.getByRole('link', { name: /Kids’ haircut/ }).click()
    await expect(p.getByLabel(/Kids’ haircut/)).toBeChecked()
    await overflow(p)
    if (width === 390) await p.screenshot({ path: 'screenshots/booking-390.png' })
    await button(p, 'See available times').click()
    await p.getByLabel('Calendar date').fill(day(2))
    await expect(p.locator('.time').first()).toBeVisible()
    await overflow(p)
  }
})
test('editorial pages and mobile navigation fit', async ({ page: p }) => {
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.goto('/about')
  await expect(p.getByRole('heading', { name: 'Who we are' })).toBeVisible()
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: 'screenshots/about-1440.png' })
  await overflow(p)
  await p.goto('/journal')
  await expect(p.getByRole('heading', { name: 'The journal' })).toBeVisible()
  await p.screenshot({ path: 'screenshots/journal-1440.png' })
  await overflow(p)
  await p.setViewportSize({ width: 390, height: 844 })
  await p.getByRole('button', { name: 'Open menu' }).click()
  await p.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click()
  await expect(p.getByRole('heading', { name: 'Who we are' })).toBeVisible()
  await overflow(p)
  await p.goto('/journal')
  await p.getByRole('link', { name: /How to choose your next haircut/ }).click()
  await expect(p.getByRole('heading', { name: 'How to choose your next haircut' })).toBeVisible()
  await overflow(p)
  await p.getByRole('link', { name: 'All articles' }).click()
  await expect(p.getByRole('heading', { name: 'The journal' })).toBeVisible()
})
test('haircut guides, related articles and mobile menu navigation', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto('/styles/textured-crop')
  await expect(p.getByRole('heading', { name: 'Textured crop' })).toBeVisible()
  await expect(p.getByRole('heading', { name: 'Discuss with your barber' })).toBeVisible()
  await overflow(p)
  await p.getByRole('button', { name: 'Open menu' }).click()
  await p.keyboard.press('Escape')
  await expect(p.getByRole('button', { name: 'Open menu' })).toBeVisible()
  await p.goto('/journal/choose-your-haircut')
  await p.getByRole('link', { name: /What to know about a taper/ }).click()
  await expect(p.getByRole('heading', { name: 'What to know about a taper' })).toBeVisible()
  await overflow(p)
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.goto('/styles/textured-crop')
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: 'screenshots/style-guide-1440.png' })
})
test.describe('simulated floor', () => {
  // Keep mocked API requests visible to Playwright in WebKit.
  test.use({ serviceWorkers: 'block' })
  test('floor orders arrivals and confirms completion before changing attendance', async ({ page }) => {
    let attendance = 'checked-in'
    await page.route('**/api/calendar', async (route) => {
      const response = await route.fetch()
      const d = await response.json()
      const guest = {
        id: 'first',
        name: 'Dani',
        assigned: 'Marco',
        barber: 'marco',
        title: 'Cut',
        attendance,
        chair: 1,
        source: 'walk-in',
        duration: 30,
        cleanup: 5,
        starts_at: new Date(d.now).toISOString(),
        ends_at: new Date(d.now + 1800000).toISOString(),
        checked_in_at: new Date(d.now - 60000).toISOString(),
        service_started_at: new Date(d.now).toISOString(),
      }
      d.floor = [
        {
          ...guest,
          id: 'later',
          name: 'Sam',
          attendance: 'checked-in',
          checked_in_at: new Date(d.now).toISOString(),
        },
        guest,
      ]
      await route.fulfill({ response, json: d })
    })
    await page.route('**/api/attendance', async (route) => {
      const data = route.request().postDataJSON()
      expect(data.id).toBe('first')
      attendance = data.status
      await route.fulfill({ json: {} })
    })
    await signin(page)
    const waiting = page.locator('.floor-groups .floor-group').nth(1)
    await expect(waiting.locator('.floor-visit').first()).toContainText('Dani')
    await expect(waiting.getByText(/In line · #2/)).toContainText('35 min')
    await button(page, 'Start service for Dani').click()
    await button(page, 'Complete visit for Dani').click()
    await button(page, 'Keep open').click()
    expect(attendance).toBe('in-service')
    await button(page, 'Complete visit for Dani').click()
    await button(page, 'Finish Dani’s visit').click()
    await expect(page.locator('.floor-groups')).not.toContainText('Dani')
    expect(attendance).toBe('completed')
  })
})
test('booking time selection can be cleared', async ({ page: p }) => {
  await p.goto('/book?service=regular')
  await button(p, 'See available times').click()
  await p.getByLabel('Calendar date').fill(day(2))
  await p.locator('.time').first().click()
  await expect(p.getByText(/minute haircut · Philippine time/)).toBeVisible()
  await button(p, 'Clear').click()
  await expect(button(p, 'Continue')).toBeDisabled()
})
test('repeat booking and barber previews open the right steps', async ({ page: p }) => {
  await p.goto('/book?service=regular&repeat=1')
  await expect(p.getByRole('heading', { name: 'Pick a time' })).toBeVisible()
  await button(p, 'Return to Haircut').click()
  await p.getByText('Explore barber availability').click()
  await expect(p.getByText(/Next available ·|No times in the next 7 days/).first()).toBeVisible()
})
test('staff agenda and request filters display their summaries', async ({ page: p }) => {
  await p.setViewportSize({ width: 1440, height: 900 })
  await signin(p)
  await expect(p.getByLabel('Agenda summary')).toBeVisible()
  await p.screenshot({ path: 'screenshots/calendar-1440.png' })
  await button(p, 'Add a walk-in').click()
  await p.screenshot({ path: 'screenshots/staff-1440.png' })
  await button(p, 'Close panel').click()
  await p.goto('/staff/requests')
  await expect(p.getByLabel('Filter requests')).toBeVisible()
  await p.getByRole('button', { name: /^Requests ·/ }).click()
  await expect(p.getByRole('button', { name: /^Requests ·/ })).toHaveAttribute('aria-pressed', 'true')
  await p.getByRole('button', { name: /^All ·/ }).click()
})
test('visual calendar shows assigned visits and respects the barber filter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await signin(page)
  await page.getByLabel('Schedule date').fill(day(1))
  await expect(page.locator('.visit-row').filter({ hasText: 'Alex' })).toBeVisible()
  await button(page, 'Visual calendar').click()
  const calendar = page.getByLabel('Visual appointment calendar')
  await expect(calendar.locator('.timeline-track')).toHaveCount(3)
  await page.getByRole('button', { name: /Next visit ·/ }).click()
  await expect(calendar.locator('[data-upcoming]')).toBeFocused()
  const alex = calendar.getByRole('button', { name: /^Alex,/ })
  await expect(alex).toBeVisible()
  const filter = page.getByLabel('Filter by barber')
  await filter.selectOption({ label: 'Luis' })
  await expect(calendar.locator('.timeline-heading')).toHaveText(['Time', 'Luis'])
  await expect(alex).toHaveCount(0)
  await expect(calendar.getByRole('button', { name: /^Rafi,/ })).toBeVisible()
  await filter.selectOption({ label: 'Marco' })
  await alex.click()
  await expect(button(page, 'Close panel')).toBeVisible()
  await button(page, 'Close panel').click()
  await button(page, 'Agenda view').click()
  await expect(page.locator('.visit-row').filter({ hasText: 'Alex' })).toBeVisible()
})
test('staff mobile navigation and calendar sheets', async ({ page: p, browser }) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await signin(p)
  await button(p, 'Staff menu').click()
  await expect(p.getByRole('navigation', { name: 'Staff navigation' })).toBeVisible()
  await button(p, 'Close menu').click()
  await button(p, 'Add a walk-in').click()
  const sheet = p.getByRole('dialog', { name: 'Add a walk-in' })
  await expect(sheet).toBeVisible()
  await sheet.getByText('Use a ticket number instead of a name').click()
  await expect(sheet.getByLabel('First name or nickname')).toHaveValue(/^Walk-in [0-9A-F]{4}$/)
  await sheet.getByLabel('Source').selectOption('phone')
  await expect(sheet.getByLabel('First name or nickname')).toHaveValue('')
  await sheet.getByRole('button', { name: 'Close', exact: true }).click()
  const guest = await browser.newPage({ baseURL: 'http://127.0.0.1:3137' })
  await checkout(guest, 8)
  await guest.getByText('Request without a deposit').click()
  await button(guest, 'Send request').click()
  await expect(guest.getByRole('heading', { name: 'Awaiting approval' })).toBeVisible()
  await button(p, 'Staff menu').click()
  const documents: string[] = []
  p.on('request', (r) => {
    if (r.isNavigationRequest()) documents.push(r.url())
  })
  await p
    .getByRole('navigation', { name: 'Staff navigation' })
    .getByRole('link', { name: 'Requests & deposits' })
    .click()
  await p.locator('.queue-row').filter({ hasText: 'Test Guest' }).first().click()
  await expect(p.getByRole('dialog', { name: 'Request details' })).toBeVisible()
  expect(documents).toEqual([])
  await p
    .getByRole('dialog', { name: 'Request details' })
    .getByRole('button', { name: 'Close', exact: true })
    .click()
  await guest.close()
  await overflow(p)
  await button(p, 'Staff menu').click()
  await p
    .getByRole('navigation', { name: 'Staff navigation' })
    .getByRole('link', { name: 'Calendar' })
    .click()
  await p.setViewportSize({ width: 1440, height: 900 })
  await button(p, 'Visual calendar').click()
  await expect(p.locator('.timeline-grid')).toBeVisible()
  await button(p, 'Agenda view').click()
})
test('guest checkout retries lost response, fallback copy, second browser, staff match and receipt', async ({
  page: p,
  browser,
}) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await checkout(p, 3)
  let attempts = 0
  await p.route('**/api/book', async (route) => {
    if (attempts++ === 0) {
      const response = await route.fetch()
      expect(response.ok()).toBeTruthy()
      await route.abort()
    } else await route.continue()
  })
  const exchanges: string[] = []
  p.on('request', (r) => {
    if (r.url().endsWith('/api/exchange')) exchanges.push(r.url())
  })
  await button(p, 'Hold my slot for 10 min').click()
  await expect(p.getByText(/Connection lost/)).toBeVisible()
  await button(p, 'Hold my slot for 10 min').click()
  await expect(p.locator('.demo-qr')).toContainText('NO PAYMENT')
  await expect(p.getByText('Use the demo checkout')).toBeVisible()
  expect(exchanges).toEqual([])
  await button(p, 'Copy private link').click()
  const link = await p.locator('input[readonly]').inputValue()
  expect(link).toContain('/bookings#')
  const second = await browser.newPage()
  await second.goto(link)
  await expect(second.getByText('Slot held', { exact: true })).toBeVisible()
  await p.getByLabel('GCash transaction reference').fill('SIM331122')
  await button(p, 'Submit payment reference').click()
  await expect(p.getByRole('heading', { name: 'Checking payment' })).toBeVisible()
  await expect(p.getByText('₱120', { exact: true }).first()).toBeVisible()
  await overflow(p)
  const lead = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await signin(lead)
  await lead.getByText('Requests & deposits').click()
  await lead.getByText('Test Guest', { exact: true }).first().click()
  await lead.screenshot({ path: 'screenshots/requests-1440.png' })
  await button(lead, 'Show full reference').click()
  const ledger = await lead.getByText(/Simulated ledger/).innerText()
  const stamp = ledger.match(/\d{4}-\d\d-\d\d \d\d:\d\d/)![0].replace(' ', 'T')
  await lead.getByLabel('Reference', { exact: true }).fill('SIM331122')
  await lead.getByLabel('Amount (₱)').fill('50')
  await lead.getByLabel('Received in Manila').fill(stamp)
  await lead.getByRole('checkbox').first().check()
  await button(lead, 'Verify & confirm booking').click()
  await expect(lead.locator('.queue-row').filter({ hasText: 'Test Guest' })).toHaveCount(1)
  await second.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(second.getByRole('heading', { name: 'You’re booked!' })).toBeVisible()
  await expect(second.getByText('₱70', { exact: true })).toBeVisible()
  await expect(second.getByLabel('Arrival details')).toContainText('Change or cancel online by')
  await expect(second.getByText('Add to Google Calendar')).toHaveAttribute(
    'href',
    /^https:\/\/calendar.google.com\//,
  )
  const receipt = second.waitForEvent('download')
  await button(second, 'Download deposit receipt (PDF)').click()
  expect((await receipt).suggestedFilename()).toMatch(/^librebarber-deposit-.*\.pdf$/)
  await second.setViewportSize({ width: 390, height: 844 })
  await second.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await second.screenshot({ path: 'screenshots/confirmed-390.png', fullPage: true })
  await second.getByText('Reschedule', { exact: true }).click()
  await second.locator('dialog .time').last().click()
  await button(second, 'Save new time').click()
  await expect(second.locator('dialog')).toHaveCount(0)
  await expect(second.getByText('₱70', { exact: true })).toBeVisible()
  await button(second, 'Cancel booking').click()
  await button(second, 'Confirm cancellation').click()
  await expect(second.getByRole('heading', { name: 'Cancelled' })).toBeVisible()
  await expect(second.getByRole('heading', { name: 'Refund status' })).toBeVisible()
  await lead.close()
  await second.close()
})
test('waitlist recipient can claim the exact released slot from their account', async ({
  page,
  browser,
  baseURL,
}) => {
  const owner = await browser.newPage()
  const post = async (p: Page, action: string, data: object = {}) => {
    const response = await p.request.post(baseURL + '/api/' + action, {
      data,
      headers: { origin: baseURL!, 'X-LibreBarber': '1' },
    })
    expect(response.ok()).toBeTruthy()
    return response.json()
  }
  await post(owner, 'login', { email: 'owner@example.test', password: 'LibreBarber!2026', staff: true })
  const { team } = await post(page, 'catalog')
  const barber = team.find((member: { name: string }) => member.name === 'Marco').id
  const slot = { service: 'regular', day: day(9), barber }
  const { times } = await post(page, 'slots', slot)
  const { id } = await post(page, 'book', {
    ...slot,
    time: times[0],
    name: 'Waitlist fixture',
    phone: '09001110001',
    mode: 'request',
    price: 12000,
    deposit: 5000,
    duration: 30,
    cleanup: 0,
    key: crypto.randomUUID(),
  })
  await post(owner, 'approve', { id })
  await post(page, 'login', {
    email: 'customer@example.test',
    password: 'LibreBarber!2026',
    staff: false,
  })
  await post(page, 'waitjoin', slot)
  await post(owner, 'cancel', { id })
  await page.goto('/account')
  await page.getByText('Book this time', { exact: true }).first().click()
  await expect(page.locator('.time[aria-pressed=true]')).toHaveCount(1)
  await button(page, 'Continue').click()
  await page.getByLabel('Your name').fill('Waitlist guest')
  await page.getByLabel('Mobile number').fill('09001110002')
  await page.getByText('Request without a deposit').click()
  await button(page, 'Send request').click()
  await expect(page.getByRole('heading', { name: 'Awaiting approval' })).toBeVisible()
  expect((await post(page, 'waitlist')).alerts).toHaveLength(0)
  await owner.close()
})
test('signed-in unpaid request, approval, profile and history', async ({ page: p, browser }) => {
  await p.goto('/account')
  await button(p, 'Create account').click()
  await p.getByLabel('Email address').fill('alex@example.test')
  await p.locator('input[type=password]').fill('ExampleTest#254')
  await button(p, 'Create account').click()
  await p.getByLabel('Name', { exact: true }).fill('Alex Test')
  await p.getByLabel('Mobile number').fill('+639120000081')
  await button(p, 'Save contact details').click()
  await expect(p.getByText('Contact details saved.')).toBeVisible()
  await checkout(p, 4)
  await p.getByText('Request without a deposit').click()
  await button(p, 'Send request').click()
  await expect(p.getByRole('heading', { name: 'Awaiting approval' })).toBeVisible()
  const lead = await browser.newPage()
  await signin(lead, 'marco')
  await lead.getByText('Requests & deposits').click()
  await lead.locator('.queue-row').filter({ hasText: 'Alex Test' }).click()
  await button(lead, 'Approve request').click()
  await expect(lead.locator('.queue-row').filter({ hasText: 'Alex Test' })).toHaveCount(0)
  await p.reload()
  await expect(p.getByRole('heading', { name: 'You’re booked!' })).toBeVisible()
  await p.goto('/account')
  await expect(p.getByText('Book again')).toBeVisible()
  await lead.close()
})
test('staff access checks, schedule, walk-in, owner panels and mobile layouts', async ({
  page: p,
  browser,
}) => {
  await p.setViewportSize({ width: 1440, height: 900 })
  await signin(p)
  await p.getByLabel('Schedule date').fill(day(1))
  await expect(p.getByText('Alex', { exact: true })).toBeVisible()
  await button(p, 'Add a walk-in').click()
  await p.getByLabel('First name or nickname').fill('Counter')
  await expect(p.getByText('Earliest available time')).toBeVisible()
  await p.screenshot({ path: 'screenshots/calendar-1440.png' })
  await button(p, 'Add to calendar').click()
  await expect(p.getByText('Counter', { exact: true })).toBeVisible()
  await p.getByText('Counter', { exact: true }).click()
  await expect(p.getByText('Attendance opens on the appointment day.')).toBeVisible()
  await expect(button(p, 'Check in')).toHaveCount(0)
  await p.goto('/staff/requests')
  await expect(p.getByText('Review requests')).toBeVisible()
  await p.screenshot({ path: 'screenshots/requests-1440.png' })
  await p.setViewportSize({ width: 360, height: 800 })
  for (const route of ['calendar', 'requests', 'team', 'services', 'settings']) {
    await p.goto('/staff/' + route)
    await expect(p.locator('h1')).toBeVisible()
    await overflow(p)
  }
  const barber = await browser.newPage()
  await signin(barber, 'luis')
  await expect(barber.getByText('Requests & deposits')).toHaveCount(0)
  await barber.goto('/staff/settings')
  await expect(barber.getByText(/Access denied/)).toBeVisible()
  for (const action of ['admin', 'requests', 'upload', 'settings', 'maintenance-job']) {
    const status = await barber.evaluate(
      async (action) =>
        (
          await fetch('/api/' + action, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-LibreBarber': '1' },
            body: '{}',
          })
        ).status,
      action,
    )
    expect(status).toBe(403)
  }
  const response = await p.request.post('/api/settings', {
    data: {},
    headers: { origin: 'https://example.test', 'X-LibreBarber': '1' },
  })
  expect(response.status()).toBe(403)
  await barber.close()
})
test('full day, next free date, invalid link and offline retry', async ({ page: p }) => {
  const dayOff = day(6)
  await signin(p)
  const status = await p.evaluate(
    async (day) =>
      (
        await fetch('/api/hours', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-LibreBarber': '1' },
          body: JSON.stringify({ day, closed: false, opens: 540, closes: 550 }),
        })
      ).status,
    dayOff,
  )
  expect(status).toBe(200)
  await p.goto('/book')
  await button(p, 'See available times').click()
  await p.getByLabel('Calendar date').fill(dayOff)
  await expect(p.getByText(/No times left/)).toBeVisible()
  await p.getByText('Next available options').locator('..').getByRole('button').first().click()
  await expect(p.locator('.time[aria-pressed=true]')).toHaveCount(1)
  await p.getByLabel('Calendar date').fill(dayOff)
  await p.getByText(/Next free date/).click()
  await expect(p.locator('.time').first()).toBeVisible()
  await p.context().setOffline(true)
  await button(p, 'Next dates').click()
  await expect(p.getByText(/Connection lost/)).toBeVisible()
  await p.context().setOffline(false)
  await expect(p.locator('.time').first()).toBeVisible()
  await p.goto('/bookings#invalid-link')
  await expect(p.getByText(/invalid or has expired/)).toBeVisible()
  await expect(p.locator('.receipt')).toHaveCount(0)
})
test('owner updates services, hours, coverage and staff access with persistent changes', async ({
  page: p,
}) => {
  await signin(p)
  await p.goto('/staff/services')
  const regular = p.locator('section.panel').first()
  await regular.getByLabel('Cleanup (min)').fill('5')
  await regular.getByText('Save service').click()
  await expect(p.getByText('Changes saved.')).toBeVisible()
  await p.reload()
  await expect(p.getByLabel('Cleanup (min)').first()).toHaveValue('5')
  await p.goto('/staff/team')
  await p.getByText('Invite a staff member').click()
  await p.getByLabel('Display name').first().fill('Demo Staff')
  await p.getByLabel('Email', { exact: true }).fill('staff@example.test')
  await button(p, 'Create private invitation').click()
  await expect(p.getByLabel('Invitation', { exact: true })).toHaveValue(/Local sign-in/)
  await p.getByText('Demo Staff · Invited staff').click()
  const member = p.locator('details.panel').filter({ hasText: 'Demo Staff · Invited staff' }).first()
  await member.getByLabel('Works as barber').check()
  await member.getByLabel('Regular haircut').check()
  await member.getByText('Save changes', { exact: true }).click()
  await expect(p.getByText('Demo Staff · Barber')).toBeVisible()
  await p.goto('/staff/settings')
  await p.getByLabel('I verified the shop').check()
  await p.getByLabel('Start interval').fill('20')
  await button(p, 'Save shop settings').click()
  await expect(p.getByText('Changes saved.')).toBeVisible()
  await p.reload()
  await expect(p.getByLabel('Start interval')).toHaveValue('20')
  await p.locator('.setup summary').first().click()
  await p.getByLabel('Business name').fill('My draft name')
  const report = p
    .locator('section.panel')
    .filter({ has: p.getByRole('heading', { name: 'Daily report' }) })
  await report.getByLabel('Date', { exact: true }).fill(day(1))
  await expect(report.getByLabel('Barber')).toBeVisible()
  await expect(report.getByLabel('Service')).toBeVisible()
  await expect(p.getByLabel('Business name')).toHaveValue('My draft name')
  await p.evaluate(() => document.fonts.ready)
  await report.screenshot({ path: 'screenshots/owner-report-1440.png' })
  await report.getByLabel('Service').selectOption({ index: 1 })
  const download = p.waitForEvent('download')
  await report.getByRole('button', { name: /Download .* closeout .* as CSV/ }).click()
  expect((await download).suggestedFilename()).toMatch(/^librebarber-closeout-.*\.csv$/)
})
test('customer recovery uses a one-time local inbox link', async ({ page: p }) => {
  const fs = await import('node:fs/promises')
  await p.goto('/account')
  await button(p, 'Forgot password?').click()
  await p.getByLabel('Email address').fill('customer@example.test')
  await button(p, 'Request recovery link').click()
  await expect(p.getByText(/private demo inbox/)).toBeVisible()
  const url = await fs.readFile('.local/test-inbox/recovery.txt', 'utf8')
  await fs.unlink('.local/test-inbox/recovery.txt')
  await p.goto('/')
  await p.goto(url)
  await expect(p.getByRole('heading', { name: 'Set a new password' })).toBeVisible()
  await p.locator('input[type=password]').fill('DemoChange2026!')
  await button(p, 'Set a new password').click()
  await expect(p.getByRole('heading', { name: 'Your account' })).toBeVisible()
  await button(p, 'Sign out').click()
  await expect(button(p, 'Sign in')).toBeVisible()
  await p.goto('/')
  await p.goto(url)
  await expect(p.getByText(/This recovery link has expired/)).toBeVisible()
})

test('owner publishes branding and checkout options, then opens the mobile storefront', async ({
  page: ownerPage,
  browser,
}) => {
  let page = ownerPage
  await signin(page)
  await page.goto('/staff/settings')
  await page.getByText(/^(Set up your shop|Edit business profile)$/).click()
  await page.getByLabel('Business name').fill('North Studio')
  await page.getByLabel('City or neighborhood').fill('North District')
  await button(page, 'Add another location').click()
  await page.getByLabel('Location name').fill('West Studio')
  await page.getByLabel('Booking URL').fill('https://west.example.test/book')
  await button(page, 'Continue setup').click()
  await button(page, 'Pine').click()
  await button(page, 'Continue setup').click()
  await page.getByLabel('Headline').fill('Sharp cuts.')
  await page.getByLabel('Welcome message').fill('A'.repeat(155))
  await button(page, 'Continue setup').click()
  await page.getByLabel('Payment methods').fill('Cash, Card')
  await page.getByLabel('Cancellation policy').fill('Call to arrange late changes.')
  await button(page, 'Continue setup').click()
  await button(page, 'Save business profile').click()
  await expect(page).toHaveTitle(/North Studio/)
  await page.getByText('Logo and homepage photo').click()
  await page.getByLabel('Business logo').setInputFiles('docs/media/agenda.webp')
  await button(page, 'Publish logo').click()
  await expect(page.locator('.brand img').first()).toBeVisible()
  page = await browser.newPage({
    baseURL: 'http://127.0.0.1:3137',
    viewport: { width: 390, height: 844 },
  })
  await page.goto('/')
  await expect(page.locator('h1')).toContainText('Sharp cuts.')
  await expect(page.locator('.editorial-hero')).toHaveCSS('background-color', 'rgb(16, 70, 56)')
  await page.getByText('Choose another location').click()
  await expect(page.getByRole('link', { name: 'West Studio' })).toHaveAttribute(
    'href',
    'https://west.example.test/book',
  )
  for (const width of [320, 360, 390, 768, 900, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await overflow(page)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await checkout(page, 7)
  await page.getByLabel('Pay at the shop').selectOption('Card')
  await page.getByText('Request without a deposit').click()
  await button(page, 'Send request').click()
  await expect(page.getByText('At the shop · Card')).toBeVisible()
  await page.getByText('Terms at booking').click()
  await expect(page.getByText(/Call to arrange late changes/)).toBeVisible()
  await page.close()
})
