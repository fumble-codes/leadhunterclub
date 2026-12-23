import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'

export const dynamic = 'force-dynamic'

async function getBackendAuth() {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '')
  const email = process.env.EXTERNAL_API_EMAIL || ''
  const password = process.env.EXTERNAL_API_PASSWORD || ''
  if (!baseUrl || !email || !password) throw new Error('Backend API credentials not configured')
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
    await requireAdmin(request)
    const { baseUrl, token } = await getBackendAuth()
    const res = await fetch(`${baseUrl}/apify-keys/revoked-log`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const json = await res.json()
    return NextResponse.json(json, { status: res.status })
  } catch (err: any) {
    return NextResponse.json({ success: false, data: [], error: err?.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin(request)
    const { baseUrl, token } = await getBackendAuth()
    const res = await fetch(`${baseUrl}/apify-keys/revoked-log`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
    const json = await res.json()
    return NextResponse.json(json, { status: res.status })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 })
  }
}
