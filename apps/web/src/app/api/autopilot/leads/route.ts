import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAuthUser } from '@/lib/auth'
import { isAutopilotAllowedEmail } from '@/lib/autopilot-access'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const authUser = await getAuthUser(request)
    if (!authUser) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Authentication required' }, { status: 401 })
    }
    if (!isAutopilotAllowedEmail(authUser.email)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Outreach Autopilot is not enabled for this account.' }, { status: 403 })
    }

    const statusParam = request.nextUrl.searchParams.get('status')
    const status = statusParam && statusParam !== 'all' ? statusParam : undefined

    const [leads, counts] = await Promise.all([
      db.outreachLead.findMany({
        where: { userId: authUser.uid, ...(status ? { status } : {}) },
        include: {
          messages: {
            orderBy: [{ step: 'desc' }, { createdAt: 'desc' }],
            take: 5,
          },
        },
        orderBy: { updatedAt: 'desc' },
        take: 100,
      }),
      db.outreachLead.groupBy({
        by: ['status'],
        where: { userId: authUser.uid },
        _count: { _all: true },
      }),
    ])

    const stats: Record<string, number> = {}
    for (const c of counts) stats[c.status] = c._count._all

    return NextResponse.json({ success: true, data: { leads, stats } })
  } catch (error: any) {
    console.error('[Autopilot Leads GET]', error)
    return NextResponse.json({ success: false, message: error?.message || 'Failed to load leads' }, { status: 500 })
  }
}
