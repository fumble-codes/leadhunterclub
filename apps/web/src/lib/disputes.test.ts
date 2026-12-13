import { describe, it, expect } from 'vitest'
import {
  LEAD_DISPUTE_REASONS,
  encodeDisputeMessage,
  parseDisputeMessage,
  stripDisputeMeta,
  computeRefundAllocation,
} from '@/lib/disputes'

describe('lead dispute helpers', () => {
  it('defines the 4 required refund dispute categories', () => {
    expect(LEAD_DISPUTE_REASONS.map((r) => r.code)).toEqual([
      'duplicate_lead',
      'invalid_contact',
      'wrong_person_or_business',
      'source_mismatch',
    ])
  })

  it('encodes, parses, and strips dispute metadata cleanly', () => {
    const body = encodeDisputeMessage(
      {
        leadId: 'lead-123',
        leadTitle: 'Need Next.js Developer',
        reasonCode: 'invalid_contact',
        reasonLabel: 'Invalid or non-working contact detail',
        creditsSpent: 15,
        pools: { subscriptionUsed: 10, rolloverUsed: 0, bonusUsed: 5 },
        contactBundle: { hasEmail: true, hasPhone: true },
      },
      'Phone number is disconnected',
    )

    const parsed = parseDisputeMessage(body)
    expect(parsed).toMatchObject({
      leadId: 'lead-123',
      reasonCode: 'invalid_contact',
      creditsSpent: 15,
    })

    const visible = stripDisputeMeta(body)
    expect(visible).toContain('Invalid or non-working contact detail')
    expect(visible).toContain('Phone number is disconnected')
    expect(visible).not.toContain('[DISPUTE_META]')
  })

  it('allocates full and partial refunds accurately across credit pools', () => {
    expect(computeRefundAllocation({ subscriptionUsed: 10, bonusUsed: 5, rolloverUsed: 0 }, 15)).toEqual({
      bonusRefund: 5,
      subscriptionRefund: 10,
      rolloverRefund: 0,
    })

    expect(computeRefundAllocation({ subscriptionUsed: 10, bonusUsed: 5, rolloverUsed: 0 }, 5)).toEqual({
      bonusRefund: 5,
      subscriptionRefund: 0,
      rolloverRefund: 0,
    })

    expect(computeRefundAllocation({}, 10)).toEqual({
      bonusRefund: 0,
      subscriptionRefund: 10,
      rolloverRefund: 0,
    })
  })
})
