import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { oracleDb } from '@/lib/oracle-db'
import { getPlanCredits } from '@/lib/config/plans'
import { creditService } from '@/lib/services/credits'
import { emailService } from '@/lib/services/email'
import type { RenewalStage } from '@/lib/email-templates'

export const dynamic = 'force-dynamic'

/**
 * Daily Maintenance & Subscription Governance Cron:
 * 1. Downgrades expired paid subscriptions back to FREE starter tier.
 * 2. Refreshes monthly starter credits (50 credits) for FREE tier members whose month ended.
 * 3. Purges unclaimed leads older than 10 days from active discovery while safeguarding claimed leads.
 */
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET

    // Optional secret check if CRON_SECRET is configured in environment
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      const apiKey = request.nextUrl.searchParams.get('key')
      if (apiKey !== cronSecret) {
        return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Invalid cron authorization' }, { status: 401 })
      }
    }

    const now = new Date()
    let downgradedCount = 0
    let freeRefreshedCount = 0

    // 1. Scan for paid users whose subscription has expired without renewal
    const expiredPaidAccounts = await db.creditAccount.findMany({
      where: {
        renewalDate: { lte: now },
        user: {
          plan: { not: 'FREE' },
        },
      },
      include: {
        user: { select: { id: true, name: true, email: true, plan: true, razorpayCurrentPeriodEnd: true } },
      },
    })

    const freeLimit = getPlanCredits('FREE')

    for (const account of expiredPaidAccounts) {
      // Check if user has an active renewed period in razorpayCurrentPeriodEnd
      const hasPaidRenewal =
        account.user.razorpayCurrentPeriodEnd && account.user.razorpayCurrentPeriodEnd > now

      if (!hasPaidRenewal) {
        const nextRenewal = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

        await db.$transaction(async (tx) => {
          // 48-hour re-subscribe grace window for lapsed users to recover leftover credits
          const leftover = Math.max(0, account.subscriptionBalance - freeLimit)
          const totalLockedRollover = account.rolloverBalance + leftover
          const rolloverExpiresAt = totalLockedRollover > 0 ? new Date(now.getTime() + 48 * 60 * 60 * 1000) : null

          await tx.user.update({
            where: { id: account.userId },
            data: { plan: 'FREE' },
          })

          await tx.creditAccount.update({
            where: { userId: account.userId },
            data: {
              subscriptionBalance: freeLimit,
              renewalDate: nextRenewal,
              rolloverBalance: totalLockedRollover,
              rolloverExpiresAt,
            },
          })

          await tx.auditLog.create({
            data: {
              userId: account.userId,
              adminId: 'system_cron',
              action: 'PLAN_DOWNGRADED',
              targetType: 'USER',
              targetId: account.userId,
              details: {
                previousPlan: account.user.plan,
                newPlan: 'FREE',
                reason: 'subscription_expired_daily_cron',
                subscriptionCredits: freeLimit,
                renewalDate: nextRenewal.toISOString(),
              },
            },
          })
        })

        if (account.user?.email) {
          try {
            const { emailService } = await import('@/lib/services/email')
            emailService
              .sendPlanChange(
                { name: account.user.name || '', email: account.user.email },
                'FREE',
                freeLimit,
                'downgrade',
                account.user.plan,
              )
              .catch((err) => console.warn('[Subscription Check Cron] Downgrade email failed:', err))
          } catch (e) {
            console.warn('[Subscription Check Cron] Error loading emailService:', e)
          }
        }

        downgradedCount++
      }
    }

    // 2. Scan for free tier users whose month has completed to refresh their 50 starter credits
    const expiredFreeAccounts = await db.creditAccount.findMany({
      where: {
        renewalDate: { lte: now },
        user: {
          plan: 'FREE',
        },
      },
      select: {
        userId: true,
      },
    })

    for (const freeAcc of expiredFreeAccounts) {
      // Trigger just-in-time refresh via creditService
      await creditService.getBalances(freeAcc.userId).catch((err) => {
        console.warn('[Cron] Free credit refresh failed for user:', freeAcc.userId, err)
      })
      freeRefreshedCount++
    }

    // 3. Multi-stage Pre-Renewal & Day-0 Downgrade Reminders (-7, -3, -2, -1, 0)
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    const twentyDaysAgo = new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000)
    let renewalNoticesSent = 0

    const upcomingRenewals = await db.creditAccount.findMany({
      where: {
        renewalDate: { gte: now, lte: sevenDaysFromNow },
        user: { plan: { not: 'FREE' } },
      },
      include: {
        user: { select: { id: true, name: true, email: true, plan: true } },
      },
    })

    for (const item of upcomingRenewals) {
      if (!item.user?.email || !item.renewalDate) continue

      const msRemaining = item.renewalDate.getTime() - now.getTime()
      const daysRemaining = Math.ceil(msRemaining / (24 * 60 * 60 * 1000))

      let stage: RenewalStage | null = null
      if (daysRemaining === 7) stage = -7
      else if (daysRemaining === 3) stage = -3
      else if (daysRemaining === 2) stage = -2
      else if (daysRemaining === 1) stage = -1
      else if (daysRemaining <= 0) stage = 0

      if (stage === null) continue

      const logType = stage === -3 ? 'renewal_reminder' : `renewal_stage_${stage}`
      const alreadySent = await db.emailLog.findFirst({
        where: {
          to: item.user.email,
          type: logType,
          sentAt: { gte: twentyDaysAgo },
        },
      })

      if (!alreadySent) {
        const formattedDate = item.renewalDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
        const downgradeTime = item.renewalDate.toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZone: 'Asia/Kolkata',
        }) + ' IST'

        await emailService
          .sendRenewalLifecycleNotice(
            { name: item.user.name || '', email: item.user.email },
            stage,
            item.user.plan,
            formattedDate,
            downgradeTime,
          )
          .catch((err) => console.warn(`[Cron] Renewal stage ${stage} failed:`, err))
        renewalNoticesSent++
      }
    }

    // 3b. Post-Downgrade Win-Back Emails (+1, +2, +3, +7 days after PLAN_DOWNGRADED)
    const eightDaysAgo = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000)
    const recentDowngrades = await db.auditLog.findMany({
      where: {
        action: 'PLAN_DOWNGRADED',
        createdAt: { gte: eightDaysAgo },
      },
      orderBy: { createdAt: 'desc' },
    })

    const seenDowngradedUsers = new Set<string>()
    for (const log of recentDowngrades) {
      if (!log.userId || seenDowngradedUsers.has(log.userId)) continue
      seenDowngradedUsers.add(log.userId)

      const daysSince = Math.floor((now.getTime() - log.createdAt.getTime()) / (24 * 60 * 60 * 1000))
      let postStage: RenewalStage | null = null
      if (daysSince === 1) postStage = 1
      else if (daysSince === 2) postStage = 2
      else if (daysSince === 3) postStage = 3
      else if (daysSince === 7) postStage = 7

      if (postStage === null) continue

      const downgradedUser = await db.user.findUnique({
        where: { id: log.userId },
        select: { name: true, email: true, plan: true },
      })
      if (!downgradedUser?.email || downgradedUser.plan !== 'FREE') continue

      const logType = `renewal_stage_${postStage}`
      const alreadySent = await db.emailLog.findFirst({
        where: {
          to: downgradedUser.email,
          type: logType,
          sentAt: { gte: twentyDaysAgo },
        },
      })

      if (!alreadySent) {
        const prevPlan = (log.details as Record<string, unknown> | null)?.previousPlan
        const planName = typeof prevPlan === 'string' && prevPlan !== 'FREE' ? prevPlan : 'FREELANCER'
        const formattedDate = log.createdAt.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })

        await emailService
          .sendRenewalLifecycleNotice(
            { name: downgradedUser.name || '', email: downgradedUser.email },
            postStage,
            planName,
            formattedDate,
          )
          .catch((err) => console.warn(`[Cron] Post-downgrade stage +${postStage} failed:`, err))
        renewalNoticesSent++
      }
    }

    // 4. Purge unclaimed leads older than 10 days from active discovery feed
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)
    let purgedUnclaimedCount = 0
    let preservedClaimedCount = 0

    try {
      const candidates = await oracleDb.leadPost.findMany({
        where: {
          created_at: { lt: tenDaysAgo },
          is_deleted: false,
        },
        select: { id: true },
      })

      if (candidates.length > 0) {
        const candidateIds = candidates.map((c) => c.id)

        const claimedStates = await db.userLeadState.findMany({
          where: {
            leadId: { in: candidateIds },
            OR: [{ isSaved: true }, { isRevealed: true }, { status: { not: 'new' } }],
          },
          select: { leadId: true },
        })

        const claimedSet = new Set(claimedStates.map((s) => s.leadId))
        const safePurgeIds = candidateIds.filter((id) => !claimedSet.has(id))

        if (safePurgeIds.length > 0) {
          await oracleDb.leadPost.updateMany({
            where: { id: { in: safePurgeIds } },
            data: { is_deleted: true },
          })
          purgedUnclaimedCount = safePurgeIds.length
        }
        preservedClaimedCount = claimedSet.size
      }
    } catch (purgeErr) {
      console.warn('[Cron] Lead purge non-critical error:', purgeErr)
    }

    // 4. Run automated Telegram marketing & retention drip evaluations (all 6 flows)
    let tgDripsResult = { processed: 0, sent: 0, errors: 0 }
    try {
      const { runTelegramAutomatedDrips } = await import('@/lib/services/telegram-drips')
      tgDripsResult = await runTelegramAutomatedDrips()
    } catch (tgDripErr) {
      console.warn('[Cron] Telegram drips non-critical error:', tgDripErr)
    }

    return NextResponse.json({
      success: true,
      timestamp: now.toISOString(),
      summary: {
        downgradedExpiredPaidAccounts: downgradedCount,
        refreshedFreeStarterAccounts: freeRefreshedCount,
        upcomingRenewalNoticesSent: renewalNoticesSent,
        telegramDrips: tgDripsResult,
        purgedUnclaimedLeadsOlderThan10Days: purgedUnclaimedCount,
        permanentlyPreservedClaimedLeads: preservedClaimedCount,
      },
    })
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Cron maintenance task failed'
    console.error('[Cron Maintenance] Error:', error)
    return NextResponse.json({ code: 'CRON_ERROR', message: msg }, { status: 500 })
  }
}
