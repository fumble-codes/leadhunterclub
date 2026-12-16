import { db } from '@/lib/db'
import { sendTelegramMessage, escapeTgHtml } from './telegram'

export interface DripConfig {
  enabled: boolean
  template: string
  threshold?: number
  intervalDays?: number
  afterDays?: number
}

export type DripCampaignKey = keyof Omit<TelegramDripSettings, 'timing' | 'testUserIds' | 'testChannelId'>

export interface TelegramTimingConfig {
  sendHourIst: number
  sendMinuteIst: number
  respectTimingWindow: boolean
}

export interface TelegramDripSettings {
  testUserIds?: string[]
  testChannelId?: string
  timing: TelegramTimingConfig
  daily_group_digest: DripConfig
  positive_reply_social_proof: DripConfig
  free_upsell: DripConfig
  free_hunting_checkin: DripConfig
  free_low_credits: DripConfig
  free_marketing_funnel: DripConfig
  paid_sales_tips: DripConfig
  paid_hunting_checkin: DripConfig
  low_credits: DripConfig
  pre_renewal: DripConfig
  grace_period: DripConfig
  win_back: DripConfig
}

export const DEFAULT_TELEGRAM_DRIPS: TelegramDripSettings = {
  timing: {
    sendHourIst: 10,
    sendMinuteIst: 0,
    respectTimingWindow: false,
  },
  daily_group_digest: {
    enabled: true,
    template: `📊 <b>Daily Lead Hunter Pulse</b>\n\n🔥 Fresh verified client opportunities are live on the dashboard.\n💡 Tip: Reaching out within the first 2 hours doubles your reply rate.\n\n👉 Check today's leads now:`,
  },
  positive_reply_social_proof: {
    enabled: true,
    template: `🏆 <b>Hunter Win Alert!</b>\n\nAnother member just landed a <b>positive client reply</b> using Lead Hunter Club!\nVerified high-intent leads + fast personalized outreach = real pipeline.\n\n👉 Unlock your next client opportunity:`,
  },
  free_upsell: {
    enabled: true,
    template: `🔥 <b>45+ High-Paying Client Leads Approved This Week!</b>\n\nHi {name}, you're currently on the <b>Free Starter Plan</b>.\nHunters on <b>Freelancer Pro</b> unlock direct client emails & close ₹50k+ contracts.\n\n⚡ Upgrade now to get <b>1,000 monthly credits</b> + 15-day rollover:`,
  },
  free_hunting_checkin: {
    enabled: true,
    intervalDays: 3,
    template: `🎯 <b>Quick Hunting Check-In</b>\n\nHi {name}, how is your outreach going over the last few days?\nTap an option below so we can help you land replies faster:`,
  },
  free_low_credits: {
    enabled: true,
    threshold: 20,
    template: `⚠️ <b>Free Credits Running Low ({credits} left)</b>\n\nHi {name}, you only have <b>{credits} credits</b> remaining.\nUpgrade to <b>Freelancer Pro</b> for 1,000 monthly credits and uninterrupted outreach:`,
  },
  free_marketing_funnel: {
    enabled: true,
    afterDays: 10,
    template: `💡 <b>Free Growth Playbook — Day 10+</b>\n\nHi {name}, still testing Lead Hunter on Free?\nHere's what top freelancers do: pick 2 niche leads/day, mention their exact pain point in line 1, and follow up in 48h.\n\n⚡ Ready for 1,000 monthly credits?`,
  },
  paid_sales_tips: {
    enabled: true,
    intervalDays: 5,
    template: `💎 <b>Pro Sales Tip — Lead Hunter Club</b>\n\nHi {name}, quick tip to boost your close rate:\nLead with 1 relevant case study + a 2-sentence audit of their problem instead of a generic portfolio link.\n\n🚀 Put this to work on today's fresh leads:`,
  },
  paid_hunting_checkin: {
    enabled: true,
    intervalDays: 10,
    template: `📈 <b>10-Day Hunting Check-In</b>\n\nHi {name}, checking in on your outreach this cycle! Are you getting client replies from your unlocked leads?`,
  },
  low_credits: {
    enabled: true,
    threshold: 200,
    template: `⚠️ <b>Credits Almost Used ({credits} left)</b>\n\nHi {name}, you have <b>{credits} credits</b> left with <b>{days_left} days</b> remaining in your cycle.\nGrab a <b>Credit Refill Pack</b> (never expires!) so your outreach never stops:`,
  },
  pre_renewal: {
    enabled: true,
    template: `💳 <b>Renewal Reminder ({days_left}d left)</b>\n\nHi {name}, your <b>{plan}</b> subscription renews in <b>{days_left} day(s)</b>.\n• 1,000 fresh credits will be added.\n• Unused credits automatically roll over for <b>15 days</b>.`,
  },
  grace_period: {
    enabled: true,
    template: `🚨 <b>Urgent: 48-Hour Rollover Rescue Window Active</b>\n\nHi {name}, your subscription renewal did not go through.\n⏰ You have <b>48 hours</b> to renew and keep your <b>{credits}</b> rollover credits.`,
  },
  win_back: {
    enabled: true,
    template: `👋 <b>We Miss You on Lead Hunter Club!</b>\n\nHi {name}, 120+ verified client opportunities were just approved this week.\n⚡ Reactivate your membership today:`,
  },
}

