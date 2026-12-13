'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  ArrowLeftIcon,
  PaperAirplaneIcon,
  LockClosedIcon,
  ArrowTopRightOnSquareIcon,
  XMarkIcon,
} from '@heroicons/react/24/solid'
import { BanknotesIcon } from '@heroicons/react/24/outline'
import { Badge, Button, Select, CustomLoader } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { getFirebaseToken } from '@/lib/firebase'
import { parseDisputeMessage, stripDisputeMeta } from '@/lib/disputes'

interface Message {
  id: string
  authorId: string
  authorRole: string
  body: string
  imageUrl?: string | null
  isInternal: boolean
  createdAt: string
}

interface AdminTicketDetail {
  id: string
  subject: string
  category: string
  priority: string
  status: string
  assigneeId: string | null
  createdAt: string
  resolvedAt: string | null
  messages: Message[]
  userId: string
  user: { name: string; email: string }
}

const statusColor: Record<string, 'mint' | 'purple'> = {
  OPEN: 'mint',
  IN_PROGRESS: 'purple',
  RESOLVED: 'purple',
  CLOSED: 'purple',
}

export default function AdminSupportThreadPage() {
  const params = useParams<{ id: string }>()
  const ticketId = params.id
  const router = useRouter()
  const { addToast } = useToast()
  const [ticket, setTicket] = useState<AdminTicketDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [reply, setReply] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [sending, setSending] = useState(false)
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const [partialCredits, setPartialCredits] = useState('')
  const [refundNote, setRefundNote] = useState('')
  const [refundLoading, setRefundLoading] = useState<string | null>(null)

  const disputeMeta = ticket
    ? ticket.messages.map((m) => parseDisputeMessage(m.body)).find(Boolean) || null
    : null

  const handleDisputeDecision = async (decision: 'APPROVE_FULL' | 'APPROVE_PARTIAL' | 'REJECT') => {
    if (!ticket || !disputeMeta) return
    if (decision === 'APPROVE_PARTIAL') {
      const amt = parseInt(partialCredits, 10)
      if (!Number.isFinite(amt) || amt <= 0) {
        addToast({ type: 'error', message: 'Enter valid partial credits to refund' })
        return
      }
    }
    setRefundLoading(decision)
    try {
      const token = await getFirebaseToken()
      const res = await fetch(`/api/admin/support/tickets/${ticketId}/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          decision,
          refundAmount: decision === 'APPROVE_PARTIAL' ? parseInt(partialCredits, 10) : undefined,
          adminNote: refundNote.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (res.ok) {
        addToast({
          type: 'success',
          message:
            decision === 'REJECT'
              ? 'Dispute rejected and hunter notified'
              : `✓ Refunded ${json.refundAmount} credits and resolved ticket`,
        })
        setRefundNote('')
        setPartialCredits('')
        load()
      } else {
        addToast({ type: 'error', message: json.message || 'Refund action failed' })
      }
    } catch {
      addToast({ type: 'error', message: 'Network error' })
    } finally {
      setRefundLoading(null)
    }
  }

  /** Screenshots are stored as a JSON array of data URLs on the first message. */
  const messageScreenshots = (msg: Message): string[] => {
    if (!msg.imageUrl) return []
    try {
      const parsed = JSON.parse(msg.imageUrl)
      if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string')
    } catch {
      // Legacy single data URL
    }
    return [msg.imageUrl]
  }

  const load = async () => {
    try {
      const token = await getFirebaseToken()
      const res = await fetch(`/api/support/tickets/${ticketId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      const json = await res.json()
      if (json.data) setTicket(json.data)
      else addToast({ type: 'error', message: json.message || 'Ticket not found' })
    } catch {
      addToast({ type: 'error', message: 'Failed to load ticket' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId])

  const handleUpdate = async (patch: Record<string, unknown>) => {
    try {
      const token = await getFirebaseToken()
      const res = await fetch(`/api/support/tickets/${ticketId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(patch),
      })
      const json = await res.json()
      if (res.ok) {
        addToast({ type: 'success', message: '✓ Ticket updated' })
        load()
      } else {
        addToast({ type: 'error', message: json.message || 'Failed to update ticket' })
      }
    } catch {
      addToast({ type: 'error', message: 'Network error' })
    }
  }

  const handleSend = async () => {
    if (!reply.trim()) return
    setSending(true)
    try {
      const token = await getFirebaseToken()
      const res = await fetch(`/api/support/tickets/${ticketId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ body: reply, isInternal }),
      })
      const json = await res.json()
      if (res.ok) {
        setReply('')
        setIsInternal(false)
        addToast({
          type: 'success',
          message: isInternal ? '✓ Internal note added' : '✓ Reply sent to user',
        })
        load()
      } else {
        addToast({ type: 'error', message: json.message || 'Failed to send' })
      }
    } catch {
      addToast({ type: 'error', message: 'Network error' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-[900px] space-y-6">
      <button
        onClick={() => router.push('/admin/support')}
        className="flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary transition-colors"
      >
        <ArrowLeftIcon className="w-4 h-4" />
        Back to Queue
      </button>

      {loading && <CustomLoader page="admin" />}

      {!loading && ticket && (
        <>
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-text-primary tracking-tight break-words">{ticket.subject}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-xxs text-text-secondary capitalize">{ticket.category}</span>
                <Badge size="sm" color={statusColor[ticket.status] || 'purple'}>
                  {ticket.status.replace('_', ' ')}
                </Badge>
                <span className="text-xxs text-text-secondary">·</span>
                <Link
                  href={ticket.userId ? `/admin/users/${ticket.userId}` : `/admin/users?search=${encodeURIComponent(ticket.user.email)}`}
                  className="min-w-0 break-all text-xxs text-accent-mint hover:underline font-medium inline-flex items-center gap-1 transition-colors"
                  title={`View ${ticket.user.name}'s profile in Admin`}
                >
                  {ticket.user.name} ({ticket.user.email})
                  <ArrowTopRightOnSquareIcon className="w-3 h-3 shrink-0" />
                </Link>
              </div>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="w-full sm:w-40">
                <Select
                  value={ticket.status}
                  onChange={(v) => handleUpdate({ status: v })}
                  size="sm"
                  options={[
                    { label: 'Open', value: 'OPEN' },
                    { label: 'In Progress', value: 'IN_PROGRESS' },
                    { label: 'Resolved', value: 'RESOLVED' },
                    { label: 'Closed', value: 'CLOSED' },
                  ]}
                />
              </div>
              <div className="w-full sm:w-40">
                <Select
                  value={ticket.priority}
                  onChange={(v) => handleUpdate({ priority: v })}
                  size="sm"
                  options={[
                    { label: 'Low', value: 'low' },
                    { label: 'Normal', value: 'normal' },
                    { label: 'High', value: 'high' },
                    { label: 'Urgent', value: 'urgent' },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Messages */}
          {disputeMeta && (
            <div className="rounded-2xl border border-accent-purple/30 bg-accent-purple/[0.06] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-purple/15 text-accent-purple">
                    <BanknotesIcon className="h-5 w-5" strokeWidth={1.6} />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-accent-purple">
                      Lead Credit Refund Dispute
                    </p>
                    <p className="text-sm font-semibold text-white">
                      {disputeMeta.reasonLabel} · {disputeMeta.creditsSpent} credits paid
                    </p>
                  </div>
                </div>
                <Link
                  href={`/admin/leads?search=${encodeURIComponent(disputeMeta.leadId)}`}
                  className="text-xs font-semibold text-accent-mint hover:underline inline-flex items-center gap-1"
                >
                  Inspect Lead
                  <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                </Link>
              </div>

              {ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' && (
                <div className="space-y-2.5 pt-1 border-t border-white/10">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={refundNote}
                      onChange={(e) => setRefundNote(e.target.value)}
                      placeholder="Optional note to hunter (reason / resolution)..."
                      className="rounded-xl border border-white/10 bg-surface-secondary/70 px-3 py-2 text-xs text-white placeholder:text-text-muted focus:outline-none focus:border-accent-mint/40"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={disputeMeta.creditsSpent || undefined}
                        value={partialCredits}
                        onChange={(e) => setPartialCredits(e.target.value)}
                        placeholder={`Relevant credits (max ${disputeMeta.creditsSpent || '—'})`}
                        className="w-full rounded-xl border border-white/10 bg-surface-secondary/70 px-3 py-2 text-xs text-white placeholder:text-text-muted focus:outline-none focus:border-accent-mint/40"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      color="mint"
                      size="sm"
                      onClick={() => handleDisputeDecision('APPROVE_FULL')}
                      loading={refundLoading === 'APPROVE_FULL'}
                      disabled={!!refundLoading}
                    >
                      Approve Full Refund ({disputeMeta.creditsSpent} cr)
                    </Button>
                    <Button
                      variant="outline"
                      color="purple"
                      size="sm"
                      onClick={() => handleDisputeDecision('APPROVE_PARTIAL')}
                      loading={refundLoading === 'APPROVE_PARTIAL'}
                      disabled={!!refundLoading || !partialCredits}
                    >
                      Refund Partial Credits
                    </Button>
                    <Button
                      variant="ghost"
                      color="purple"
                      size="sm"
                      onClick={() => handleDisputeDecision('REJECT')}
                      loading={refundLoading === 'REJECT'}
                      disabled={!!refundLoading}
                    >
                      Reject Dispute
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3">
            {ticket.messages.map((msg, i) => {
              const isUser = msg.authorRole === 'user'
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.04 }}
                  className={`min-w-0 max-w-[85%] rounded-2xl p-4 ${
                    msg.isInternal
                      ? 'self-center w-full max-w-none bg-accent-purple/[0.06] border border-dashed border-accent-purple/30'
                      : isUser
                        ? 'self-start bg-white/[0.04] border border-white/10'
                        : 'self-end bg-accent-mint/10 border border-accent-mint/20'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-2 mb-1.5">
                    <span className="text-10 font-bold text-text-primary uppercase tracking-wide flex items-center gap-1.5">
                      {msg.isInternal && <LockClosedIcon className="w-3 h-3 text-accent-purple" />}
                      {msg.isInternal ? 'Internal Note' : isUser ? ticket.user.name : 'Support Team'}
                    </span>
                    <span className="shrink-0 text-10 text-text-secondary">
                      {new Date(msg.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-text-primary/90 leading-relaxed whitespace-pre-wrap break-words">
                    {stripDisputeMeta(msg.body)}
                  </p>
                  {messageScreenshots(msg).length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {messageScreenshots(msg).map((src, index) => (
                        <button
                          key={`${msg.id}-${index}`}
                          type="button"
                          onClick={() => setLightboxSrc(src)}
                          className="rounded-lg overflow-hidden border border-white/10 hover:border-accent-mint/50 transition-colors"
                          title="Open screenshot full size"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt={`Bug screenshot ${index + 1}`} className="h-24 w-36 object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              )
            })}
          </div>

          {/* Reply composer */}
          <div className="bg-surface border border-border-subtle rounded-2xl p-4">
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <button
                onClick={() => setIsInternal(!isInternal)}
                className={`flex items-center gap-2 text-10 font-bold uppercase tracking-wide px-3 py-1.5 rounded-lg transition-all ${
                  isInternal
                    ? 'bg-accent-purple/15 text-accent-purple border border-accent-purple/30'
                    : 'bg-white/5 text-text-secondary border border-white/10 hover:bg-white/10'
                }`}
              >
                <LockClosedIcon className="w-3 h-3" />
                Internal Note
              </button>
              <span className="text-xxs text-text-secondary">
                {isInternal
                  ? 'Visible only to admins — not emailed to the user.'
                  : 'Reply will be emailed to the user.'}
              </span>
            </div>
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              rows={3}
              placeholder={isInternal ? 'Internal note...' : 'Reply to user...'}
              className="w-full bg-surface-secondary/50 border border-white/10 rounded-xl py-2.5 px-4 text-xs focus:outline-none focus:border-border-subtle transition-all resize-none mb-3"
            />
            <div className="flex justify-end">
              <Button
                variant="primary"
                color={isInternal ? 'purple' : 'mint'}
                size="sm"
                onClick={handleSend}
                loading={sending}
                disabled={!reply.trim()}
              >
                <PaperAirplaneIcon className="w-3 h-3" />
                {isInternal ? 'Add Note' : 'Send Reply'}
              </Button>
            </div>
          </div>

          {lightboxSrc && (
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-3 sm:p-6 cursor-zoom-out"
              onClick={() => setLightboxSrc(null)}
              role="dialog"
              aria-label="Bug screenshot viewer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lightboxSrc} alt="Bug screenshot full size" className="max-h-full max-w-full object-contain rounded-lg" />
              <button
                type="button"
                className="absolute top-3 right-3 p-3 rounded-full bg-white/10 text-white hover:bg-white/20 sm:top-5 sm:right-5 sm:p-2"
                aria-label="Close screenshot viewer"
                onClick={() => setLightboxSrc(null)}
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}