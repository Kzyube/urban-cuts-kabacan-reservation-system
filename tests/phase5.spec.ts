import { test, expect } from '@playwright/test'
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