export async function getTelegramDripSettings(): Promise<TelegramDripSettings> {
  try {
    const setting = await db.setting.findUnique({ where: { key: 'telegram_drip_settings' } })
    const val = (setting?.value as Record<string, any>) || {}

    const mergeDrip = (key: DripCampaignKey, legacyFlag?: boolean): DripConfig => ({
      enabled: val[key]?.enabled ?? legacyFlag ?? DEFAULT_TELEGRAM_DRIPS[key].enabled,
      template: val[key]?.template || DEFAULT_TELEGRAM_DRIPS[key].template,
      ...(DEFAULT_TELEGRAM_DRIPS[key].threshold !== undefined
        ? { threshold: val[key]?.threshold ?? DEFAULT_TELEGRAM_DRIPS[key].threshold }
        : {}),
      ...(DEFAULT_TELEGRAM_DRIPS[key].intervalDays !== undefined
        ? { intervalDays: val[key]?.intervalDays ?? DEFAULT_TELEGRAM_DRIPS[key].intervalDays }
        : {}),
      ...(DEFAULT_TELEGRAM_DRIPS[key].afterDays !== undefined
        ? { afterDays: val[key]?.afterDays ?? DEFAULT_TELEGRAM_DRIPS[key].afterDays }
        : {}),
    })

    return {
      testUserIds: Array.isArray(val.testUserIds) ? val.testUserIds.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0) : [],
      testChannelId: typeof val.testChannelId === 'string' && val.testChannelId.trim() ? val.testChannelId.trim() : undefined,
      timing: {
        sendHourIst: Number(val.timing?.sendHourIst ?? DEFAULT_TELEGRAM_DRIPS.timing.sendHourIst),
        sendMinuteIst: Number(val.timing?.sendMinuteIst ?? DEFAULT_TELEGRAM_DRIPS.timing.sendMinuteIst),
        respectTimingWindow: Boolean(val.timing?.respectTimingWindow ?? false),
      },
      daily_group_digest: mergeDrip('daily_group_digest'),
      positive_reply_social_proof: mergeDrip('positive_reply_social_proof'),
      free_upsell: mergeDrip('free_upsell', val.free_drips_enabled),
      free_hunting_checkin: mergeDrip('free_hunting_checkin'),
      free_low_credits: mergeDrip('free_low_credits'),
      free_marketing_funnel: mergeDrip('free_marketing_funnel'),
      paid_sales_tips: mergeDrip('paid_sales_tips'),
      paid_hunting_checkin: mergeDrip('paid_hunting_checkin'),
      low_credits: mergeDrip('low_credits'),
      pre_renewal: mergeDrip('pre_renewal', val.renewal_drips_enabled),
      grace_period: mergeDrip('grace_period', val.grace_drips_enabled),
      win_back: mergeDrip('win_back'),
    }
  } catch {
    return DEFAULT_TELEGRAM_DRIPS
  }
}

export function formatDripMessage(
  template: string,
  vars: {
    name?: string | null
    credits?: number | string
    days_left?: number | string
    plan?: string
    link?: string
  },
  appUrl: string,
): string {
  const cleanUrl = appUrl.replace(/\/+$/, '')
  return template
    .replace(/\{name\}/g, escapeTgHtml(vars.name || 'there'))
    .replace(/\{credits\}/g, String(vars.credits ?? 0))
    .replace(/\{days_left\}/g, String(vars.days_left ?? 0))
    .replace(/\{plan\}/g, escapeTgHtml(vars.plan || 'Freelancer Pro'))
    .replace(/\{link\}/g, vars.link || `${cleanUrl}/pricing`)
}

