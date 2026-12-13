import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { oracleDb } from '@/lib/oracle-db'
import { requireFullyAuthorized, handleAuthApiError } from '@/lib/auth'
import { emailService } from '@/lib/services/email'
import {
  getDisputeReasonConfig,
  encodeDisputeMessage,
  type LeadDisputeMeta,
} from '@/lib/disputes'

export const dynamic = 'force-dynamic'

const ALLOWED_SCREENSHOT_MIME = ['image/png', 'image/jpeg', 'image/webp']
const MAX_SCREENSHOTS = 2
const MAX_SCREENSHOT_BYTES = 3 * 1024 * 1024

export async function GET(request: NextRequest) {
  try {
    const authUser = await requireFullyAuthorized(request)
    const leadId = request.nextUrl.searchParams.get('leadId')?.trim()

    if (!leadId) {
      return NextResponse.json(
        { code: 'VALIDATION_ERROR', message: 'leadId query parameter is required' },
        { status: 400 },
      )
    }

    const existingAudit = await db.auditLog.findFirst({
      where: {
        userId: authUser.uid,
        action: 'LEAD_DISPUTE_OPENED',
        targetId: leadId,
      },
      orderBy: { createdAt: 'desc' },
    })

    if (!existingAudit) {
      return NextResponse.json({ dispute: null })
    }

    const details = (existingAudit.details || {}) as Record<string, unknown>
    const ticketId = typeof details.ticketId === 'string' ? details.ticketId : null
    const ticket = ticketId
      ? await db.supportTicket.findUnique({
          where: { id: ticketId },
          select: { id: true, status: true, createdAt: true, resolvedAt: true },
        })
      : null

    return NextResponse.json({
      dispute: ticket
        ? {
            ticketId: ticket.id,
            status: ticket.status,
            reasonCode: details.reasonCode ?? null,
            reasonLabel: details.reasonLabel ?? null,
            createdAt: ticket.createdAt,
            resolvedAt: ticket.resolvedAt,
          }
        : null,
    })
  } catch (error: unknown) {
    const authError = handleAuthApiError(error)
    if (authError) return authError
    console.error('[Lead Dispute GET] Error:', error)
    return NextResponse.json(
      { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to check dispute status' },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await requireFullyAuthorized(request)
    const userId = authUser.uid

    const contentType = request.headers.get('content-type') || ''
    let leadId = ''
    let reason = ''
    let note = ''
    const screenshots: string[] = []

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      leadId = String(formData.get('leadId') || '').trim()
      reason = String(formData.get('reason') || '').trim()
      note = String(formData.get('note') || '').trim()

      const files = formData
        .getAll('screenshots')
        .filter((f): f is File => typeof f !== 'string' && f.size > 0)

      if (files.length > MAX_SCREENSHOTS) {
        return NextResponse.json(
          { code: 'VALIDATION_ERROR', message: `Attach at most ${MAX_SCREENSHOTS} screenshots` },
          { status: 400 },
        )
      }

      for (const file of files) {
        if (!ALLOWED_SCREENSHOT_MIME.includes(file.type)) {
          return NextResponse.json(
            { code: 'VALIDATION_ERROR', message: 'Screenshots must be PNG, JPEG or WebP' },
            { status: 400 },
          )
        }
        if (file.size > MAX_SCREENSHOT_BYTES) {
          return NextResponse.json(
            { code: 'VALIDATION_ERROR', message: 'Each screenshot must be under 3MB' },
            { status: 400 },
          )
        }
        const buffer = Buffer.from(await file.arrayBuffer())
        screenshots.push(`data:${file.type};base64,${buffer.toString('base64')}`)
      }
    } else {
      const json = await request.json().catch(() => ({}))
      leadId = typeof json.leadId === 'string' ? json.leadId.trim() : ''
      reason = typeof json.reason === 'string' ? json.reason.trim() : ''
      note = typeof json.note === 'string' ? json.note.trim() : ''
    }

    if (!leadId) {
      return NextResponse.json(
        { code: 'VALIDATION_ERROR', message: 'leadId is required' },
        { status: 400 },
      )
    }

    const reasonConfig = getDisputeReasonConfig(reason)
    if (!reasonConfig) {
      return NextResponse.json(
        { code: 'VALIDATION_ERROR', message: 'Invalid dispute reason selected' },
        { status: 400 },
      )
    }

    if (note.length > 2000) {
      return NextResponse.json(
        { code: 'VALIDATION_ERROR', message: 'Details note must be under 2000 characters' },
        { status: 400 },
      )
    }

    // 1. Verify the hunter actually unlocked/revealed this lead
    const userState = await db.userLeadState.findUnique({
      where: { userId_leadId: { userId, leadId } },
      select: { isRevealed: true },
    })

    if (!userState?.isRevealed) {
      return NextResponse.json(
        { code: 'FORBIDDEN', message: 'You can only request a credit refund for leads you have unlocked.' },
        { status: 403 },
      )
    }

    // 2. Prevent duplicate disputes for the same lead + user
    const existingDispute = await db.auditLog.findFirst({
      where: {
        userId,
        action: 'LEAD_DISPUTE_OPENED',
        targetId: leadId,
      },
      select: { id: true, details: true },
    })

    if (existingDispute) {
      return NextResponse.json(
        {
          code: 'DUPLICATE_DISPUTE',
          message: 'A refund dispute has already been submitted for this lead.',
          ticketId: (existingDispute.details as Record<string, unknown> | null)?.ticketId ?? null,
        },
        { status: 409 },
      )
    }

    // 3. Look up exact reveal charge and contact channels from AuditLog
    const recentCredits = await db.auditLog.findMany({
      where: {
        userId,
        action: 'CREDIT_CHANGE',
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })

    const revealLog = recentCredits.find((log) => {
      const d = (log.details || {}) as Record<string, unknown>
      return d.reason === 'lead_reveal' && d.leadId === leadId
    })

    const revealDetails = (revealLog?.details || {}) as Record<string, unknown>
    const creditsSpent = Number(revealDetails.amount ?? revealDetails.coinsUsed ?? 0)
    const pools = {
      subscriptionUsed: Number(revealDetails.subscriptionUsed ?? 0),
      rolloverUsed: Number(revealDetails.rolloverUsed ?? 0),
      bonusUsed: Number(revealDetails.bonusUsed ?? 0),
    }
    const contactBundle = (revealDetails.contactBundle as LeadDisputeMeta['contactBundle']) || undefined

    const leadRecord = await oracleDb.leadPost
      .findUnique({
        where: { id: leadId },
        select: { title: true },
      })
      .catch(() => null)

    const leadTitle = leadRecord?.title?.trim() || 'Lead Opportunity'

    const meta: LeadDisputeMeta = {
      leadId,
      leadTitle,
      reasonCode: reasonConfig.code,
      reasonLabel: reasonConfig.label,
      creditsSpent,
      pools,
      contactBundle,
    }

    const firstMessageBody = encodeDisputeMessage(meta, note)
    const subject = `[Lead Dispute] ${leadTitle}`.slice(0, 200)

    const ticket = await db.$transaction(async (tx) => {
      const created = await tx.supportTicket.create({
        data: {
          userId,
          subject,
          category: 'leads',
          priority: 'high',
        },
      })

      await tx.supportTicketMessage.create({
        data: {
          ticketId: created.id,
          authorId: userId,
          authorRole: 'user',
          body: firstMessageBody,
          imageUrl: screenshots.length ? JSON.stringify(screenshots) : null,
        },
      })

      await tx.auditLog.create({
        data: {
          userId,
          adminId: userId,
          action: 'LEAD_DISPUTE_OPENED',
          targetType: 'LEAD',
          targetId: leadId,
          details: {
            ticketId: created.id,
            reasonCode: reasonConfig.code,
            reasonLabel: reasonConfig.label,
            creditsSpent,
          },
        },
      })

      return created
    })

    const dbUser = await db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } })
    void emailService
      .notifyAdmin('New Lead Credit Dispute', {
        subject,
        reason: reasonConfig.label,
        creditsSpent,
        from: dbUser?.name || authUser.name || userId,
        email: dbUser?.email || authUser.email || '',
        ticketUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://www.theleadhunterclub.com'}/admin/support/${ticket.id}`,
      })
      .catch((e) => console.warn('[Lead Dispute] notifyAdmin failed:', e))

    return NextResponse.json(
      {
        success: true,
        dispute: {
          ticketId: ticket.id,
          status: ticket.status,
          reasonCode: reasonConfig.code,
          reasonLabel: reasonConfig.label,
          createdAt: ticket.createdAt,
        },
      },
      { status: 201 },
    )
  } catch (error: unknown) {
    const authError = handleAuthApiError(error)
    if (authError) return authError
    console.error('[Lead Dispute POST] Error:', error)
    return NextResponse.json(
      { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit lead dispute' },
      { status: 500 },
    )
  }
}
