import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { referralService } from '@/lib/services/referral'
import { sendTelegramMessage, answerCallbackQuery, escapeTgHtml, getTelegramConfig } from '@/lib/services/telegram'

export const dynamic = 'force-dynamic'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://www.theleadhunterclub.com'

const DASHBOARD_KEYBOARD = [
  [{ text: '🚀 Open Lead Hunter Dashboard ↗', url: `${APP_URL}/leads` }],
  [{ text: '⚙️ Account & Credit Settings ↗', url: `${APP_URL}/settings` }],
]

export async function POST(request: NextRequest) {
  try {
    const update = await request.json()

    // 0. Auto-detect any channel, supergroup, or group the bot is in or receiving updates from
    const incomingChat =
      update.my_chat_member?.chat ||
      update.channel_post?.chat ||
      update.message?.chat ||
      update.callback_query?.message?.chat
    if (incomingChat) {
      await recordDetectedChat(incomingChat)
    }

    // 1. Handle Inline Button Callback Queries
    if (update.callback_query) {
      const cb = update.callback_query
      const data = String(cb.data || '')
      const targetChatId = cb.message?.chat?.id || cb.from?.id

      if (data.startsWith('ap_approve:')) {
        const messageId = data.slice('ap_approve:'.length).trim()
        const msg = await db.outreachMessage.findUnique({ where: { id: messageId }, include: { outreachLead: true } })
        if (!msg) {
          await answerCallbackQuery(cb.id, 'Draft not found')
          return NextResponse.json({ ok: true })
        }
        const STEP_DELAY_DAYS: Record<number, number> = { 0: 1, 1: 2, 2: 4, 3: 4, 4: 7, 5: 7, 6: 0 }
        const delayDays = msg.step > 0 ? (STEP_DELAY_DAYS[msg.step - 1] ?? 4) : 0
        const earliest =
          msg.step > 0 && msg.outreachLead?.lastSentAt
            ? new Date(msg.outreachLead.lastSentAt.getTime() + delayDays * 24 * 60 * 60 * 1000)
            : new Date()
        const scheduledAt = new Date(Math.max(Date.now(), earliest.getTime()))
        await db.outreachMessage.update({ where: { id: msg.id }, data: { status: 'approved' } })
        await db.outreachLead.update({
          where: { id: msg.outreachLeadId },
          data: { status: 'queued', nextSendAt: scheduledAt },
        })
        await db.outreachStyleExample.create({
          data: { userId: msg.userId, step: msg.step, source: 'approved', body: msg.body },
        }).catch(() => {})
        await answerCallbackQuery(cb.id, 'Approved & queued!')
        await sendTelegramMessage(targetChatId, `✅ <b>Approved!</b> Draft queued for sending within your daily cap & quiet hours.`)
        return NextResponse.json({ ok: true })
      }

      if (data.startsWith('ap_skip:')) {
        const leadId = data.slice('ap_skip:'.length).trim()
        await db.outreachLead.update({ where: { id: leadId }, data: { status: 'skipped', nextSendAt: null } }).catch(() => {})
        await db.outreachMessage.updateMany({
          where: { outreachLeadId: leadId, status: { in: ['draft', 'approved'] } },
          data: { status: 'skipped' },
        }).catch(() => {})
        await answerCallbackQuery(cb.id, 'Skipped')
        await sendTelegramMessage(targetChatId, `⏭ <b>Skipped.</b> This lead will not be contacted.`)
        return NextResponse.json({ ok: true })
      }

      if (data === 'hunting_checkin:getting_replies') {
        await answerCallbackQuery(cb.id, 'Awesome!')
        await sendTelegramMessage(
          targetChatId,
          `🎉 <b>Awesome work!</b> Keep momentum going — and remember you can upload a screenshot of any positive reply on <b>/rewards</b> to earn bonus credits!`,
          {
            reply_markup: {
              inline_keyboard: [
                [{ text: '🏆 Claim Bonus Credits ↗', url: `${APP_URL}/rewards` }],
                [{ text: '🚀 Open Leads Dashboard ↗', url: `${APP_URL}/leads` }],
              ],
            },
          },
        )
        return NextResponse.json({ ok: true })
      }

      if (data === 'hunting_checkin:no_replies') {
        await answerCallbackQuery(cb.id, 'Let us review your outreach!')
        const chatIdStr = String(targetChatId)
        const linkedUser = await db.user.findFirst({
          where: { telegram_chat_id: chatIdStr },
          select: { id: true },
        })
        if (linkedUser) {
          await db.auditLog
            .create({
              data: {
                userId: linkedUser.id,
                adminId: linkedUser.id,
                action: 'TELEGRAM_OUTREACH_HELP_REQUESTED',
                targetType: 'USER',
                targetId: linkedUser.id,
                details: { chatId: chatIdStr },
              },
            })
            .catch(() => {})
        }
        await sendTelegramMessage(
          targetChatId,
          `📸 <b>Send Us a Screenshot of Your Outreach</b>\n\nReply right here in this chat with a <b>screenshot</b> of the message/email you sent.\nOur team will review your pitch and send tailored tips to boost your reply rate!`,
        )
        return NextResponse.json({ ok: true })
      }

      await answerCallbackQuery(cb.id, 'Opening Lead Hunter Web Dashboard...')
      await sendTelegramMessage(
        targetChatId,
        `🌐 <b>Lead Hunter Web Dashboard:</b>\n\nAll verified client opportunities, buyer intelligence reports, contact unlocks, and credit balance tracking are exclusively managed on your web dashboard.`,
        {
          reply_markup: {
            inline_keyboard: DASHBOARD_KEYBOARD,
          },
        },
      )
      return NextResponse.json({ ok: true })
    }

    // 2. Handle Outreach Screenshots sent as Photos
    if (Array.isArray(update.message?.photo) && update.message.photo.length > 0) {
      const chatId = update.message.chat.id
      const chatIdStr = String(chatId)
      const linkedUser = await db.user.findFirst({
        where: { telegram_chat_id: chatIdStr },
        select: { id: true, name: true, email: true },
      })

      if (linkedUser) {
        const largest = update.message.photo[update.message.photo.length - 1]
        const caption = (update.message.caption || '').trim()
        const photoDataUrl = await fetchTelegramPhotoDataUrl(largest.file_id)
        await db.supportTicket
          .create({
            data: {
              userId: linkedUser.id,
              subject: `[Outreach Review] Telegram screenshot from ${linkedUser.name || linkedUser.email}`.slice(0, 200),
              category: 'leads',
              priority: 'normal',
              messages: {
                create: {
                  authorId: linkedUser.id,
                  authorRole: 'user',
                  body: photoDataUrl
                    ? `User clicked "Not Getting Reply" on Telegram outreach check-in and uploaded a screenshot for reply-rate review.${caption ? `\n\nUser note: ${caption}` : '\n\n(No text caption provided by user.)'}`
                    : `User clicked "Not Getting Reply" on Telegram outreach check-in and uploaded a screenshot for reply-rate review.\nTelegram file_id: ${largest.file_id}${caption ? `\n\nUser note: ${caption}` : '\n\n(No text caption provided by user.)'}`,
                  imageUrl: photoDataUrl ? JSON.stringify([photoDataUrl]) : null,
                },
              },
            },
          })
          .catch(() => {})
      }

      await sendTelegramMessage(
        chatId,
        `✅ <b>Screenshot Received!</b>\n\nOur team has logged your outreach screenshot for review and will follow up with feedback shortly.`,
        { reply_markup: { inline_keyboard: DASHBOARD_KEYBOARD } },
      )
      return NextResponse.json({ ok: true })
    }

    // 3. Handle Text Messages & Slash Commands
    if (update.message?.text) {
      await handleTextMessage(update.message)
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ ok: true })
  } catch (error: any) {
    console.error('[Telegram Webhook] Error processing update:', error.message)
    return NextResponse.json({ ok: false, error: error.message }, { status: 200 }) // Return 200 so Telegram does not loop retries
  }
}

