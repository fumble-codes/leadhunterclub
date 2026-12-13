import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, handleAuthApiError } from '@/lib/auth'
import { computeRefundAllocation, parseDisputeMessage } from '@/lib/disputes'

export const dynamic = 'force-dynamic'

type DisputeDecision = 'APPROVE_FULL' | 'APPROVE_PARTIAL' | 'REJECT'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdmin(request)
    const { id: ticketId } = await params

    const body = await request.json().catch(() => ({}))
    const decision = String(body.decision || '').trim() as DisputeDecision
    const adminNote = typeof body.adminNote === 'string' ? body.adminNote.trim() : ''
    const customAmount = body.refundAmount !== undefined ? Number(body.refundAmount) : undefined

    if (!['APPROVE_FULL', 'APPROVE_PARTIAL', 'REJECT'].includes(decision)) {
      return NextResponse.json(
        { code: 'VALIDATION_ERROR', message: 'decision must be APPROVE_FULL, APPROVE_PARTIAL, or REJECT' },
        { status: 400 },
      )
    }

    const ticket = await db.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    })

    if (!ticket) {
      return NextResponse.json(
        { code: 'NOT_FOUND', message: 'Support ticket not found' },
        { status: 404 },
      )
    }

    const metaMsg = ticket.messages.map((m) => parseDisputeMessage(m.body)).find(Boolean)
    if (!metaMsg) {
      return NextResponse.json(
        { code: 'NOT_DISPUTE', message: 'This ticket is not linked to a lead credit dispute.' },
        { status: 400 },
      )
    }

    // Idempotency guard: prevent double-resolution or double-refunds on the same ticket
    const recentUserAudit = await db.auditLog.findMany({
      where: { userId: ticket.userId, action: { in: ['CREDIT_CHANGE', 'LEAD_DISPUTE_RESOLVED'] } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })

    const alreadyProcessed = recentUserAudit.find((entry) => {
      const d = (entry.details || {}) as Record<string, unknown>
      return d.ticketId === ticketId && (d.reason === 'lead_dispute_refund' || entry.action === 'LEAD_DISPUTE_RESOLVED')
    })

    if (alreadyProcessed) {
      return NextResponse.json(
        { code: 'ALREADY_RESOLVED', message: 'A decision has already been recorded for this dispute.' },
        { status: 409 },
      )
    }

    const maxRefundable = Math.max(0, Math.floor(metaMsg.creditsSpent || 0))
    let refundAmount = 0

    if (decision === 'APPROVE_FULL') {
      refundAmount = customAmount !== undefined ? Math.floor(customAmount) : maxRefundable
    } else if (decision === 'APPROVE_PARTIAL') {
      refundAmount = Math.floor(Number(customAmount))
    }

    if (decision !== 'REJECT') {
      if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
        return NextResponse.json(
          { code: 'VALIDATION_ERROR', message: 'Refund amount must be greater than 0.' },
          { status: 400 },
        )
      }
      if (maxRefundable > 0 && refundAmount > maxRefundable) {
        return NextResponse.json(
          { code: 'VALIDATION_ERROR', message: `Refund cannot exceed the ${maxRefundable} credits originally spent.` },
          { status: 400 },
        )
      }
    }

    const result = await db.$transaction(async (tx) => {
      let updatedAccount: {
        subscriptionBalance: number
        bonusBalance: number
        rolloverBalance: number
      } | null = null

      if (decision !== 'REJECT' && refundAmount > 0) {
        const allocation = computeRefundAllocation(metaMsg.pools || {}, refundAmount)

        const account = await tx.creditAccount.findUnique({ where: { userId: ticket.userId } })
        if (!account) {
          throw new Error('User credit account not found')
        }

        const effectiveRolloverRefund =
          allocation.rolloverRefund > 0 && account.rolloverExpiresAt && account.rolloverExpiresAt > new Date()
            ? allocation.rolloverRefund
            : 0
        const rolloverFallbackSub = allocation.rolloverRefund - effectiveRolloverRefund

        updatedAccount = await tx.creditAccount.update({
          where: { userId: ticket.userId },
          data: {
            subscriptionBalance: { increment: allocation.subscriptionRefund + rolloverFallbackSub },
            bonusBalance: { increment: allocation.bonusRefund },
            rolloverBalance: { increment: effectiveRolloverRefund },
          },
          select: {
            subscriptionBalance: true,
            bonusBalance: true,
            rolloverBalance: true,
          },
        })

        await tx.auditLog.create({
          data: {
            userId: ticket.userId,
            adminId: admin.uid,
            action: 'CREDIT_CHANGE',
            targetType: 'USER',
            targetId: ticket.userId,
            details: {
              type: 'refund',
              amount: refundAmount,
              subscriptionRefunded: allocation.subscriptionRefund + rolloverFallbackSub,
              rolloverRefunded: effectiveRolloverRefund,
              bonusRefunded: allocation.bonusRefund,
              leadId: metaMsg.leadId,
              ticketId,
              decision,
              reason: 'lead_dispute_refund',
              disputeReasonCode: metaMsg.reasonCode,
              note: adminNote || metaMsg.reasonLabel,
            },
          },
        })
      } else {
        await tx.auditLog.create({
          data: {
            userId: ticket.userId,
            adminId: admin.uid,
            action: 'LEAD_DISPUTE_RESOLVED',
            targetType: 'LEAD',
            targetId: metaMsg.leadId,
            details: {
              ticketId,
              leadId: metaMsg.leadId,
              decision: 'REJECT',
              reasonCode: metaMsg.reasonCode,
              note: adminNote || 'Dispute reviewed and rejected',
            },
          },
        })
      }

      const replyBody =
        decision === 'REJECT'
          ? `Dispute reviewed: No credit refund issued.${adminNote ? `\n\nReason: ${adminNote}` : ''}`
          : `Dispute approved: ${refundAmount} credit${refundAmount === 1 ? '' : 's'} refunded to your account.${adminNote ? `\n\nNote: ${adminNote}` : ''}`

      await tx.supportTicketMessage.create({
        data: {
          ticketId,
          authorId: admin.uid,
          authorRole: 'admin',
          body: replyBody,
          isInternal: false,
        },
      })

      const updatedTicket = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
          assigneeId: admin.uid,
        },
      })

      return { updatedTicket, updatedAccount, refundAmount }
    })

    return NextResponse.json({
      success: true,
      decision,
      refundAmount: result.refundAmount,
      ticketStatus: result.updatedTicket.status,
      account: result.updatedAccount,
    })
  } catch (error: unknown) {
    const authError = handleAuthApiError(error)
    if (authError) return authError
    console.error('[Admin Dispute Refund] Error:', error)
    return NextResponse.json(
      { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to process dispute refund' },
      { status: 500 },
    )
  }
}
