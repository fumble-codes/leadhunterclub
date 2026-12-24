'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  EnvelopeIcon,
  CheckBadgeIcon,
  PauseCircleIcon,
  PlayCircleIcon,
  PaperAirplaneIcon,
  ClockIcon,
  NoSymbolIcon,
  Cog6ToothIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline'

interface OutreachConfig {
  id: string
  enabled: boolean
  paused: boolean
  mode: 'approval' | 'auto'
  nicheLabel: string | null
  includeKeywords: string[]
  excludeKeywords: string[]
  dailyEmailCap: number
  dailyWhatsappCap: number
  spacingMinutes: number
  quietStartHourIst: number
  quietEndHourIst: number
  styleProfile: string | null
  senderName: string | null
  senderSignature: string | null
}

interface OutreachMessage {
  id: string
  direction: string
  channel: string
  step: number
  subject: string | null
  body: string
  status: string
  sentAt: string | null
  createdAt: string
}

interface OutreachLead {
  id: string
  recipientEmail: string | null
  recipientPhone: string | null
  recipientName: string | null
  headline: string | null
  projectSummary: string | null
  wantsSummary: string | null
  currentStep: number
  status: string
  subject: string | null
  replySnippet: string | null
  nextSendAt: string | null
  lastSentAt: string | null
  repliedAt: string | null
  messages: OutreachMessage[]
}