async function recordDetectedChat(chat: any) {
  if (!chat || !chat.id) return
  const chatIdStr = String(chat.id)
  const title =
    chat.title ||
    (chat.username ? `@${chat.username}` : null) ||
    `${chat.first_name || ''} ${chat.last_name || ''}`.trim() ||
    'Telegram Chat'
  const type = chat.type || 'group'

  try {
    const existing = await db.setting.findUnique({
      where: { key: 'telegram_detected_chats' },
    })
    const list: Array<{ id: string; title: string; type: string; lastSeen: string }> =
      Array.isArray(existing?.value) ? (existing?.value as any) : []

    const filtered = list.filter((c) => String(c.id) !== chatIdStr)
    filtered.unshift({
      id: chatIdStr,
      title,
      type,
      lastSeen: new Date().toISOString(),
    })

    const updatedList = filtered.slice(0, 20)
    await db.setting.upsert({
      where: { key: 'telegram_detected_chats' },
      create: {
        key: 'telegram_detected_chats',
        value: updatedList,
        description: 'Auto-detected Telegram channels and groups the bot was added to',
      },
      update: {
        value: updatedList,
      },
    })
  } catch (err: any) {
    console.warn('[Telegram Webhook] Failed to record detected chat:', err.message)
  }
}

async function handleTextMessage(message: any) {
  const chatId = message.chat.id
  const text = (message.text || '').trim()
  const tgUsername = message.from?.username || null

  // 1. /start command (Account linking or Referral)
  if (text.startsWith('/start')) {
    const payload = text.split(/\s+/)[1]?.trim()
    await handleStartCommand(chatId, tgUsername, payload)
    return
  }

  // Fallback for any other commands (/leads, /claim, /balance, /help, etc.) or chat messages:
  // Direct hunter 100% to the web dashboard as requested
  await sendTelegramMessage(
    chatId,
    `👋 <b>Welcome to The Lead Hunter Club!</b>\n\nAll verified client opportunities, AI buyer intelligence, contact claiming, and credit balances are managed directly on the web dashboard.\n\nThis bot will notify you here in real time whenever fresh leads drop or your account requires attention.`,
    {
      reply_markup: {
        inline_keyboard: DASHBOARD_KEYBOARD,
      },
    },
  )
}

