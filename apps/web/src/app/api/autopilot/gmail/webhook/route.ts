import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * Receives Google Cloud Pub/Sub push notifications for Gmail inbox updates
 * and forwards them to the backend `/api/autopilot/gmail/webhook`.
 * Always returns 200 OK so Pub/Sub acknowledges cleanly.
 */
export async function POST(request: NextRequest) {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '')
  if (!baseUrl) {
    return NextResponse.json({ ok: true, skipped: 'api_url_missing' })
  }

  try {
    const body = await request.text()
    await fetch(`${baseUrl}/autopilot/gmail/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
  } catch (err: any) {
    console.error('[Autopilot Gmail Webhook Proxy]', err?.message)
  }

  return NextResponse.json({ ok: true })
}
