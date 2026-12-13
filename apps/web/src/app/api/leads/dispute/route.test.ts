import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const mockDb = vi.hoisted(() => ({
  userLeadState: { findUnique: vi.fn() },
  auditLog: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn() },
  supportTicket: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  supportTicketMessage: { create: vi.fn() },
  user: { findUnique: vi.fn() },
  creditAccount: { findUnique: vi.fn(), update: vi.fn() },
  $transaction: vi.fn(),
}))

vi.mock('@/lib/db', () => ({ db: mockDb }))
vi.mock('@/lib/oracle-db', () => ({
  oracleDb: { leadPost: { findUnique: vi.fn().mockResolvedValue({ title: 'Test Lead' }) } },
}))
vi.mock('@/lib/auth', () => ({
  requireFullyAuthorized: vi.fn().mockResolvedValue({ uid: 'user-1', name: 'Hunter', email: 'h@test.com' }),
  requireAdmin: vi.fn().mockResolvedValue({ uid: 'admin-1' }),
  handleAuthApiError: vi.fn(() => null),
}))
vi.mock('@/lib/services/email', () => ({
  emailService: { notifyAdmin: vi.fn().mockResolvedValue({ success: true }) },
}))

import { POST as submitDispute } from './route'
import { POST as resolveRefund } from '../../admin/support/tickets/[id]/refund/route'

describe('Lead dispute & admin refund smoke test', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.$transaction.mockImplementation((fn: (tx: typeof mockDb) => unknown) => fn(mockDb))
  })

  it('rejects dispute on an unrevealed lead (403)', async () => {
    mockDb.userLeadState.findUnique.mockResolvedValue({ isRevealed: false })
    const req = new NextRequest('http://localhost/api/leads/dispute', {
      method: 'POST',
      body: JSON.stringify({ leadId: 'lead-1', reason: 'invalid_contact', note: 'Bounced' }),
    })
    const res = await submitDispute(req)
    expect(res.status).toBe(403)
  })

  it('blocks duplicate dispute for same lead (409)', async () => {
    mockDb.userLeadState.findUnique.mockResolvedValue({ isRevealed: true })
    mockDb.auditLog.findFirst.mockResolvedValue({ id: 'aud-1', details: { ticketId: 't-1' } })
    const req = new NextRequest('http://localhost/api/leads/dispute', {
      method: 'POST',
      body: JSON.stringify({ leadId: 'lead-1', reason: 'duplicate_lead' }),
    })
    const res = await submitDispute(req)
    expect(res.status).toBe(409)
  })

  it('creates a dispute ticket and processes admin partial refund', async () => {
    mockDb.userLeadState.findUnique.mockResolvedValue({ isRevealed: true })
    mockDb.auditLog.findFirst.mockResolvedValue(null)
    mockDb.auditLog.findMany.mockResolvedValue([
      {
        details: {
          reason: 'lead_reveal',
          leadId: 'lead-1',
          amount: 15,
          subscriptionUsed: 10,
          bonusUsed: 5,
          rolloverUsed: 0,
          contactBundle: { hasEmail: true, hasPhone: true },
        },
      },
    ])
    mockDb.supportTicket.create.mockResolvedValue({ id: 'ticket-99', status: 'OPEN', createdAt: new Date() })
    mockDb.user.findUnique.mockResolvedValue({ name: 'Hunter', email: 'h@test.com' })

    const createReq = new NextRequest('http://localhost/api/leads/dispute', {
      method: 'POST',
      body: JSON.stringify({ leadId: 'lead-1', reason: 'invalid_contact', note: 'Phone dead' }),
    })
    const createRes = await submitDispute(createReq)
    expect(createRes.status).toBe(201)
    const createdBody = await createRes.json()
    expect(createdBody.dispute.ticketId).toBe('ticket-99')

    const createdMsgBody = mockDb.supportTicketMessage.create.mock.calls[0][0].data.body
    mockDb.supportTicket.findUnique.mockResolvedValue({
      id: 'ticket-99',
      userId: 'user-1',
      messages: [{ body: createdMsgBody }],
    })
    mockDb.auditLog.findMany.mockResolvedValue([])
    mockDb.creditAccount.findUnique.mockResolvedValue({ rolloverExpiresAt: null })
    mockDb.creditAccount.update.mockResolvedValue({ subscriptionBalance: 10, bonusBalance: 5, rolloverBalance: 0 })
    mockDb.supportTicket.update.mockResolvedValue({ status: 'RESOLVED' })

    const refundReq = new NextRequest('http://localhost/api/admin/support/tickets/ticket-99/refund', {
      method: 'POST',
      body: JSON.stringify({ decision: 'APPROVE_PARTIAL', refundAmount: 5, adminNote: 'Phone invalid, email OK' }),
    })
    const refundRes = await resolveRefund(refundReq, { params: Promise.resolve({ id: 'ticket-99' }) })
    expect(refundRes.status).toBe(200)
    const refundBody = await refundRes.json()
    expect(refundBody.refundAmount).toBe(5)
    expect(refundBody.ticketStatus).toBe('RESOLVED')
  })
})
