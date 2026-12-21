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
  await p.getByLabel('Password', { exact: false }).first().fill('DemoCuts!2026')
  await button(p, 'Staff sign-in').click()
  await expect(p.getByText('Chairs right now')).toBeVisible()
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
test('home and booking layouts fit 360, 390, tablet and desktop', async ({ page: p }) => {
  for (const width of [1440, 390, 360, 768]) {
    await p.setViewportSize({ width, height: width === 1440 ? 900 : 844 })
    await p.goto('/')
    await expect(p.locator('h1')).toHaveText('The craft of a great haircut.')
    await p.evaluate(() => document.fonts.ready)
    await p.locator('.studio-stage').waitFor()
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
test('reduced motion keeps the studio artwork still', async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.goto('/')
  await p.locator('.studio-stage').hover()
  await expect(p.locator('.studio-still')).toBeVisible()
  await expect(p.locator('.studio-canvas.ready')).toHaveCount(0)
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
  await button(p, 'Hold my slot for 10 min').click()
  await expect(p.getByText(/Connection lost/)).toBeVisible()
  await button(p, 'Hold my slot for 10 min').click()
  await expect(p.getByText('NO PAYMENT', { exact: false })).toBeVisible()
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
  await button(lead, 'Show full reference').click()
  const ledger = await lead.getByText(/Simulated ledger/).innerText()
  const stamp = ledger.match(/\d{4}-\d\d-\d\d \d\d:\d\d/)![0].replace(' ', 'T')
  await lead.getByLabel('Reference', { exact: true }).fill('SIM331122')
  await lead.getByLabel('Amount (₱)').fill('50')
  await lead.getByLabel('Received in Manila').fill(stamp)
  await lead.getByRole('checkbox').first().check()
  await button(lead, 'Verify & confirm booking').click()
  await expect(lead.locator('.queue-row').filter({ hasText: 'Test Guest' })).toHaveCount(0)
  await second.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(second.getByRole('heading', { name: 'You’re booked!' })).toBeVisible()
  await expect(second.getByText('₱70', { exact: true })).toBeVisible()
  await second.setViewportSize({ width: 390, height: 844 })
  await second.screenshot({ path: 'screenshots/confirmed-390.png', fullPage: true })
  await second.getByText('Reschedule', { exact: true }).click()
  await second.locator('dialog .time').last().click()
  await button(second, 'Save new time').click()
  await expect(second.locator('dialog')).toHaveCount(0)
  await expect(second.getByText('₱70', { exact: true })).toBeVisible()
  await button(second, 'Cancel booking').click()
  await button(second, 'Confirm cancellation').click()
  await expect(second.getByRole('heading', { name: 'Cancelled' })).toBeVisible()
  await lead.close()
  await second.close()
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
  await expect(p.getByText('Ben', { exact: true })).toBeVisible()
  await button(p, 'Add a walk-in').click()
  await p.getByLabel('First name or nickname').fill('Counter')
  await expect(p.getByText('Earliest available time')).toBeVisible()
  await p.screenshot({ path: 'screenshots/calendar-1440.png' })
  await button(p, 'Add to calendar').click()
  await expect(p.getByText('Counter', { exact: true })).toBeVisible()
  await p.getByText('Counter', { exact: true }).click()
  await button(p, 'Check in').click()
  await expect(button(p, 'Start service')).toBeVisible()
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
  for (const action of ['admin', 'requests', 'upload', 'settings']) {
    const status = await barber.evaluate(
      async (action) =>
        (
          await fetch('/api/' + action, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Urban': '1' },
            body: '{}',
          })
        ).status,
      action,
    )
    expect(status).toBe(403)
  }
  const response = await p.request.post('/api/settings', {
    data: {},
    headers: { origin: 'https://example.test', 'X-Urban': '1' },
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
          headers: { 'Content-Type': 'application/json', 'X-Urban': '1' },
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
