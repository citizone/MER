import { validateContact } from '~/utils/contact'
export default defineEventHandler(async (event) => {
  const payload = validateContact(await readBody(event))
  if (!payload)
    throw createError({
      statusCode: 422,
      message:
        'Vui lòng kiểm tra họ tên, email và nội dung (tối đa 5.000 ký tự).',
    })
  const config = useRuntimeConfig(event)
  try {
    const result = await $fetch<{ status?: string; error?: boolean }>(
      config.upstreamApiBase.replace(/\/$/, '') + '/contacts',
      { method: 'POST', body: payload, retry: 0, timeout: 10000 },
    )
    if (result.status !== 'success' || result.error)
      throw new Error('Contact was not accepted')
    setResponseStatus(event, 201)
    return { success: true }
  } catch {
    // A failed/ambiguous network result must never be presented as delivery.
    throw createError({
      statusCode: 502,
      message:
        'Chưa xác nhận gửi thành công. Nội dung của bạn được giữ lại; vui lòng kiểm tra kết nối trước khi thử lại.',
    })
  }
})
