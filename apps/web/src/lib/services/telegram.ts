import { db } from '@/lib/db'

export interface TelegramConfig {
  botToken: string
  botUsername: string
  enabled: boolean
}

export async function getTelegramConfig(): Promise<TelegramConfig> {
  const envToken = process.env.TELEGRAM_BOT_TOKEN
  const envUser = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || process.env.TELEGRAM_BOT_USERNAME

  if (envToken && envToken.trim()) {
    return {
      botToken: envToken.trim(),
      botUsername: (envUser || '').trim().replace(/^@/, ''),
      enabled: true,
    }
  }

  // Fallback to database setting
  try {
    const setting = await db.setting.findUnique({
      where: { key: 'telegram_config' },
    })
    const val = (setting?.value as Record<string, any>) || {}
    return {
      botToken: (val.bot_token || '').trim(),
      botUsername: (val.bot_username || '').trim().replace(/^@/, ''),
      enabled: val.enabled !== false && Boolean(val.bot_token),
    }
  } catch {
    return { botToken: '', botUsername: '', enabled: false }
  }
}

export async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string,
): Promise<boolean> {
  const config = await getTelegramConfig()
  if (!config.enabled || !config.botToken) return false
  try {
    const res = await fetch(`https://api.telegram.org/bot${config.botToken}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callback_query_id: callbackQueryId, ...(text ? { text } : {}) }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  options?: {
    parse_mode?: 'HTML' | 'MarkdownV2' | 'Markdown'
    inline_keyboard?: Array<Array<{ text: string; url?: string; callback_data?: string }>>
    reply_markup?: {
      inline_keyboard?: Array<Array<{ text: string; url?: string; callback_data?: string }>>
    }
  },
): Promise<{ success: boolean; messageId?: number; error?: string }> {
  const config = await getTelegramConfig()
  if (!config.enabled || !config.botToken) {
    return { success: false, error: 'Telegram bot is not configured or disabled.' }
  }

  const replyMarkup =
    options?.reply_markup ||
    (options?.inline_keyboard ? { inline_keyboard: options.inline_keyboard } : undefined)

  try {
    const res = await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: options?.parse_mode || 'HTML',
        disable_web_page_preview: false,
        reply_markup: replyMarkup,
      }),
    })

    const data = await res.json()
    if (!data.ok) {
      console.warn(`[Telegram] Failed to send message to ${chatId}:`, data.description)
      return { success: false, error: data.description }
    }

    return { success: true, messageId: data.result?.message_id }
  } catch (err: any) {
    console.error(`[Telegram] Network error sending to ${chatId}:`, err.message)
    return { success: false, error: err.message }
  }
}

export interface TelegramLeadInput {
  id: string
  title?: string | null
  niche?: string | null
  platform?: string | null
  snippet?: string | null
  content?: string | null
  keyword?: string | null
}

export interface TelegramDropConfig {
  staggerEnabled: boolean
  dropGapMinutes: number
}

interface QueuedTelegramDrop {
  lead: TelegramLeadInput
  sendAt: string
  variantIndex: number
}

const LEAD_CARD_VARIANTS: Array<{
  header: string
  cta: string
  button: string
}> = [
  { header: 'New verified lead just landed', cta: 'Claim before competitors reach out.', button: 'View & Claim Lead ↗' },
  { header: 'Fresh client opportunity', cta: 'High-intent buyer actively looking right now.', button: 'Open Lead Intel ↗' },
  { header: 'Spotted a live project request', cta: 'Check the AI brief and send a tailored pitch.', button: 'See Details ↗' },
  { header: 'Lead Hunter Club drop', cta: 'Early replies win — take a quick look.', button: 'Inspect Opportunity ↗' },
  { header: 'Client asking for help right now', cta: 'Unlock verified contact details on the dashboard.', button: 'Unlock Lead ↗' },
  { header: 'Just approved for hunters', cta: 'Read the context before pitching.', button: 'Open on Dashboard ↗' },
]

export function formatTelegramLeadCard(
  lead: TelegramLeadInput,
  appUrl: string,
  variantIndex?: number,
): { text: string; inline_keyboard: Array<Array<{ text: string; url: string }>> } {
  const displayTitle =
    lead.title?.trim() ||
    (lead.niche ? `${lead.niche} Opportunity` : lead.keyword || 'Strategic Client Opportunity')
  const niche = (lead.niche || lead.keyword || 'Strategic Lead').trim().toUpperCase()

  let snippet = lead.snippet || ''
  if (!snippet && lead.content) {
    const clean = lead.content.replace(/\s+/g, ' ').trim()
    snippet = clean.length > 200 ? clean.slice(0, 200) + '...' : clean
  }

  const cleanAppUrl = appUrl.replace(/\/+$/, '')
  const leadUrl = `${cleanAppUrl}/leads?lead=${encodeURIComponent(lead.id)}`
  const idx =
    typeof variantIndex === 'number'
      ? Math.abs(variantIndex) % LEAD_CARD_VARIANTS.length
      : Math.abs(lead.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) % LEAD_CARD_VARIANTS.length
  const v = LEAD_CARD_VARIANTS[idx]

  const text = `💼 <b>${v.header}</b>

🏷️ <b>[${escapeTgHtml(niche)}]</b>
<b>${escapeTgHtml(displayTitle)}</b>

${snippet ? `${escapeTgHtml(snippet)}\n\n` : ''}👉 <i>${v.cta}</i>`

  const inline_keyboard = [[{ text: v.button, url: leadUrl }]]

  return { text, inline_keyboard }
}

export async function getTelegramDropConfig(): Promise<TelegramDropConfig> {
  try {
    const s = await db.setting.findUnique({ where: { key: 'telegram_drop_config' } })
    const v = (s?.value as Record<string, any>) || {}
    return {
      staggerEnabled: v.staggerEnabled !== false,
      dropGapMinutes: Math.min(180, Math.max(1, Number(v.dropGapMinutes) || 15)),
    }
  } catch {
    return { staggerEnabled: true, dropGapMinutes: 15 }
  }
}

export async function saveTelegramDropConfig(cfg: Partial<TelegramDropConfig>): Promise<TelegramDropConfig> {
  const current = await getTelegramDropConfig()
  const next: TelegramDropConfig = {
    staggerEnabled: typeof cfg.staggerEnabled === 'boolean' ? cfg.staggerEnabled : current.staggerEnabled,
    dropGapMinutes:
      cfg.dropGapMinutes !== undefined
        ? Math.min(180, Math.max(1, Math.round(Number(cfg.dropGapMinutes) || 15)))
        : current.dropGapMinutes,
  }
  await db.setting.upsert({
    where: { key: 'telegram_drop_config' },
    create: {
      key: 'telegram_drop_config',
      value: next as any,
      description: 'Telegram staggered lead drop timing configuration',
    },
    update: { value: next as any },
  })
  return next
}

async function deliverSingleTelegramLead(
  lead: TelegramLeadInput,
  variantIndex: number,
  appUrl: string,
  channelId: string | null,
  users: Array<{ telegram_chat_id: string | null }>,
): Promise<{ sent: number; failed: number }> {
  const { text: messageHtml, inline_keyboard } = formatTelegramLeadCard(lead, appUrl, variantIndex)
  let sent = 0
  let failed = 0

  if (channelId) {
    const channelRes = await sendTelegramMessage(channelId, messageHtml, { inline_keyboard })
    if (channelRes.success) sent++
    else failed++
  }

  for (const user of users) {
    if (!user.telegram_chat_id) continue
    const res = await sendTelegramMessage(user.telegram_chat_id, messageHtml, { inline_keyboard })
    if (res.success) sent++
    else failed++
  }

  return { sent, failed }
}

export async function processDueTelegramDrops(): Promise<{ processed: number; remaining: number; sent: number; failed: number }> {
  const setting = await db.setting.findUnique({ where: { key: 'telegram_drop_queue' } })
  const queue = Array.isArray(setting?.value) ? (setting!.value as unknown as QueuedTelegramDrop[]) : []
  if (queue.length === 0) return { processed: 0, remaining: 0, sent: 0, failed: 0 }

  const now = Date.now()
  const due = queue.filter((item) => new Date(item.sendAt).getTime() <= now)
  const pending = queue.filter((item) => new Date(item.sendAt).getTime() > now)

  if (due.length === 0) {
    return { processed: 0, remaining: pending.length, sent: 0, failed: 0 }
  }

  const config = await getTelegramConfig()
  if (!config.enabled || !config.botToken) {
    return { processed: 0, remaining: queue.length, sent: 0, failed: 0 }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.theleadhunterclub.com'
  const [channelSetting, users] = await Promise.all([
    db.setting.findUnique({ where: { key: 'telegram_community_channel' } }),
    db.user.findMany({
      where: { status: { in: ['ACTIVE', 'active'] }, telegram_chat_id: { not: null } },
      select: { telegram_chat_id: true },
    }),
  ])
  const channelId = ((channelSetting?.value as Record<string, any>) || {}).channel_id || null

  let sent = 0
  let failed = 0
  for (const item of due) {
    const r = await deliverSingleTelegramLead(item.lead, item.variantIndex, appUrl, channelId, users)
    sent += r.sent
    failed += r.failed
  }

  await db.setting.upsert({
    where: { key: 'telegram_drop_queue' },
    create: {
      key: 'telegram_drop_queue',
      value: pending as any,
      description: 'Queued Telegram staggered lead drops',
    },
    update: { value: pending as any },
  })

  return { processed: due.length, remaining: pending.length, sent, failed }
}

export async function broadcastTelegramLeadAlert(
  leads: TelegramLeadInput[],
): Promise<{ sent: number; failed: number; queued?: number }> {
  if (!leads || leads.length === 0) return { sent: 0, failed: 0 }
  const config = await getTelegramConfig()
  if (!config.enabled || !config.botToken) return { sent: 0, failed: 0 }

  const dropCfg = await getTelegramDropConfig()
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.theleadhunterclub.com'

  const [channelSetting, users] = await Promise.all([
    db.setting.findUnique({ where: { key: 'telegram_community_channel' } }),
    db.user.findMany({
      where: {
        status: { in: ['ACTIVE', 'active'] },
        telegram_chat_id: { not: null },
      },
      select: { id: true, name: true, telegram_chat_id: true },
    }),
  ])

  const channelVal = (channelSetting?.value as Record<string, any>) || {}
  const channelId = channelVal.channel_id || null
  if (!channelId && users.length === 0) return { sent: 0, failed: 0 }

  // Staggered mode: deliver first lead immediately (if queue empty), schedule the rest spaced by dropGapMinutes
  if (dropCfg.staggerEnabled && leads.length > 1) {
    const existingSetting = await db.setting.findUnique({ where: { key: 'telegram_drop_queue' } })
    const existingQueue = Array.isArray(existingSetting?.value)
      ? (existingSetting!.value as unknown as QueuedTelegramDrop[])
      : []

    let baseMs = Date.now()
    if (existingQueue.length > 0) {
      const latest = Math.max(...existingQueue.map((q) => new Date(q.sendAt).getTime()))
      baseMs = Math.max(baseMs, latest + dropCfg.dropGapMinutes * 60_000)
    }

    let sent = 0
    let failed = 0
    let startIdx = 0

    if (existingQueue.length === 0) {
      const first = await deliverSingleTelegramLead(leads[0], 0, appUrl, channelId, users)
      sent += first.sent
      failed += first.failed
      startIdx = 1
      baseMs = Date.now() + dropCfg.dropGapMinutes * 60_000
    }

    const newItems: QueuedTelegramDrop[] = leads.slice(startIdx).map((lead, i) => ({
      lead,
      variantIndex: (existingQueue.length + startIdx + i) % LEAD_CARD_VARIANTS.length,
      sendAt: new Date(baseMs + i * dropCfg.dropGapMinutes * 60_000).toISOString(),
    }))

    const updatedQueue = [...existingQueue, ...newItems]
    await db.setting.upsert({
      where: { key: 'telegram_drop_queue' },
      create: {
        key: 'telegram_drop_queue',
        value: updatedQueue as any,
        description: 'Queued Telegram staggered lead drops',
      },
      update: { value: updatedQueue as any },
    })

    return { sent, failed, queued: newItems.length }
  }

  let sent = 0
  let failed = 0
  for (let i = 0; i < leads.length; i++) {
    const r = await deliverSingleTelegramLead(leads[i], i, appUrl, channelId, users)
    sent += r.sent
    failed += r.failed
  }

  return { sent, failed }
}

export function escapeTgHtml(str?: string | null): string {
  if (!str) return ''
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}
