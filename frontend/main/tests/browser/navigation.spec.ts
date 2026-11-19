import { test, expect } from '@playwright/test'

test('admin search supports Vietnamese without accents, keyboard navigation and focus return', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(
    'http://127.0.0.1:3101/platform/plugins/mer/tests/ui/navigation.html',
  )
  const trigger = page.getByRole('button', { name: 'Tìm nhanh màn hình' })
  await trigger.click()
  await expect(page.getByRole('combobox')).toBeFocused()
  await page.getByRole('combobox').fill('don hang')
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option')).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox').fill('kho')
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#warehouses$/)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Hàng hóa & kho' }).click()
  await expect(
    page
      .locator('.mer-workspace-links')
      .getByRole('link', { name: 'Kho hàng' }),
  ).toBeVisible()
  await expect(page.locator('.mer-workspace-links a[href="#"]')).toHaveCount(0)
  expect(errors).toEqual([])
})
