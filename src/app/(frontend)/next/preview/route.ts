import { timingSafeEqual } from 'crypto'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const secret = searchParams.get('secret') || ''
  const slug = searchParams.get('slug') || ''
  const expected = process.env.PREVIEW_SECRET || ''

  if (!expected || !secret || !secretsMatch(secret, expected)) {
    return new Response('Invalid preview token.', { status: 401 })
  }

  if (!/^[a-z0-9-]+$/i.test(slug)) {
    return new Response('Invalid preview slug.', { status: 400 })
  }

  const draft = await draftMode()
  draft.enable()

  redirect(`/${slug}/`)
}
