import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, AuthRequiredError, ForbiddenError } from '@/lib/auth'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

let cachedTemplates: any = null
let cachedTemplatesExpiresAt = 0
const TEMPLATES_CACHE_TTL_MS = 30_000 // 30s server-side cache

export function invalidateBroadcastTemplatesCache() {
  cachedTemplates = null
  cachedTemplatesExpiresAt = 0
}

const createTemplateSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, 'Template name must be at least 2 characters'),
  subject: z.string().min(2, 'Subject must be at least 2 characters'),
  body: z.string().min(5, 'Body must be at least 5 characters'),
  category: z.string().default('general'),
})

const DEFAULT_LIFECYCLE_TEMPLATES = [
  {
    id: 'tpl-auto-lead-drop',
    name: '🔥 When New Leads Drop & Are Approved (Lead Drop Alert Email)',
    subject: '🔥 New Lead Alert: {{leadTitle}} | Lead Hunter',
    category: 'automated',
    body: `Hi {{name}},

New strategic client requirements matching active market demand have just been reviewed and approved on Lead Hunter.

Lead Title: {{leadTitle}}
Niche: {{niche}}
Platform: {{platform}}

Summary:
{{snippet}}

👉 Claim before competitors reach out:
{{leadUrl}}

Explore All Strategic Leads on Platform:
{{appUrl}}/leads

Happy Hunting,
The Lead Hunter Team`,
  },
  {
    id: 'tpl-auto-account-approved',
    name: '⚡ When User Account is Approved (Welcome Email)',
    subject: 'Your application was approved. Read your initiation deck and enter the grounds.',
    category: 'automated',
    body: `Hi {{name}},

Your request to join The Lead Hunter Club has officially been approved.

You didn't join to endlessly scroll, send cold pitches, or wait around wondering where the clients are. We deliberately changed the game so you can focus strictly on people who are already looking for what you sell.

Before you dive in, place your first bids, and start stacking up those coins, let's get you properly equipped.

Step 1: Learn the Ropes
Read the Initiation Deck — Before you do anything else, flip through the attached guide. It breaks down our exact hunting approach, how we surface high-intent signals, and the framework to move from finding an opportunity to closing it.

📄 [Hunters Onboarding Deck](https://drive.google.com/file/d/1jtPtUCKM5ER4nyRZ4WYO9XN9ZuCIxg80/view?usp=sharing)

Step 2: Enter the Grounds
This is where the action happens. Click below to bypass the velvet rope, claim your spot, and introduce yourself to the rest of the members.

🔗 [Join the Exclusive Community Here](https://chat.whatsapp.com/B548t8Pgb4m9QWQiAr8Xx2)

Your next client is somewhere out there.

Let the hunt begin,

The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-plan-upgrade',
    name: '🚀 When User Upgrades Plan',
    subject: 'Your plan has been upgraded to {{plan}} 🚀',
    category: 'automated',
    body: `Hi {{name}},

Your Lead Hunter Club subscription has successfully upgraded from {{oldPlan}} to {{plan}}!

Your new monthly allowance is {{credits}} credits. Any existing unexpired credits have been rolled over to your account.

Open your updated dashboard:
{{appUrl}}/dashboard

Happy hunting,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-plan-downgrade',
    name: '🔻 When User Downgrades Plan',
    subject: 'Your plan has been changed to {{plan}}',
    category: 'automated',
    body: `Hi {{name}},

Your Lead Hunter Club subscription has transitioned from {{oldPlan}} to {{plan}}.

Your active credits balance is currently {{credits}} credits. You can upgrade back anytime or refill extra credits as needed.

Manage your subscription:
{{appUrl}}/settings

Best regards,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-plan-change',
    name: '🔄 When User Changes Plan',
    subject: 'Your plan change confirmation — {{plan}}',
    category: 'automated',
    body: `Hi {{name}},

Your subscription plan has been updated to {{plan}}.

Your current credit balance is {{credits}} credits.

View your account details:
{{appUrl}}/settings

Best regards,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-credit-topup',
    name: '💰 When User Gets a Credit Topup',
    subject: '+{{addedCredits}} Credits Added to your Lead Hunter Account 💰',
    category: 'automated',
    body: `Hi {{name}},

Great news! {{addedCredits}} credits have been added to your Lead Hunter Club balance.

Your new total balance is {{newTotal}} credits. Any unused balance rolls over for 15 days when your plan renews.

Start claiming fresh client leads now:
{{appUrl}}/leads

Happy hunting,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-low-credits',
    name: '📉 When Credits Drop <= 2 Coins (Low Credits Alert)',
    subject: 'You have only {{creditsRemaining}} credits left — Top up to keep hunting',
    category: 'automated',
    body: `Hi {{name}},

You're running low on credits! You currently have {{creditsRemaining}} credits remaining in your balance.

Don't let high-paying client leads pass by. Grab an instant credit pack and continue claiming hot opportunities:
{{appUrl}}/refill

Best regards,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-renewal-reminder',
    name: '📅 3 Days Before Subscription Renews (Renewal Notice)',
    subject: 'Your Lead Hunter {{plan}} subscription renews in {{daysRemaining}} days',
    category: 'automated',
    body: `Hi {{name}},

This is a quick reminder that your {{plan}} subscription is scheduled to renew in {{daysRemaining}} days (on {{renewalDate}}).

Your unused monthly credits will automatically roll over for 15 days when your plan renews.

Manage your account & billing:
{{appUrl}}/settings

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-renewal-day-minus-7',
    name: '[Automated] 7-Day Subscription Renewal Heads-Up',
    subject: 'Heads up: Your Lead Hunter {{plan}} plan expires in 7 days',
    category: 'automated',
    body: `Hi {{name}},

Quick heads-up: your {{plan}} subscription ends in 7 days (on {{renewalDate}}).

Renew before {{renewalDate}} to keep your 1,000 monthly credits and 15-day rollover active without interruption.

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-renewal-day-minus-2',
    name: '[Automated] 2-Day Subscription Renewal Reminder',
    subject: '2 days left on your Lead Hunter {{plan}} plan',
    category: 'automated',
    body: `Hi {{name}},

Your {{plan}} plan expires in 2 days (on {{renewalDate}}).

If you don't renew, your account will automatically move back to the Free plan (50 credits/month) and you'll lose Pro credit capacity.

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-renewal-day-minus-1',
    name: '[Automated] 1-Day Final Renewal Reminder',
    subject: 'Final reminder: Your {{plan}} plan expires tomorrow',
    category: 'automated',
    body: `Hi {{name}},

Your Lead Hunter {{plan}} subscription expires tomorrow ({{renewalDate}}).

Renew today to keep uninterrupted access to high-intent leads and your full monthly credit allowance.

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-renewal-day-0',
    name: '[Automated] Day-0 Downgrade Time Warning',
    subject: 'Action needed: Your {{plan}} account downgrades today at {{downgradeTime}}',
    category: 'automated',
    body: `Hi {{name}},

Your {{plan}} billing period ends today. Unless renewed, your account will automatically downgrade to the Free plan today at {{downgradeTime}}.

Renew before {{downgradeTime}} to keep your {{plan}} status and credit allowance.

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-downgrade-day-plus-1',
    name: '[Automated] Post-Downgrade Day +1 Notice',
    subject: 'Your Lead Hunter account has been downgraded to Free',
    category: 'automated',
    body: `Hi {{name}},

Your {{plan}} subscription ended yesterday, so your account has been moved to the Free plan (50 credits/month).

Ready to jump back in? You can reactivate {{plan}} anytime in 10 seconds.

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-downgrade-day-plus-2',
    name: '[Automated] Post-Downgrade Day +2 Win-Back',
    subject: 'Verified leads are waiting — reactivate your {{plan}} plan',
    category: 'automated',
    body: `Hi {{name}},

Since moving to the Free plan, you're capped at 50 credits/month instead of 1,000.

New verified buyer leads are dropping daily. Reactivate {{plan}} to unlock full lead volume again.

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-downgrade-day-plus-3',
    name: '[Automated] Post-Downgrade Day +3 Win-Back',
    subject: "Don't miss this week's client leads on Lead Hunter",
    category: 'automated',
    body: `Hi {{name}},

It's been 3 days since your {{plan}} plan ended. Active hunters are claiming fresh buyer leads right now with 1,000 monthly credits + 15-day rollover.

Come back anytime with one click.

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-downgrade-day-plus-7',
    name: '[Automated] Post-Downgrade Day +7 Win-Back',
    subject: 'We miss you at Lead Hunter Club — ready to hunt again?',
    category: 'automated',
    body: `Hi {{name}},

It's been a week since your {{plan}} plan moved to Free.

Whenever you're ready to scale outreach again, your account is waiting with fresh verified leads every day.

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-application-received',
    name: '📝 When Onboarding / Application is Submitted',
    subject: 'We received your Lead Hunter Club application 📋',
    category: 'automated',
    body: `Hi {{name}},

Thanks for applying to join Lead Hunter Club!

We review all applications manually to ensure our client leads maintain exceptional quality and stay free from spam.

We typically review new applicants within 24-48 hours. Keep an eye on your inbox!

Best,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-onboarding-reminder',
    name: '👋 When Admin Sends Onboarding Reminder (Application Incomplete)',
    subject: 'Action Required: Complete your Lead Hunter Club application',
    category: 'automated',
    body: `Hi {{name}},

We noticed you started setting up your account on The Lead Hunter Club, but haven't completed your onboarding details yet.

To get your application reviewed and unlock access to high-intent client opportunities, please take 2 minutes to fill in your profile and services:

👉 [Complete Your Application]({{appUrl}}/onboarding)

Once submitted, our team will review your application so you can start hunting.

Best regards,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-account-rejected',
    name: '❌ When Application is Rejected',
    subject: 'Update regarding your Lead Hunter Club application',
    category: 'automated',
    body: `Hi {{name}},

Thank you for your interest in joining Lead Hunter Club.

After carefully reviewing your application and profile, we are unable to approve your account at this time. We maintain strict membership criteria to align with our current lead acquisition pipeline.

We welcome you to re-apply in the future as our member intake expands.

Best regards,
The Lead Hunter Club Team`,
  },
  {
    id: 'tpl-auto-account-suspended',
    name: '🚫 When Account is Suspended',
    subject: 'Important notice regarding your Lead Hunter Club account',
    category: 'automated',
    body: `Hi {{name}},

Your Lead Hunter Club account has been temporarily suspended due to a violation of our community standards or terms of service.

If you believe this is an error, please reply to this email to contact member support.

Lead Hunter Club Support`,
  },
]

/**
 * GET: Lists all available broadcast templates.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request)

    const now = Date.now()
    if (cachedTemplates && now < cachedTemplatesExpiresAt) {
      return NextResponse.json(
        {
          success: true,
          templates: cachedTemplates,
        },
        {
          headers: {
            'Cache-Control': 'private, max-age=30, stale-while-revalidate=60',
            'X-Cache': 'HIT',
          },
        },
      )
    }

    const dbTemplates = await db.broadcastTemplate.findMany({
      orderBy: { createdAt: 'desc' },
    })

    const existingIds = new Set(dbTemplates.map((t) => t.id))
    const missingDefaults = DEFAULT_LIFECYCLE_TEMPLATES.filter((d) => !existingIds.has(d.id)).map((d) => ({
      ...d,
      createdById: 'system',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }))

    const templates = [...dbTemplates, ...missingDefaults]

    cachedTemplates = templates
    cachedTemplatesExpiresAt = now + TEMPLATES_CACHE_TTL_MS

    return NextResponse.json(
      {
        success: true,
        templates,
      },
      {
        headers: {
          'Cache-Control': 'private, max-age=30, stale-while-revalidate=60',
          'X-Cache': 'MISS',
        },
      },
    )
  } catch (error: unknown) {
    if (error instanceof AuthRequiredError || error instanceof ForbiddenError) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Admin access required' }, { status: 403 })
    }
    const msg = error instanceof Error ? error.message : 'Failed to fetch broadcast templates'
    return NextResponse.json({ code: 'ERROR', message: msg }, { status: 500 })
  }
}

/**
 * POST: Creates a new broadcast template.
 */
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request)
    const body = await request.json()
    const parsed = createTemplateSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid template data',
        },
        { status: 400 },
      )
    }

    const customId = parsed.data.id?.trim()
    const newTemplate = customId
      ? await db.broadcastTemplate.upsert({
          where: { id: customId },
          update: {
            name: parsed.data.name,
            subject: parsed.data.subject,
            body: parsed.data.body,
            category: parsed.data.category,
          },
          create: {
            id: customId,
            name: parsed.data.name,
            subject: parsed.data.subject,
            body: parsed.data.body,
            category: parsed.data.category,
            createdById: admin.id,
          },
        })
      : await db.broadcastTemplate.create({
          data: {
            name: parsed.data.name,
            subject: parsed.data.subject,
            body: parsed.data.body,
            category: parsed.data.category,
            createdById: admin.id,
          },
        })

    invalidateBroadcastTemplatesCache()

    return NextResponse.json({
      success: true,
      template: newTemplate,
      message: 'Template created successfully',
    })
  } catch (error: unknown) {
    if (error instanceof AuthRequiredError || error instanceof ForbiddenError) {
      return NextResponse.json({ code: 'UNAUTHORIZED', message: 'Admin access required' }, { status: 403 })
    }
    const msg = error instanceof Error ? error.message : 'Failed to save broadcast template'
    return NextResponse.json({ code: 'ERROR', message: msg }, { status: 500 })
  }
}
