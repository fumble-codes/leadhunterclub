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

    const user = await db.user.findUnique({
      where: { id: authUser.uid },
      select: { name: true, telegram_chat_id: true, telegram_username: true },
    })

    const [config, gmail] = await Promise.all([
      db.outreachConfig.upsert({
        where: { userId: authUser.uid },
        create: {
          userId: authUser.uid,
          senderName: user?.name || undefined,
          telegramChatId: user?.telegram_chat_id || undefined,
        },
        update: {},
      }),
      db.outreachConnection.findUnique({
        where: { userId: authUser.uid },
        select: { email: true, status: true, lastError: true, lastPolledAt: true, updatedAt: true },
      }),
    ])

    return NextResponse.json({
      success: true,
      data: {
        config,
        gmail: gmail || null,
        telegramConnected: Boolean(user?.telegram_chat_id),
        telegramUsername: user?.telegram_username || null,
      },
    })
  } catch (error: any) {
    console.error('[Autopilot Config GET]', error)
    return NextResponse.json({ success: false, message: error?.message || 'Failed to load config' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authUser = await getAuthUser(request)
    if (!authUser) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Authentication required' }, { status: 401 })
    }
    if (!isAutopilotAllowedEmail(authUser.email)) {
      return NextResponse.json({ code: 'FORBIDDEN', message: 'Outreach Autopilot is not enabled for this account.' }, { status: 403 })
    }

    const b = await request.json()
    const data: Record<string, any> = {}
    if (typeof b.enabled === 'boolean') data.enabled = b.enabled
    if (typeof b.paused === 'boolean') data.paused = b.paused
    if (b.mode === 'approval' || b.mode === 'auto') data.mode = b.mode
    if (typeof b.nicheLabel === 'string') data.nicheLabel = b.nicheLabel.trim().slice(0, 100)
    if (Array.isArray(b.includeKeywords)) {
      data.includeKeywords = b.includeKeywords.map((x: any) => String(x).trim()).filter(Boolean).slice(0, 40)
    }
    if (Array.isArray(b.excludeKeywords)) {
      data.excludeKeywords = b.excludeKeywords.map((x: any) => String(x).trim()).filter(Boolean).slice(0, 40)
    }
    if (Number.isFinite(Number(b.dailyEmailCap))) {
      data.dailyEmailCap = Math.min(100, Math.max(1, Math.round(Number(b.dailyEmailCap))))
    }
    if (Number.isFinite(Number(b.dailyWhatsappCap))) {
      data.dailyWhatsappCap = Math.min(50, Math.max(1, Math.round(Number(b.dailyWhatsappCap))))
    }
    if (Number.isFinite(Number(b.spacingMinutes))) {
      data.spacingMinutes = Math.min(120, Math.max(5, Math.round(Number(b.spacingMinutes))))
    }
    if (Number.isFinite(Number(b.quietStartHourIst))) {
      data.quietStartHourIst = Math.min(23, Math.max(0, Math.round(Number(b.quietStartHourIst))))
    }
    if (Number.isFinite(Number(b.quietEndHourIst))) {
      data.quietEndHourIst = Math.min(23, Math.max(0, Math.round(Number(b.quietEndHourIst))))
    }
    if (typeof b.senderName === 'string') data.senderName = b.senderName.trim().slice(0, 100)
    if (typeof b.senderSignature === 'string') data.senderSignature = b.senderSignature.trim().slice(0, 500)

    const user = await db.user.findUnique({
      where: { id: authUser.uid },
      select: { telegram_chat_id: true },
    })
    if (user?.telegram_chat_id) {
      data.telegramChatId = user.telegram_chat_id
    }

    const config = await db.outreachConfig.upsert({
      where: { userId: authUser.uid },
      create: { userId: authUser.uid, ...data },
      update: data,
    })

    return NextResponse.json({ success: true, data: config })
  } catch (error: any) {
    console.error('[Autopilot Config PATCH]', error)
    return NextResponse.json({ success: false, message: error?.message || 'Failed to save config' }, { status: 500 })
  }
}