export function getDripButton(
  dripType: DripCampaignKey,
  appUrl: string,
): Array<Array<{ text: string; url?: string; callback_data?: string }>> {
  const cleanUrl = appUrl.replace(/\/+$/, '')
  switch (dripType) {
    case 'free_hunting_checkin':
    case 'paid_hunting_checkin':
      return [
        [
          { text: '✅ Getting Replies', callback_data: 'hunting_checkin:getting_replies' },
          { text: '😕 Not Getting Replies', callback_data: 'hunting_checkin:no_replies' },
        ],
        [{ text: '🚀 Open Leads Dashboard ↗', url: `${cleanUrl}/leads` }],
      ]
    case 'free_upsell':
    case 'free_low_credits':
    case 'free_marketing_funnel':
      return [[{ text: '⚡ Upgrade to Freelancer Pro ↗', url: `${cleanUrl}/pricing` }]]
    case 'low_credits':
      return [[{ text: '💰 Buy Refill Pack ↗', url: `${cleanUrl}/refill` }]]
    case 'pre_renewal':
      return [[{ text: '⚙️ Manage Subscription ↗', url: `${cleanUrl}/settings` }]]
    case 'grace_period':
      return [[{ text: '🔄 Reactivate & Save Rollover ↗', url: `${cleanUrl}/pricing` }]]
    case 'win_back':
      return [[{ text: '🚀 Welcome Back Offer ↗', url: `${cleanUrl}/pricing` }]]
    case 'positive_reply_social_proof':
    case 'daily_group_digest':
    case 'paid_sales_tips':
    default:
      return [[{ text: '🚀 Open Leads Dashboard ↗', url: `${cleanUrl}/leads` }]]
  }
}

async function wasDripSentRecently(userId: string, campaign: string, cooldownHours: number): Promise<boolean> {
  const since = new Date(Date.now() - cooldownHours * 60 * 60 * 1000)
  const existing = await db.auditLog.findFirst({
    where: {
      userId,
      action: 'TELEGRAM_DRIP_SENT',
      targetId: campaign,
      createdAt: { gte: since },
    },
    select: { id: true },
  })
  return Boolean(existing)
}

async function recordDripSent(userId: string, campaign: string) {
  await db.auditLog.create({
    data: {
      userId,
      adminId: 'system_cron',
      action: 'TELEGRAM_DRIP_SENT',
      targetType: 'TELEGRAM_DRIP',
      targetId: campaign,
      details: { campaign },
    },
  })
}

function isWithinIstSendWindow(timing: TelegramTimingConfig, now: Date): boolean {
  if (!timing.respectTimingWindow) return true
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000
  const istHour = new Date(istMs).getUTCHours()
  return istHour === timing.sendHourIst
}

/**
 * Runs scheduled evaluation of all Telegram drip campaigns (Free, Paid, & Group).
 */