export default function AutopilotPage() {
  const [config, setConfig] = useState<OutreachConfig | null>(null)
  const [gmail, setGmail] = useState<{ email: string; status: string; lastError: string | null } | null>(null)
  const [telegramConnected, setTelegramConnected] = useState(false)
  const [leads, setLeads] = useState<OutreachLead[]>([])
  const [stats, setStats] = useState<Record<string, number>>({})
  const [statusFilter, setStatusFilter] = useState<string>('pending_approval')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [forbidden, setForbidden] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null)
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null)
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({})

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [cfgRes, leadsRes] = await Promise.all([
        fetch('/api/autopilot/config'),
        fetch(`/api/autopilot/leads?status=${encodeURIComponent(statusFilter)}`),
      ])
      if (cfgRes.status === 401 || cfgRes.status === 403) {
        setForbidden(true)
        return
      }
      if (cfgRes.ok) {
        const cfgJson = await cfgRes.json()
        const c = cfgJson.data?.config
        setConfig(c)
        setGmail(cfgJson.data?.gmail || null)
        setTelegramConnected(Boolean(cfgJson.data?.telegramConnected))
      }
      if (leadsRes.ok) {
        const leadsJson = await leadsRes.json()
        setLeads(leadsJson.data?.leads || [])
        setStats(leadsJson.data?.stats || {})
      }
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    setExpandedLeadId(null)
    loadAll()
  }, [loadAll])

  async function saveConfig(patch?: Partial<OutreachConfig>) {
    if (!config) return
    setSaving(true)
    setNotice(null)
    try {
      const payload = {
        ...config,
        ...patch,
      }
      const res = await fetch('/api/autopilot/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (res.ok && json.data) {
        setConfig(json.data)
        setNotice('Settings saved.')
      } else {
        setNotice(json.message || 'Failed to save settings.')
      }
    } finally {
      setSaving(false)
    }
  }

  async function connectGmail() {
    setNotice(null)
    const res = await fetch('/api/autopilot/gmail')
    const json = await res.json()
    if (res.ok && json.data?.url) {
      window.location.href = json.data.url
    } else {
      setNotice(json.error || 'Could not start Gmail connection.')
    }
  }

  async function disconnectGmail() {
    await fetch('/api/autopilot/gmail', { method: 'DELETE' })
    setGmail(null)
    setNotice('Gmail disconnected.')
  }

  async function approveDraft(message: OutreachMessage) {
    const editedBody = draftEdits[message.id]
    const res = await fetch(`/api/autopilot/messages/${message.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ editedBody }),
    })
    if (res.ok) {
      setNotice('Draft approved and queued.')
      loadAll()
    }
  }

  async function regenerateDraft(message: OutreachMessage) {
    setRegeneratingId(message.id)
    setNotice(null)
    try {
      const res = await fetch(`/api/autopilot/messages/${message.id}/regenerate`, {
        method: 'POST',
      })
      const json = await res.json()
      if (res.ok && json.data) {
        setDraftEdits((prev) => ({ ...prev, [message.id]: json.data.body }))
        setNotice('Draft regenerated via Playbook AI.')
        loadAll()
      } else {
        setNotice(json.error || 'Could not regenerate draft.')
      }
    } finally {
      setRegeneratingId(null)
    }
  }

  async function skipLead(leadId: string) {
    const res = await fetch(`/api/autopilot/leads/${leadId}/skip`, { method: 'POST' })
    if (res.ok) {
      setNotice('Lead skipped.')
      loadAll()
    }
  }

  const tabs = [
    { key: 'pending_approval', label: `Needs Approval (${stats.pending_approval || 0})` },
    { key: 'queued', label: `Queued (${stats.queued || 0})` },
    { key: 'active', label: `Active (${stats.active || 0})` },
    { key: 'replied', label: `Replied (${stats.replied || 0})` },
    { key: 'all', label: 'All' },
  ]

  if (forbidden) {
    return (
      <div className="min-h-screen bg-[#0b0d0f] text-text-primary flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-xl border border-white/10 bg-white/[0.02] p-8 text-center">
          <h1 className="text-lg font-semibold mb-2">Access Restricted</h1>
          <p className="text-xs text-text-secondary mb-5">
            This feature is currently in private beta and not enabled for your account.
          </p>
          <Link
            href="/leads"
            className="inline-flex px-4 py-2 text-xs font-semibold rounded-lg bg-accent-mint text-black hover:opacity-90"
          >
            Back to Leads
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 min-w-0 h-screen overflow-y-auto px-5 py-7 pb-24 sm:px-8">
      <div className="w-full max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Outreach Autopilot</h1>
          <p className="text-sm text-text-secondary mt-1">
            Matches fresh leads to your niche, drafts 7-step follow-ups in your tone, and stops automatically on reply.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/10 hover:bg-white/5"
          >
            <ArrowPathIcon className="w-4 h-4" strokeWidth={1.6} />
            Refresh
          </button>
          {config && (
            <button
              onClick={() => saveConfig({ paused: !config.paused })}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/10 hover:bg-white/5"
            >
              {config.paused ? (
                <>
                  <PlayCircleIcon className="w-4 h-4 text-accent-mint" strokeWidth={1.6} />
                  Resume
                </>
              ) : (
                <>
                  <PauseCircleIcon className="w-4 h-4 text-accent-purple" strokeWidth={1.6} />
                  Pause
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="mb-4 px-4 py-2.5 text-xs rounded-lg border border-accent-mint/30 bg-accent-mint/10 text-accent-mint">
          {notice}
        </div>
      )}

      {/* Connections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0">
              <EnvelopeIcon className="w-5 h-5 text-accent-mint" strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold">Gmail Connection</div>
              <div className="text-xs text-text-secondary truncate">
                {gmail ? `${gmail.email} (${gmail.status})` : 'Not connected yet'}
              </div>
            </div>
          </div>
          {gmail ? (
            <button
              onClick={disconnectGmail}
              className="px-3 py-1.5 text-xs rounded-lg border border-white/10 hover:bg-white/5 shrink-0"
            >
              Disconnect
            </button>
          ) : (
            <button
              onClick={connectGmail}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-accent-mint text-black hover:opacity-90 shrink-0"
            >
              Connect Gmail
            </button>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0">
              <CheckBadgeIcon className="w-5 h-5 text-accent-purple" strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold">Telegram Approvals & Alerts</div>
              <div className="text-xs text-text-secondary">
                {telegramConnected ? 'Connected — approval cards & reply alerts active' : 'Connect in Settings to receive instant alerts'}
              </div>
            </div>
          </div>
          <Link
            href="/settings"
            className="px-3 py-1.5 text-xs rounded-lg border border-white/10 hover:bg-white/5 shrink-0"
          >
            {telegramConnected ? 'Manage' : 'Connect'}
          </Link>
        </div>
      </div>

      {/* Settings */}
      {config && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Cog6ToothIcon className="w-4 h-4 text-text-secondary" strokeWidth={1.6} />
              Autopilot Rules
            </div>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                className="accent-[#43ed9e]"
              />
              Enabled
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-text-secondary mb-1">Mode</label>
              <select
                value={config.mode}
                onChange={(e) => setConfig({ ...config, mode: e.target.value as 'approval' | 'auto' })}
                className="w-full rounded-lg border border-white/10 bg-[#111417] px-3 py-2 text-text-primary"
              >
                <option value="approval">Approval Mode (recommended)</option>
                <option value="auto">Auto Mode</option>
              </select>
            </div>
            <div>
              <label className="block text-text-secondary mb-1">Daily Email Cap</label>
              <input
                type="number"
                min={1}
                max={100}
                value={config.dailyEmailCap}
                onChange={(e) => setConfig({ ...config, dailyEmailCap: Number(e.target.value) })}
                className="w-full rounded-lg border border-white/10 bg-[#111417] px-3 py-2 text-text-primary"
              />
            </div>
            <div>
              <label className="block text-text-secondary mb-1">Spacing (minutes)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={config.spacingMinutes}
                onChange={(e) => setConfig({ ...config, spacingMinutes: Number(e.target.value) })}
                className="w-full rounded-lg border border-white/10 bg-[#111417] px-3 py-2 text-text-primary"
              />
            </div>
            <div>
              <label className="block text-text-secondary mb-1">Sender Name</label>
              <input
                type="text"
                value={config.senderName || ''}
                onChange={(e) => setConfig({ ...config, senderName: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#111417] px-3 py-2 text-text-primary"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-text-secondary mb-1">Email Signature</label>
              <input
                type="text"
                placeholder="Best, Your Name"
                value={config.senderSignature || ''}
                onChange={(e) => setConfig({ ...config, senderSignature: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#111417] px-3 py-2 text-text-primary"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="text-xs text-text-secondary flex items-center gap-1.5">
              <ClockIcon className="w-4 h-4" strokeWidth={1.6} />
              Quiet hours: {config.quietStartHourIst}:00 – {config.quietEndHourIst}:00 IST
            </div>
            <button
              disabled={saving}
              onClick={() => saveConfig()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-accent-mint text-black hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-4">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setStatusFilter(t.key)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
              statusFilter === t.key
                ? 'border-accent-mint bg-accent-mint/10 text-accent-mint font-semibold'
                : 'border-white/10 text-text-secondary hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Leads Queue */}
      <div className="space-y-4">
        {loading && <div className="text-xs text-text-secondary py-8 text-center">Loading autopilot queue...</div>}
        {!loading && leads.length === 0 && (
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-10 text-center text-sm text-text-secondary">
            No leads in this bucket yet. Go to Saved Leads and click &quot;Set Outreach&quot; on any lead to start drafting &amp; sending.
          </div>
        )}
        {!loading &&
          leads.map((lead) => {
            const latestDraft = lead.messages.find((m) => m.direction === 'outbound' && m.status === 'draft')
            const isExpanded = expandedLeadId === lead.id
            const displayName = lead.recipientName || lead.recipientEmail || 'Lead'
            const initials = displayName
              .split(/[\s@._-]+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || '')
              .join('') || 'L'

            return (
              <div key={lead.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  {/* Clickable Lead Header */}
                  <button
                    type="button"
                    onClick={() => setExpandedLeadId(isExpanded ? null : lead.id)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1 hover:opacity-90 transition-opacity"
                  >
                    <div className="w-9 h-9 rounded-full border border-white/10 bg-white/[0.04] flex items-center justify-center text-xs font-bold text-text-primary shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{lead.recipientName || lead.headline || lead.recipientEmail}</div>
                      <div className="text-xs text-text-secondary mt-0.5 truncate">
                        {lead.recipientEmail || 'No email'} · Step {lead.currentStep} / 6 · {lead.status.replace('_', ' ')} · {lead.messages.length} msg{lead.messages.length === 1 ? '' : 's'} · <span className="text-accent-mint">{isExpanded ? 'Hide' : 'Click to view'}</span>
                      </div>
                    </div>
                  </button>
                  {lead.status !== 'replied' && lead.status !== 'skipped' && (
                    <button
                      onClick={() => skipLead(lead.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-white/10 text-text-secondary hover:bg-white/5 shrink-0"
                    >
                      <NoSymbolIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      Skip
                    </button>
                  )}
                </div>

                {/* Expanded Lead Details + Message History */}
                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-4">
                    <div className="rounded-xl border border-white/[0.08] bg-black/25 p-4 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-text-primary">{lead.headline || 'Outreach Lead'}</div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-accent-purple/15 text-accent-purple border border-accent-purple/30">
                            {lead.status.replace('_', ' ')}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/5 text-text-secondary border border-white/10">
                            Step {lead.currentStep} / 6
                          </span>
                        </div>
                      </div>
                      {lead.projectSummary && (
                        <p className="text-text-secondary leading-relaxed">{lead.projectSummary}</p>
                      )}
                      {lead.wantsSummary && (
                        <p className="text-text-primary/80 leading-relaxed">{lead.wantsSummary}</p>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                        Messages Sent &amp; Replies ({lead.messages.filter((m) => m.status !== 'draft').length})
                      </div>
                      {lead.messages.filter((m) => m.status !== 'draft').length === 0 && (
                        <div className="text-xs text-text-secondary">No sent messages yet.</div>
                      )}
                      {lead.messages
                        .filter((m) => m.status !== 'draft')
                        .map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl border p-3.5 text-xs ${
                            m.direction === 'inbound'
                              ? 'border-accent-mint/30 bg-accent-mint/10'
                              : 'border-white/[0.08] bg-white/[0.02]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-text-primary">
                                {m.direction === 'inbound' ? 'Client Reply' : `Step ${m.step} (${m.channel})`}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-semibold bg-white/5 text-text-secondary border border-white/10">
                                {m.status}
                              </span>
                            </div>
                            <span className="text-[10px] text-text-secondary">
                              {new Date(m.sentAt || m.createdAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          {m.subject && (
                            <div className="text-[11px] text-text-secondary mb-1">
                              Subject: <span className="text-text-primary">{m.subject}</span>
                            </div>
                          )}
                          <p className="text-text-primary/90 whitespace-pre-wrap leading-relaxed">{m.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {lead.replySnippet && (
                  <div className="mt-2 p-3 rounded-lg border border-accent-mint/30 bg-accent-mint/10 text-xs">
                    <span className="font-semibold text-accent-mint">Reply: </span>
                    {lead.replySnippet}
                  </div>
                )}

                {latestDraft && (
                  <div className="mt-3 space-y-2">
                    <div className="text-xs text-text-secondary">
                      Subject: <span className="text-text-primary">{latestDraft.subject}</span>
                    </div>
                    <textarea
                      rows={5}
                      value={draftEdits[latestDraft.id] ?? latestDraft.body}
                      onChange={(e) => setDraftEdits({ ...draftEdits, [latestDraft.id]: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#111417] p-3 text-xs text-text-primary leading-relaxed"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={regeneratingId === latestDraft.id}
                        onClick={() => regenerateDraft(latestDraft)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-text-secondary hover:bg-white/5 disabled:opacity-50"
                      >
                        <ArrowPathIcon
                          className={`w-3.5 h-3.5 ${regeneratingId === latestDraft.id ? 'animate-spin' : ''}`}
                          strokeWidth={1.6}
                        />
                        {regeneratingId === latestDraft.id ? 'Regenerating...' : 'Regenerate'}
                      </button>
                      <button
                        onClick={() => approveDraft(latestDraft)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-accent-mint text-black hover:opacity-90"
                      >
                        <PaperAirplaneIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                        Approve & Queue
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
      </div>
      </div>
    </div>
  )
}
