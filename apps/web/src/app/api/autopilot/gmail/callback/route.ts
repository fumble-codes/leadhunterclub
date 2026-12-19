import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * Proxies Google's OAuth callback from the public HTTPS frontend domain
 * (`https://www.theleadhunterclub.com/api/autopilot/gmail/callback`)
 * directly to the backend API so we don't need a separate SSL domain for the API server.
 */
export async function GET(request: NextRequest) {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '')
  const fallback = new URL('/autopilot', request.url)

  if (!baseUrl) {
    fallback.searchParams.set('gmail', 'error')
    fallback.searchParams.set('reason', 'api_url_missing')
    return NextResponse.redirect(fallback)
  }

  const target = new URL(`${baseUrl}/autopilot/gmail/callback`)
  request.nextUrl.searchParams.forEach((value, key) => {
    target.searchParams.set(key, value)
  })

  try {
    const res = await fetch(target.toString(), { method: 'GET', redirect: 'manual' })
    const location = res.headers.get('location')
    if (location) {
      return NextResponse.redirect(location)
    }
    fallback.searchParams.set('gmail', res.ok ? 'connected' : 'error')
    return NextResponse.redirect(fallback)
  } catch (err: any) {
    fallback.searchParams.set('gmail', 'error')
    fallback.searchParams.set('reason', String(err?.message || 'callback_failed').slice(0, 100))
    return NextResponse.redirect(fallback)
  }
}
