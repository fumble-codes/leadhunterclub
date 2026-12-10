'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  XMarkIcon,
  EnvelopeIcon,
  PhoneIcon,
  LinkIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  ClipboardDocumentIcon,
  BanknotesIcon,
} from '@heroicons/react/24/solid'
import { getFirebaseToken } from '@/lib/firebase'
import { useToast } from '@/components/ui/Toast'
import type { ExternalPost } from '@/lib/external-api/client'

interface ManualContactModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  lead: ExternalPost | null
}

export default function ManualContactModal({
  isOpen,
  onClose,
  onSuccess,
  lead,
}: ManualContactModalProps) {
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [profileUrl, setProfileUrl] = useState('')
  const [note, setNote] = useState('Found manually on ContactOut')
  const [creditCost, setCreditCost] = useState<string>('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { addToast } = useToast()

  useEffect(() => {
    if (!isOpen || !lead) return
    setEmail(lead.email || lead.contact_info?.emails?.[0]?.email || '')
    setPhone(lead.contact_info?.phone_numbers?.[0]?.number || '')
    setProfileUrl(lead.contact_info?.profile_url || lead.author?.url || '')
    setNote('Found manually on ContactOut')
    setCreditCost(
      lead.credit_cost !== null && lead.credit_cost !== undefined
        ? String(lead.credit_cost)
        : '',
    )
    setError(null)
  }, [isOpen, lead])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!lead) return

    const trimmedEmail = email.trim()
    const trimmedPhone = phone.trim()
    const trimmedProfileUrl = profileUrl.trim()
    const hadExistingContact = Boolean(
      lead.email ||
        lead.contact_info?.emails?.length ||
        lead.contact_info?.phone_numbers?.length,
    )
    if (!trimmedEmail && !trimmedPhone && !trimmedProfileUrl && !hadExistingContact) {
      setError('Enter at least an email, phone number, or profile link.')
      return
    }

    const parsedCost =
      creditCost.trim() === '' ? null : parseInt(creditCost.trim(), 10)

    try {
      setIsSaving(true)
      setError(null)
      const token = await getFirebaseToken()
      if (!token) throw new Error('Not authenticated')

      const leadId = lead.id || (lead as any)._id
      const res = await fetch(`/api/admin/leads/${leadId}/contact`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: trimmedEmail,
          phone: trimmedPhone,
          profile_url: trimmedProfileUrl || undefined,
          note: note.trim() || undefined,
          credit_cost: parsedCost !== null && isNaN(parsedCost) ? null : parsedCost,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || 'Failed to save contact.')

      addToast({
        type: 'success',
        message: data?.message || 'Contact saved successfully.',
      })
      onSuccess()
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to save contact.')
    } finally {
      setIsSaving(false)
    }
  }

  if (!isOpen || !lead) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="relative w-full max-w-md bg-surface border border-white/10 rounded-2xl overflow-hidden shadow-2xl p-6"
        >
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <ClipboardDocumentIcon className="w-[16px] h-[16px] text-accent-mint" strokeWidth={1.6} />
                <span className="text-[10px] font-black uppercase tracking-widest text-accent-mint">
                  Manual Contact
                </span>
              </div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                {lead.author?.name || 'Lead Contact'}
              </h2>
              <p className="text-xs text-text-secondary mt-1">
                Paste email/phone from ContactOut to save API tokens.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-text-secondary hover:text-white hover:bg-white/10 transition-all"
              aria-label="Close"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-secondary flex items-center gap-1.5">
                  <EnvelopeIcon className="w-3.5 h-3.5 text-accent-mint" />
                  <span>Email</span>
                </label>
                {email.trim() !== '' && (
                  <button
                    type="button"
                    onClick={() => setEmail('')}
                    className="text-[10px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove Email
                  </button>
                )}
              </div>
              <input
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-surface-elevated border border-white/10 text-white rounded-xl outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all px-3.5 py-2.5 text-sm placeholder:text-zinc-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-text-secondary flex items-center gap-1.5">
                  <PhoneIcon className="w-3.5 h-3.5 text-accent-mint" />
                  <span>Phone</span>
                </label>
                {phone.trim() !== '' && (
                  <button
                    type="button"
                    onClick={() => setPhone('')}
                    className="text-[10px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove Phone
                  </button>
                )}
              </div>
              <input
                type="tel"
                placeholder="+1 555 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-surface-elevated border border-white/10 text-white rounded-xl outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all px-3.5 py-2.5 text-sm placeholder:text-zinc-600"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-text-secondary mb-1.5 flex items-center gap-1.5">
                <LinkIcon className="w-3.5 h-3.5 text-accent-mint" />
                <span>Profile Link (optional)</span>
              </label>
              <input
                type="url"
                placeholder="e.g. https://linkedin.com/in/username or https://x.com/handle"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                className="w-full bg-surface-elevated border border-white/10 text-white rounded-xl outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all px-3.5 py-2.5 text-sm placeholder:text-zinc-600"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-text-secondary mb-1.5 flex items-center gap-1.5">
                <DocumentTextIcon className="w-3.5 h-3.5 text-text-secondary" />
                <span>Note (optional)</span>
              </label>
              <input
                type="text"
                placeholder="Source or context"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full bg-surface-elevated border border-white/10 text-white rounded-xl outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all px-3.5 py-2.5 text-sm placeholder:text-zinc-600"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-text-secondary mb-1.5 flex items-center gap-1.5">
                <BanknotesIcon className="w-3.5 h-3.5 text-accent-purple" />
                <span>Custom Credit Cost (Credits - optional)</span>
              </label>
              <input
                type="number"
                min="0"
                placeholder="Leave blank for bundle default"
                value={creditCost}
                onChange={(e) => setCreditCost(e.target.value)}
                className="w-full bg-surface-elevated border border-white/10 text-white rounded-xl outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all px-3.5 py-2.5 text-sm placeholder:text-zinc-600"
              />
            </div>

            <div className="flex items-center gap-3 pt-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 text-text-secondary hover:text-white hover:bg-white/5 transition-all text-xs font-bold uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 px-4 py-2.5 rounded-xl bg-accent-mint text-black font-bold text-xs uppercase tracking-wider hover:bg-accent-mint/90 transition-all disabled:opacity-50 flex items-center justify-center shadow-lg shadow-accent-mint/10"
              >
                {isSaving ? (
                  <>
                    <ArrowPathIcon className="w-[14px] h-[14px] animate-spin mr-2" strokeWidth={1.6} />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Contact</span>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
