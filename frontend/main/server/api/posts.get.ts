interface Post {
  id: number
  name: string
  description?: string
  image?: string
  created_at: string
  slug?: string
}
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  try {
    const result = await $fetch<{
      status?: string
      data?: { data?: Post[] } | Post[]
    }>(config.upstreamApiBase.replace(/\/$/, '') + '/posts', {
      query: { per_page: 12 },
      retry: 0,
      timeout: 8000,
    })
    if (result.status !== 'success' || !result.data)
      throw new Error('Invalid posts response')
    const posts = Array.isArray(result.data) ? result.data : result.data.data
    if (!Array.isArray(posts)) throw new Error('Invalid posts collection')
    return {
      posts: posts.map((post) => ({
        id: post.id,
        name: post.name,
        description: post.description,
        image: post.image,
        created_at: post.created_at,
      })),
    }
  } catch {
    throw createError({
      statusCode: 502,
      message: 'Chưa tải được bài viết. Vui lòng thử lại.',
    })
  }
})
