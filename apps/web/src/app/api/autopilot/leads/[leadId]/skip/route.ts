import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAuthUser } from '@/lib/auth'
import { isAutopilotAllowedEmail } from '@/lib/autopilot-access'

export const dynamic = 'force-dynamic'

export async function POST(
  request: NextRequest,
  context: { params: { leadId: string } },
) {
  try {
    const authUser = await getAuthUser(request)
    if (!authUser) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Authentication required' }, { status: 401 })
    }
    if (!isAutopilotAllowedEmail(authUser.email)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Outreach Autopilot is not enabled for this account.' }, { status: 403 })
    }

    const lead = await db.outreachLead.findFirst({
      where: { id: context.params.leadId, userId: authUser.uid },
    })
    if (!lead) {
      return NextResponse.json({ success: false, message: 'Lead not found' }, { status: 404 })
    }

    await db.outreachLead.update({
      where: { id: lead.id },
      data: { status: 'skipped', nextSendAt: null },
    })
    await db.outreachMessage.updateMany({
      where: { outreachLeadId: lead.id, status: { in: ['draft', 'approved'] } },
      data: { status: 'skipped' },
    })

    return NextResponse.json({ success: true, data: { skipped: true } })
  } catch (error: any) {
    console.error('[Autopilot Skip POST]', error)
    return NextResponse.json({ success: false, message: error?.message || 'Failed to skip lead' }, { status: 500 })
  }
}
