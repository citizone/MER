import { test, expect } from '@playwright/test'
test('public pages render without overflow or client errors', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const path of ['/', '/services', '/experience', '/contact', '/blog']) {
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('h1')).toHaveCount(1)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
  }
  expect(errors).toEqual([])
})
test('industry selection and accent-free search carry context into contact', async ({
  page,
}) => {
  await page.goto('/services?industry=service')
  await expect(
    page.getByRole('heading', { name: 'Bán hàng & đơn hàng' }),
  ).toHaveCount(0)
  await page.getByLabel('Bạn đang tìm phân hệ nào?').fill('lich hen')
  await expect(page.locator('.solution-card')).toHaveCount(1)
  await page.getByRole('link', { name: 'Trao đổi về phân hệ này' }).click()
  await expect(page.getByLabel('Chủ đề trao đổi')).toHaveValue(
    'Tư vấn: Lịch hẹn & gói dịch vụ',
  )
})
test('contact failure preserves input and success requires acknowledgment', async ({
  page,
}) => {
  await page.goto('/contact')
  await page.getByLabel('Họ và tên').fill('Nguyễn An')
  await page.getByLabel('Email').fill('fail@example.test')
  await page
    .getByLabel('Bạn muốn cải thiện điều gì?')
    .fill('Quản lý cửa hàng và kho.')
  await page.getByRole('button', { name: 'Gửi yêu cầu tư vấn' }).click()
  await expect(page.getByRole('alert')).toContainText(
    'Chưa xác nhận gửi thành công',
  )
  await expect(page.getByLabel('Họ và tên')).toHaveValue('Nguyễn An')
  await expect(page.getByLabel('Bạn muốn cải thiện điều gì?')).toHaveValue(
    'Quản lý cửa hàng và kho.',
  )
  await page.getByLabel('Email').fill('ok@example.test')
  await page.getByRole('button', { name: 'Gửi yêu cầu tư vấn' }).click()
  await expect(page.getByRole('status')).toContainText('Đã gửi yêu cầu tư vấn')
  await expect(page.getByLabel('Họ và tên')).toHaveValue('')
})
test('UNKNOWN and replay keep one payment; late arrival requires reconciliation', async ({
  page,
}) => {
  await page.goto('/experience')
  await page.getByRole('button', { name: 'Tạo yêu cầu minh họa' }).click()
  await page
    .getByRole('button', { name: 'Chưa rõ kết quả', exact: true })
    .click()
  await expect(page.getByRole('status')).toContainText('Đang xác minh')
  await page.getByRole('button', { name: 'Tra cứu giao dịch cũ' }).click()
  await page.getByRole('button', { name: 'Gửi lại webhook cũ' }).click()
  await expect(
    page.locator('.payment-summary').first().locator('dd').nth(2),
  ).toHaveText('1')
  await expect(
    page.locator('.payment-summary').first().locator('dd').nth(1),
  ).toContainText('500.000')
  await expect(page.getByRole('status')).toContainText('Đã khớp')
  await page.getByRole('button', { name: 'Bắt đầu lại' }).click()
  await page.getByRole('button', { name: 'Tạo yêu cầu minh họa' }).click()
  await page.getByRole('button', { name: 'Yêu cầu hết hạn' }).click()
  await page.getByRole('button', { name: 'Nhận đủ 500.000' }).click()
  await expect(page.getByRole('status')).toContainText('Cần đối soát')
  await page.getByRole('button', { name: 'Mở hàng chờ ngoại lệ' }).click()
  await expect(
    page.getByRole('heading', { name: 'Cần đối soát DEMO-001' }),
  ).toBeVisible()
})
test('mobile navigation opens and closes after navigation', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile)
  await page.goto('/')
  await page.getByRole('button', { name: 'Menu' }).click()
  await page
    .locator('#site-navigation')
    .getByRole('link', { name: 'Giải pháp', exact: true })
    .click()
  await expect(page).toHaveURL(/\/services/)
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
})