async function handleStartCommand(chatId: number | string, tgUsername: string | null, payload?: string) {
  const chatIdStr = String(chatId)

  // A. Payload is a Referral Code / Link: ref_XXXXX
  if (payload && payload.startsWith('ref_')) {
    const refCode = payload.replace(/^ref_/, '')
    const existingUser = await db.user.findFirst({
      where: { telegram_chat_id: chatIdStr },
    })

    if (existingUser) {
      await sendTelegramMessage(
        chatId,
        `⚠️ Your Telegram account is already linked to <b>${escapeTgHtml(existingUser.email)}</b>.`,
        {
          reply_markup: {
            inline_keyboard: DASHBOARD_KEYBOARD,
          },
        },
      )
      return
    }

    await sendTelegramMessage(
      chatId,
      `🎉 Welcome to <b>Lead Hunter Club</b>!\nYou joined through an invite link!\n\nTo claim your <b>+10 bonus credits</b>:\n1. Register on the website: <a href="${APP_URL}/register?ref=${encodeURIComponent(refCode)}">${APP_URL}/register</a>\n2. Go to <b>Settings</b> and tap <b>Connect Telegram</b> to link this chat.`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: '🚀 Register & Claim Bonus ↗', url: `${APP_URL}/register?ref=${encodeURIComponent(refCode)}` }],
          ],
        },
      },
    )
    return
  }

  // B. Payload is a User ID (Account Linking from /settings)
  if (payload) {
    const targetUser = await db.user.findUnique({
      where: { id: payload },
    })

    if (!targetUser) {
      await sendTelegramMessage(
        chatId,
        `❌ Invalid link code. Please open <a href="${APP_URL}/settings">${APP_URL}/settings</a> and click <b>Connect Telegram</b> again.`,
        {
          reply_markup: {
            inline_keyboard: DASHBOARD_KEYBOARD,
          },
        },
      )
      return
    }

    // Link user
    await db.user.update({
      where: { id: targetUser.id },
      data: {
        telegram_chat_id: chatIdStr,
        telegram_username: tgUsername,
      },
    })

    // Award Telegram connection bounty (+10 credits) once
    try {
      await (referralService as any).awardTelegramConnectionBounty?.(targetUser.id)
    } catch {
      // ignore if already awarded
    }

    await sendTelegramMessage(
      chatId,
      `✅ <b>Account Successfully Linked!</b>\n\nWelcome, <b>${escapeTgHtml(targetUser.name || 'Hunter')}</b>!\n• <b>Account:</b> ${escapeTgHtml(targetUser.email)}\n\nYou will now receive <b>instant Telegram alerts</b> the moment verified client opportunities matching your niches are approved.\n\nAll lead discovery, AI intelligence, and contact claiming happen on your web dashboard:`,
      {
        reply_markup: {
          inline_keyboard: DASHBOARD_KEYBOARD,
        },
      },
    )

    // Only send the New Member Quick Start Guide if the account was created within the last 3 days
    const accountAgeMs = Date.now() - new Date(targetUser.createdAt).getTime()
    const isNewMember = accountAgeMs <= 3 * 24 * 60 * 60 * 1000
    if (isNewMember) {
      await sendTelegramMessage(
        chatId,
        `<b>Quick Start Guide (3 Steps)</b>\n\n1. <b>Browse &amp; Filter:</b> Open /leads and filter by your exact niche.\n2. <b>Save &amp; Unlock:</b> Read the AI brief first, then spend credits only on strong-fit clients.\n3. <b>Get Free Pitch Reviews:</b> Whenever we check in, tap <i>Not Getting Reply</i> and send a screenshot here for direct feedback.\n\nTip: Upload screenshots of positive client replies on /rewards for bonus credits.`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Browse Live Leads ↗', url: `${APP_URL}/leads` }],
              [{ text: 'Milestone Rewards ↗', url: `${APP_URL}/rewards` }],
            ],
          },
        },
      )
    }
    return
  }

  // C. Plain /start without link code
  const linkedUser = await db.user.findFirst({
    where: { telegram_chat_id: chatIdStr },
    select: { id: true, name: true, email: true },
  })

  if (linkedUser) {
    await sendTelegramMessage(
      chatId,
      `👋 <b>Welcome Back, ${escapeTgHtml(linkedUser.name || 'Hunter')}!</b>\n\nYour Telegram is linked to <b>${escapeTgHtml(linkedUser.email)}</b>.\n\nAll live leads, buyer intelligence, and contact unlocks live on your web dashboard:`,
      {
        reply_markup: {
          inline_keyboard: DASHBOARD_KEYBOARD,
        },
      },
    )
    return
  }

  // D. Unlinked user sending /start
  await sendTelegramMessage(
    chatId,
    `👋 <b>Welcome to The Lead Hunter Club!</b>\n\nWe monitor live public platforms for high-intent clients asking for service providers right now.\n\nTo link this Telegram chat for instant lead alerts:\n1. Open your Lead Hunter dashboard.\n2. Go to <b>Settings</b> &rarr; tap <b>Connect Telegram</b>.\n\nAll verified leads, AI intelligence, and contact claiming live on the web dashboard:`,
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: '🚀 Open Lead Hunter Dashboard ↗', url: `${APP_URL}/leads` }],
          [{ text: '🌐 Register Account ↗', url: `${APP_URL}/register` }],
        ],
      },
    },
  )
}

async function fetchTelegramPhotoDataUrl(fileId: string): Promise<string | null> {
  try {
    const { botToken } = await getTelegramConfig()
    if (!botToken) return null

    const metaRes = await fetch(
      `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`,
    )
    if (!metaRes.ok) return null
    const metaJson = (await metaRes.json()) as { ok?: boolean; result?: { file_path?: string } }
    const filePath = metaJson?.result?.file_path
    if (!metaJson?.ok || !filePath) return null

    const imgRes = await fetch(`https://api.telegram.org/file/bot${botToken}/${filePath}`)
    if (!imgRes.ok) return null
    const buf = await imgRes.arrayBuffer()
    const ext = filePath.split('.').pop()?.toLowerCase()
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
    return `data:${mime};base64,${Buffer.from(buf).toString('base64')}`
  } catch {
    return null
  }
}
