export interface ContactInput {
  name: string
  email: string
  phone: string
  content: string
  subject: string
}
export function validateContact(input: unknown): ContactInput | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const source = input as Record<string, unknown>
  const read = (key: string) =>
    typeof source[key] === 'string' ? (source[key] as string).trim() : ''
  const data = {
    name: read('name'),
    email: read('email'),
    phone: read('phone'),
    content: read('content'),
    subject: read('subject') || 'Tư vấn MER-CMS',
  }
  if (
    !data.name ||
    data.name.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ||
    data.email.length > 120 ||
    data.phone.length > 30 ||
    !data.content ||
    data.content.length > 5000 ||
    data.subject.length > 255
  )
    return null
  return data
}
