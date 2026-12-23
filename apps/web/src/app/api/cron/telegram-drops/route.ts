import { NextRequest, NextResponse } from 'next/server'
import { processDueTelegramDrops } from '@/lib/services/telegram'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret) {
    const authHeader = request.headers.get('authorization')
    const key = request.nextUrl.searchParams.get('key')
    if (authHeader !== `Bearer ${cronSecret}` && key !== cronSecret) {
      return NextResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 })
    }
  }

  try {
    const result = await processDueTelegramDrops()
    return NextResponse.json({ success: true, ...result })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 })
  }
}
