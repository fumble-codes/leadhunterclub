'use client'

import { useState } from 'react'
import { Modal, Button } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { getFirebaseToken } from '@/lib/firebase'
import { LEAD_DISPUTE_REASONS, type DisputeReasonCode } from '@/lib/disputes'

export interface SubmittedDisputeInfo {
  ticketId: string
  status: string
  reasonLabel?: string | null
}

interface LeadDisputeModalProps {
  open: boolean
  leadId: string | null
  onClose: () => void
  onSubmitted?: (dispute: SubmittedDisputeInfo) => void
}

export default function LeadDisputeModal({
  open,
  leadId,
  onClose,
  onSubmitted,
}: LeadDisputeModalProps) {
  const [reason, setReason] = useState<DisputeReasonCode>('invalid_contact')
  const [note, setNote] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [submitting, setSubmitting] = useState(false)
  const { addToast } = useToast()

  const handleSubmit = async () => {
    if (!leadId || submitting) return
    setSubmitting(true)
    try {
      const token = await getFirebaseToken()
      const fd = new FormData()
      fd.append('leadId', leadId)
      fd.append('reason', reason)
      fd.append('note', note.trim())
      for (const file of files.slice(0, 2)) {
        fd.append('screenshots', file)
      }

      const res = await fetch('/api/leads/dispute', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      })
      const json = await res.json()
      if (res.ok && json.dispute) {
        onSubmitted?.(json.dispute)
        setNote('')
        setFiles([])
        onClose()
        addToast({
          type: 'success',
          message: 'Dispute submitted. Our team will review and refund eligible credits.',
        })
      } else {
        addToast({ type: 'error', message: json.message || 'Could not submit dispute' })
      }
    } catch {
      addToast({ type: 'error', message: 'Network error while submitting dispute' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title="Report Lead & Request Credit Refund"
      size="md"
      actions={
        <>
          <Button variant="ghost" color="mint" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="primary" color="mint" onClick={handleSubmit} loading={submitting}>
            Submit Dispute
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-xs">
        <p className="text-text-secondary">
          Refunds cover verified data or signal errors on our end (prospect non-replies are not eligible).
        </p>

        <div className="space-y-2">
          {LEAD_DISPUTE_REASONS.map((item) => {
            const selected = reason === item.code
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => setReason(item.code)}
                className={`w-full text-left rounded-xl border p-3 transition-all ${
                  selected
                    ? 'border-accent-mint/50 bg-accent-mint/10'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{item.label}</span>
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-accent-mint shrink-0">
                    {item.policyAction}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-text-secondary leading-snug">{item.description}</p>
              </button>
            )
          })}
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-text-secondary mb-1">
            What did you observe? (optional)
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="e.g. Email bounced with 550 user unknown, or duplicate of another lead..."
            className="w-full rounded-xl border border-white/10 bg-surface-elevated/60 px-3 py-2 text-xs text-white placeholder:text-text-muted focus:border-accent-mint/50 focus:outline-none resize-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-text-secondary mb-1">
            Screenshots (optional, up to 2 images)
          </label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={(e) => {
              const picked = Array.from(e.target.files || []).slice(0, 2)
              setFiles(picked)
            }}
            className="block w-full text-[11px] text-text-secondary file:mr-3 file:rounded-lg file:border file:border-white/10 file:bg-white/[0.06] file:px-2.5 file:py-1.5 file:text-[11px] file:font-semibold file:text-white hover:file:bg-white/10"
          />
        </div>
      </div>
    </Modal>
  )
}
