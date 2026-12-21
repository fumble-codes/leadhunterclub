import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAuthUser } from '@/lib/auth'
import { isAutopilotAllowedEmail } from '@/lib/autopilot-access'

export const dynamic = 'force-dynamic'

export async function POST(
  request: NextRequest,
  context: { params: { messageId: string } },
) {
  try {
    const authUser = await getAuthUser(request)
    if (!authUser) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Authentication required' }, { status: 401 })
    }
    if (!isAutopilotAllowedEmail(authUser.email)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Outreach Autopilot is not enabled for this account.' }, { status: 403 })
    }

    const messageId = context.params.messageId
    const body = await request.json().catch(() => ({}))
    const editedBody = typeof body.editedBody === 'string' ? body.editedBody.trim() : undefined
    const editedSubject = typeof body.editedSubject === 'string' ? body.editedSubject.trim() : undefined

    const msg = await db.outreachMessage.findFirst({
      where: { id: messageId, userId: authUser.uid },
      include: { outreachLead: true },
    })
    if (!msg) {
      return NextResponse.json({ success: false, message: 'Draft message not found' }, { status: 404 })
    }

    const wasEdited = Boolean(editedBody && editedBody !== msg.body.trim())
    const finalBody = editedBody || msg.body
    const finalSubject = editedSubject || msg.subject || msg.outreachLead.subject || 'Quick question'

    await db.outreachMessage.update({
      where: { id: msg.id },
      data: {
        body: finalBody,
        subject: finalSubject,
        userEdited: wasEdited || msg.userEdited,
        status: 'approved',
      },
    })

    const STEP_DELAY_DAYS: Record<number, number> = { 0: 1, 1: 2, 2: 4, 3: 4, 4: 7, 5: 7, 6: 0 }
    const delayDays = msg.step > 0 ? (STEP_DELAY_DAYS[msg.step - 1] ?? 4) : 0
    const earliest =
      msg.step > 0 && msg.outreachLead.lastSentAt
        ? new Date(msg.outreachLead.lastSentAt.getTime() + delayDays * 24 * 60 * 60 * 1000)
        : new Date()
    const scheduledAt = new Date(Math.max(Date.now(), earliest.getTime()))

    await db.outreachLead.update({
      where: { id: msg.outreachLeadId },
      data: {
        status: 'queued',
        subject: finalSubject,
        nextSendAt: scheduledAt,
      },
    })

    await db.outreachStyleExample.create({
      data: {
        userId: authUser.uid,
        step: msg.step,
        source: wasEdited ? 'edit' : 'approved',
        body: finalBody,
      },
    })

    return NextResponse.json({ success: true, data: { queued: true } })
  } catch (error: any) {
    console.error('[Autopilot Approve POST]', error)
    return NextResponse.json({ success: false, message: error?.message || 'Failed to approve message' }, { status: 500 })
  }
}
