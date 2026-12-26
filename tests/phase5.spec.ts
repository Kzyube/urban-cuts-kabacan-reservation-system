import { test, expect } from '@playwright/test'
// Intercepted API requests must reach Playwright. Offline coverage lives in 00-mobile.spec.ts.
test.use({ serviceWorkers: 'block' })
test('express booking reviews a live slot without submitting', async ({ page }) => {
  let submissions = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/api/book')) submissions++
  })
  await page.goto('/book')
  await page.getByRole('button', { name: 'Review earliest appointment' }).click()
  await expect(page.getByLabel('Mobile number')).toBeVisible()
  await expect(page.locator('.booking-steps .complete')).toHaveCount(2)
  await expect(page.locator('[aria-current=step]')).toHaveText(/Review/)
  await page.getByRole('button', { name: 'Change', exact: true }).click()
  await expect(page.locator('.time[aria-pressed=true]')).toHaveCount(1)
  expect(submissions).toBe(0)
})
test('repeat offers a previous time and handles retired services', async ({ page }) => {
  await page.goto('/book?service=regular&repeat=1&usual=600')
  await page.getByLabel('Next dates').click()
  await expect(page.getByText(/Closest to your previous time/)).toBeVisible()
  await page.goto('/book?service=retired&repeat=1')
  await expect(page.getByText(/previous service is no longer listed/)).toBeVisible()
})
test('favorite is optional, remembered and removable', async ({ page }) => {
  await page.goto('/book?service=regular')
  const barber = page.getByRole('combobox').first()
  await barber.selectOption({ label: 'Marco' })
  await page.getByText(/Save Marco as favorite/).click()
  await page.reload()
  await expect(page.getByText(/Remove favorite · Marco/)).toBeVisible()
  await expect(barber.locator('option:checked')).toHaveText('Marco')
  await page.getByText(/Remove favorite/).click()
  await page.reload()
  await expect(barber).toHaveValue('')
})
test('a slow express lookup cannot be sent twice', async ({ page }) => {
  let count = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/slots', async (route) => {
    count++
    await gate
    await route.continue()
  })
  await page.goto('/book')
  const button = page.getByText('Review earliest appointment')
  await button.evaluate((el: HTMLElement) => {
    el.click()
    el.click()
  })
  try {
    await expect(page.getByText('Finding a time…')).toBeDisabled()
    await expect.poll(() => count).toBe(1)
  } finally {
    release()
  }
  await expect(page.getByLabel('Mobile number')).toBeVisible()
  expect(count).toBe(1)
})
test('small screens keep the next action in view without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/book')
  await expect(page.getByText('See available times')).toBeInViewport()
  await page.getByText('Review earliest appointment').click()
  await expect(page.getByLabel('Mobile number')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
test('empty service catalog keeps existing bookings reachable', async ({ page }) => {
  await page.route('**/api/catalog', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), services: [] } })
  })
  await page.goto('/book')
  await expect(page.getByText('No haircuts listed yet')).toBeVisible()
  await page.getByText('View my bookings').click()
  await expect(page.getByText('Ask about walk-ins')).toBeVisible()
})
