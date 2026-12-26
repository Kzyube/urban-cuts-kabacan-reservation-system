import { test, expect } from '@playwright/test'
test('express booking reviews a live slot without submitting', async ({ page }) => {
  let submissions = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/api/book')) submissions++
  })
  await page.goto('/book')
  await page.getByRole('button', { name: 'Review earliest appointment' }).click()
  await expect(page.getByLabel('Mobile number')).toBeVisible()
  await page.getByRole('button', { name: 'Change', exact: true }).click()
  await expect(page.locator('.time[aria-pressed=true]')).toHaveCount(1)
  expect(submissions).toBe(0)
})
