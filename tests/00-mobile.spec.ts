import { test, expect } from '@playwright/test'
import sharp from 'sharp'
import { addDay, dayOf } from '../lib/model'

test('shop manifest, Apple icon and Android safe-zone artwork', async ({ page, request }) => {
  await page.goto('/')
  const url = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(url).toContain('manifest.webmanifest')
  const manifest = await (await request.get(url!)).json()
  expect(manifest).toMatchObject({
    name: 'LibreBarber',
    display: 'standalone',
    start_url: '/',
    scope: '/',
  })
  expect(manifest.icons.map((i: { purpose: string }) => i.purpose)).toContain('maskable')
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  for (const icon of [...manifest.icons, { src: apple, sizes: '180x180' }]) {
    const response = await request.get(icon.src)
    expect(response.ok()).toBeTruthy()
    const meta = await sharp(await response.body()).metadata()
    expect(meta.format).toBe('png')
    expect(meta.width + 'x' + meta.height).toBe(icon.sizes)
  }
  expect((await request.get('/app-icon/9999')).status()).toBe(404)
})

test('mobile menu supports the keyboard and offers installation only on request', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 760 })
    const trigger = page.getByRole('button', { name: 'Open menu' })
    await trigger.click()
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('link').first()).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  }
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(event, {
      prompt: async () => {
        document.title = 'Prompt opened'
      },
    })
    window.dispatchEvent(event)
  })
  await expect(page).not.toHaveTitle('Prompt opened')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.locator('nav .install-action').click()
  await expect(page).toHaveTitle('Prompt opened')
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(page.locator('.install-action')).toHaveCount(0)
})

test('resume rechecks availability without restoring a slot or personal details', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/book')
  await page.getByRole('button', { name: 'See available times' }).click()
  await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeFocused()
  const day = addDay(dayOf(Date.now()), 4)
  await page.getByLabel('Calendar date').fill(day)
  await page.locator('.time').first().click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Your name').fill('Never Store')
  await page.getByLabel('Mobile number').fill('09120000000')
  const draft = await page.evaluate(() => JSON.parse(sessionStorage.getItem('librebarber:choices')!))
  expect(Object.keys(draft).sort()).toEqual(['barber', 'day', 'expires', 'service'])
  expect(draft.day).toBe(day)
  await page.reload()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByLabel('Calendar date')).toHaveValue(day)
  await expect(page.locator('.time').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await page.reload()
  await page.getByRole('button', { name: 'Discard' }).click()
  expect(await page.evaluate(() => sessionStorage.getItem('librebarber:choices'))).toBeNull()
})

test('offline navigation returns a private-data-free document and recovers online', async ({
  page,
  context,
}) => {
  await page.goto('/book')
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller)
  await context.setOffline(true)
  try {
    const response = await page.goto('/bookings')
    expect(response?.status()).toBe(503)
    await expect(page.getByRole('heading')).toHaveText('Let’s reconnect.')
    await expect(page.locator('body')).not.toContainText('Alex')
    expect(await page.evaluate(() => caches.keys())).toEqual([])
  } finally {
    await context.setOffline(false)
  }
  await page.getByText('Try again').click()
  await expect(page.getByText('Let’s reconnect.')).toHaveCount(0)
})