export async function runTelegramAutomatedDrips(): Promise<{
  processed: number
  sent: number
  errors: number
}> {
  const settings = await getTelegramDripSettings()
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.theleadhunterclub.com'
  const now = new Date()

  if (!isWithinIstSendWindow(settings.timing, now)) {
    return { processed: 0, sent: 0, errors: 0 }
  }

  let processed = 0
  let sent = 0
  let errors = 0

  try {
    // 0. Group broadcasts (daily digest + recent positive reply social proof)
    const testUserIds = settings.testUserIds ?? []
    const isTestMode = testUserIds.length > 0
    const channelSetting = await db.setting.findUnique({ where: { key: 'telegram_community_channel' } })
    const prodChannelId = (channelSetting?.value as Record<string, any> | null)?.channel_id
    const channelId = isTestMode ? settings.testChannelId : prodChannelId

    if (channelId && settings.daily_group_digest.enabled) {
      const sentToday = await wasDripSentRecently('system_group', 'daily_group_digest', 20)
      if (!sentToday) {
        const text = formatDripMessage(settings.daily_group_digest.template, {}, appUrl)
        const res = await sendTelegramMessage(channelId, text, {
          inline_keyboard: getDripButton('daily_group_digest', appUrl),
        })
        if (res.success) {
          sent++
          await recordDripSent('system_group', 'daily_group_digest').catch(() => {})
        } else {
          errors++
        }
      }
    }

    if (channelId && settings.positive_reply_social_proof.enabled) {
      const recentWin = await db.milestoneProof.findFirst({
        where: {
          status: 'APPROVED',
          type: 'POSITIVE_REPLY',
          reviewedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
        select: { id: true },
      })
      if (recentWin) {
        const alreadyBroadcast = await wasDripSentRecently('system_group', `social_proof:${recentWin.id}`, 72)
        if (!alreadyBroadcast) {
          const text = formatDripMessage(settings.positive_reply_social_proof.template, {}, appUrl)
          const res = await sendTelegramMessage(channelId, text, {
            inline_keyboard: getDripButton('positive_reply_social_proof', appUrl),
          })
          if (res.success) {
            sent++
            await recordDripSent('system_group', `social_proof:${recentWin.id}`).catch(() => {})
          } else {
            errors++
          }
        }
      }
    }

    // Fetch all active users with linked Telegram chat ID (restricted to testUserIds when in test mode)
    const users = await db.user.findMany({
      where: {
        status: { in: ['ACTIVE', 'active'] },
        telegram_chat_id: { not: null },
        ...(isTestMode ? { id: { in: testUserIds } } : {}),
      },
      include: { creditAccount: true },
    })

    for (const user of users) {
      if (!user.telegram_chat_id) continue
      processed++

      const account = user.creditAccount
      const totalCredits = (account?.subscriptionBalance ?? 0) + (account?.rolloverBalance ?? 0)
      const renewalDate = account?.renewalDate ? new Date(account.renewalDate) : null
      const daysUntilRenewal = renewalDate
        ? Math.ceil((renewalDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        : null
      const accountAgeDays = Math.floor((now.getTime() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24))

      const dispatch = async (
        campaign: DripCampaignKey,
        cooldownHours: number,
        vars: Parameters<typeof formatDripMessage>[1],
      ) => {
        if (await wasDripSentRecently(user.id, campaign, cooldownHours)) return false
        const text = formatDripMessage(settings[campaign].template, vars, appUrl)
        const ok = await sendTelegramMessage(user.telegram_chat_id!, text, {
          inline_keyboard: getDripButton(campaign, appUrl),
        })
        if (ok.success) {
          sent++
          await recordDripSent(user.id, campaign).catch(() => {})
          return true
        }
        errors++
        return false
      }

      if (user.plan === 'FREE') {
        // Free low credits -> Upgrade CTA (checked before general upsell!)
        const freeThreshold = settings.free_low_credits.threshold ?? 20
        if (settings.free_low_credits.enabled && totalCredits <= freeThreshold) {
          if (await dispatch('free_low_credits', 72, { name: user.name, credits: totalCredits })) continue
        }

        // Free hunting check-in every 3-4 days with interactive buttons
        const freeIntervalHours = (settings.free_hunting_checkin.intervalDays ?? 3) * 24 - 2
        if (settings.free_hunting_checkin.enabled && accountAgeDays >= 3) {
          if (await dispatch('free_hunting_checkin', freeIntervalHours, { name: user.name })) continue
        }

        // Day 10+ unpaid -> Free marketing funnel
        const funnelDays = settings.free_marketing_funnel.afterDays ?? 10
        if (settings.free_marketing_funnel.enabled && accountAgeDays >= funnelDays) {
          if (await dispatch('free_marketing_funnel', 72, { name: user.name })) continue
        }

        // General daily free upsell
        if (settings.free_upsell.enabled) {
          await dispatch('free_upsell', 22, { name: user.name, plan: 'Free Starter' })
        }
        continue
      }

      // PAID USERS
      // 1. 48-hour grace period alert
      if (settings.grace_period.enabled && account?.rolloverExpiresAt && (account.rolloverBalance ?? 0) > 0) {
        const hoursLeft = Math.ceil((new Date(account.rolloverExpiresAt).getTime() - now.getTime()) / (1000 * 60 * 60))
        if (hoursLeft > 0 && hoursLeft <= 48) {
          if (await dispatch('grace_period', 20, { name: user.name, credits: account.rolloverBalance })) continue
        }
      }

      // 2. Last 3 days pre-renewal reminder
      if (settings.pre_renewal.enabled && daysUntilRenewal !== null && daysUntilRenewal >= 1 && daysUntilRenewal <= 3) {
        if (await dispatch('pre_renewal', 20, { name: user.name, days_left: daysUntilRenewal, plan: user.plan })) continue
      }

      // 3. Credits used / low (including 0) with subscription days left -> promote /refill pack
      const lowThreshold = settings.low_credits.threshold ?? 200
      if (settings.low_credits.enabled && totalCredits <= lowThreshold && (daysUntilRenewal ?? 1) > 0) {
        if (await dispatch('low_credits', 48, { name: user.name, credits: totalCredits, days_left: daysUntilRenewal ?? 0 })) continue
      }

      // 4. Paid 10-day hunting check-in with interactive buttons
      const paidCheckinHours = (settings.paid_hunting_checkin.intervalDays ?? 10) * 24 - 2
      if (settings.paid_hunting_checkin.enabled) {
        if (await dispatch('paid_hunting_checkin', paidCheckinHours, { name: user.name })) continue
      }

      // 5. Paid sales tips & benefits
      const tipsHours = (settings.paid_sales_tips.intervalDays ?? 5) * 24 - 2
      if (settings.paid_sales_tips.enabled) {
        await dispatch('paid_sales_tips', tipsHours, { name: user.name })
      }
    }
  } catch (err: any) {
    console.error('[TelegramDrips] Execution error:', err.message)
    errors++
  }

  return { processed, sent, errors }
}
