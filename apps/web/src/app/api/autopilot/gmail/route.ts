import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAuthUser } from '@/lib/auth'
import { isAutopilotAllowedEmail } from '@/lib/autopilot-access'

export const dynamic = 'force-dynamic'

async function getBackendToken(): Promise<{ baseUrl: string; token: string }> {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '')
  const email = process.env.EXTERNAL_API_EMAIL || ''
  const password = process.env.EXTERNAL_API_PASSWORD || ''
  if (!baseUrl || !email || !password) {
    throw new Error('Backend API credentials are not configured')
  }
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw new Error(`Backend auth failed: ${res.status}`)
  const json = await res.json()
  return { baseUrl, token: json.data.access_token }
}

export async function GET(request: NextRequest) {
  try {
    const authUser = await getAuthUser(request)
    if (!authUser) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Authentication required' }, { status: 401 })
    }
    if (!isAutopilotAllowedEmail(authUser.email)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Outreach Autopilot is not enabled for this account.' }, { status: 403 })
    }

    const { baseUrl, token } = await getBackendToken()
    const res = await fetch(`${baseUrl}/autopilot/gmail/connect`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'x-autopilot-user-id': authUser.uid,
      },
    })
    const json = await res.json()
    return NextResponse.json(json, { status: res.status })
  } catch (error: any) {
    console.error('[Autopilot Gmail Connect GET]', error)
    return NextResponse.json({ success: false, error: error?.message || 'Failed to start Gmail connect' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authUser = await getAuthUser(request)
    if (!authUser) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Authentication required' }, { status: 401 })
    }
    if (!isAutopilotAllowedEmail(authUser.email)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Outreach Autopilot is not enabled for this account.' }, { status: 403 })
    }

    await db.outreachConnection.deleteMany({ where: { userId: authUser.uid } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('[Autopilot Gmail DELETE]', error)
    return NextResponse.json({ success: false, message: error?.message || 'Failed to disconnect Gmail' }, { status: 500 })
  }
}
