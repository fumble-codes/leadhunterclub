export type DisputeReasonCode =
  | 'duplicate_lead'
  | 'invalid_contact'
  | 'wrong_person_or_business'
  | 'source_mismatch'

export interface DisputeReasonConfig {
  code: DisputeReasonCode
  label: string
  policyAction: string
  description: string
  defaultRefundMode: 'full' | 'relevant' | 'investigate'
}

export const LEAD_DISPUTE_REASONS: readonly DisputeReasonConfig[] = [
  {
    code: 'duplicate_lead',
    label: 'Duplicate lead',
    policyAction: 'Refund credits',
    description: 'This exact opportunity was already posted on Lead Hunter and unlocked previously.',
    defaultRefundMode: 'full',
  },
  {
    code: 'invalid_contact',
    label: 'Invalid or non-working contact detail',
    policyAction: 'Refund relevant credits',
    description: 'Email bounced, phone number is disconnected/wrong, or provided contact cannot be reached.',
    defaultRefundMode: 'relevant',
  },
  {
    code: 'wrong_person_or_business',
    label: 'Wrong person or business',
    policyAction: 'Refund credits',
    description: 'The contact details belong to an unrelated person or company.',
    defaultRefundMode: 'full',
  },
  {
    code: 'source_mismatch',
    label: "Source doesn't substantiate the stated requirement",
    policyAction: 'Investigate and refund where incorrect',
    description: 'The original post or source does not match the buyer intent or scope described.',
    defaultRefundMode: 'investigate',
  },
] as const

export interface LeadDisputeMeta {
  leadId: string
  leadTitle: string
  reasonCode: DisputeReasonCode
  reasonLabel: string
  creditsSpent: number
  pools: {
    subscriptionUsed: number
    rolloverUsed: number
    bonusUsed: number
  }
  contactBundle?: {
    hasEmail?: boolean
    hasPhone?: boolean
    hasProfileLink?: boolean
  }
}

const META_OPEN = '[DISPUTE_META]'
const META_CLOSE = '[/DISPUTE_META]'

export function getDisputeReasonConfig(code: string): DisputeReasonConfig | undefined {
  return LEAD_DISPUTE_REASONS.find((r) => r.code === code)
}

export function encodeDisputeMessage(meta: LeadDisputeMeta, hunterNote: string): string {
  const reasonCfg = getDisputeReasonConfig(meta.reasonCode)
  const channels = [
    meta.contactBundle?.hasEmail ? 'Email' : null,
    meta.contactBundle?.hasPhone ? 'Phone' : null,
    meta.contactBundle?.hasProfileLink ? 'Profile' : null,
  ]
    .filter(Boolean)
    .join(', ')

  const headerLines = [
    `Lead Dispute Reason: ${meta.reasonLabel}`,
    `Policy Rule: ${reasonCfg?.policyAction || 'Investigate and refund'}`,
    `Lead: ${meta.leadTitle} (${meta.leadId})`,
    `Credits Spent: ${meta.creditsSpent}${channels ? ` (${channels})` : ''}`,
    hunterNote.trim() ? `\nHunter Details:\n${hunterNote.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  return `${headerLines}\n\n${META_OPEN}${JSON.stringify(meta)}${META_CLOSE}`
}

export function parseDisputeMessage(body: string): LeadDisputeMeta | null {
  if (!body) return null
  const start = body.indexOf(META_OPEN)
  const end = body.indexOf(META_CLOSE)
  if (start === -1 || end === -1 || end <= start) return null
  try {
    const raw = body.slice(start + META_OPEN.length, end)
    const parsed = JSON.parse(raw) as LeadDisputeMeta
    if (parsed && typeof parsed.leadId === 'string' && typeof parsed.reasonCode === 'string') {
      return parsed
    }
  } catch {
    return null
  }
  return null
}

export function stripDisputeMeta(body: string): string {
  if (!body) return ''
  return body.replace(/\[DISPUTE_META\][\s\S]*?\[\/DISPUTE_META\]/g, '').trim()
}

export interface PoolAllocation {
  subscriptionRefund: number
  rolloverRefund: number
  bonusRefund: number
}

/**
 * Distributes a refund amount across credit pools matching how the lead was originally paid for
 * (bonus -> subscription -> rollover fallback, capped cleanly at refundAmount).
 */
export function computeRefundAllocation(
  spent: { subscriptionUsed?: number; rolloverUsed?: number; bonusUsed?: number },
  refundAmount: number,
): PoolAllocation {
  let remaining = Math.max(0, Math.floor(refundAmount))
  if (remaining === 0) {
    return { subscriptionRefund: 0, rolloverRefund: 0, bonusRefund: 0 }
  }

  const origBonus = Math.max(0, Math.floor(spent.bonusUsed ?? 0))
  const origSub = Math.max(0, Math.floor(spent.subscriptionUsed ?? 0))
  const origRoll = Math.max(0, Math.floor(spent.rolloverUsed ?? 0))

  const bonusRefund = Math.min(origBonus, remaining)
  remaining -= bonusRefund

  const subscriptionRefund = Math.min(origSub, remaining)
  remaining -= subscriptionRefund

  const rolloverRefund = Math.min(origRoll, remaining)
  remaining -= rolloverRefund

  // If refund exceeds recorded pool breakdown (e.g. legacy reveal without breakdown), credit subscription pool
  return {
    subscriptionRefund: subscriptionRefund + remaining,
    rolloverRefund,
    bonusRefund,
  }
}
