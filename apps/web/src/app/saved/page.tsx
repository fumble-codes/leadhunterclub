'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import dynamic from 'next/dynamic'
import {
  MagnifyingGlassIcon,
  GlobeAltIcon,
  ChatBubbleLeftRightIcon,
  ExclamationTriangleIcon,
  BookmarkIcon,
  DocumentArrowDownIcon,
  ClipboardDocumentListIcon,
  ArrowPathIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CheckIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  EnvelopeIcon,
  TrashIcon,
  LockClosedIcon,
  PhoneIcon,
  BuildingOffice2Icon,
} from '@heroicons/react/24/solid'
import Link from 'next/link'
import { AppLead } from '@/types/lead'
import { Badge, Button, CustomLoader, CreditExhaustedModal } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { isAutopilotAllowedEmail } from '@/lib/autopilot-access'
import { getFirebaseToken } from '@/lib/firebase'
import { buildLeadIntelText } from '@/lib/intel'
import { toCsv, toTsv, downloadXlsx, leadsToRows } from '@/lib/csv'
import {
  loadSavedLeads,
  persistLeadMutation,
  confirmLeadMutation,
  dropCachedLead,
  flushPendingOps,
  pendingCount,
  currentUid,
} from '@/lib/offline-leads-client'
import { clearOfflineCopy, type PendingOpType } from '@/lib/saved-leads-cache'
import LeadDisputeModal from '@/components/leads/LeadDisputeModal'

// Same drawer popup the lead feed opens — code-split the same way so the
// saved page bundle stays lean until a lead name is clicked.
const LeadDrawer = dynamic(() => import('../leads/components/LeadDrawer'), {
  ssr: false,
})

// One page of the saved-leads table. Export always uses the full filtered
// list — this only controls how many rows render at once.
const SAVED_PAGE_SIZE = 10

export default function SavedLeadsPage() {
  const [activeTab, setActiveTab] = useState('All Leads')
  const [searchTerm, setSearchTerm] = useState('')
  const [disputeLeadId, setDisputeLeadId] = useState<string | null>(null)
  const [followUpModal, setFollowUpModal] = useState<{ id: string; current: number } | null>(null)
  const [followUpInput, setFollowUpInput] = useState('0')
  const [page, setPage] = useState(1)
  const [savedLeads, setSavedLeads] = useState<AppLead[]>([])
  const [recoveredIds, setRecoveredIds] = useState<Set<string>>(new Set())
  const [pendingOpsCount, setPendingOpsCount] = useState(0)
  const [usingOfflineCopy, setUsingOfflineCopy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null)
  const [drawerLeadDetail, setDrawerLeadDetail] = useState<AppLead | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [exporting, setExporting] = useState<'csv' | 'tsv' | 'sheet' | null>(null)
  const [openActionDropdownId, setOpenActionDropdownId] = useState<string | null>(null)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null)
  const [scrollHintSeen, setScrollHintSeen] = useState(
    () => typeof window !== 'undefined' && window.localStorage.getItem('lhc-saved-scrollhint') === '1',
  )
  const actionBtnRefs = useRef(new Map<string, HTMLButtonElement>())
  const mainRef = useRef<HTMLElement | null>(null)
  const tableCardRef = useRef<HTMLDivElement | null>(null)
  const { addToast } = useToast()
  const { user: authUser } = useAuth()
  const autopilotAllowed = isAutopilotAllowedEmail(authUser?.email)
  const [autopilotEnrolledIds, setAutopilotEnrolledIds] = useState<Set<string>>(new Set())
  const [enrollingId, setEnrollingId] = useState<string | null>(null)

  useEffect(() => {
    if (!autopilotAllowed) return
    fetch('/api/autopilot/leads?status=all')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const list = json?.data?.leads
        if (Array.isArray(list)) {
          setAutopilotEnrolledIds(new Set(list.map((x: any) => String(x.leadPostId))))
        }
      })
      .catch(() => {})
  }, [autopilotAllowed])

  const handleSetOutreach = async (lead: AppLead) => {
    if (enrollingId) return
    setEnrollingId(lead.id)
    try {
      const res = await fetch('/api/autopilot/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadPostId: lead.id,
          recipientEmail: lead.email || undefined,
          recipientPhone: (lead as any).phone || undefined,
          recipientName: lead.name || undefined,
          title: lead.company || lead.name || undefined,
          content: (lead as any).description || (lead as any).rawText || (lead as any).intel || '',
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        addToast({ type: 'error', message: json?.error || json?.message || 'Could not set outreach.' })
        return
      }
      setAutopilotEnrolledIds((prev) => {
        const next = new Set(prev)
        next.add(lead.id)
        return next
      })
      addToast({
        type: 'success',
        message: json?.data?.alreadyEnrolled
          ? 'Already enrolled in Autopilot.'
          : 'Outreach draft created — check /autopilot & Telegram.',
      })
    } catch {
      addToast({ type: 'error', message: 'Failed to connect to Autopilot.' })
    } finally {
      setEnrollingId(null)
    }
  }

  // Mirror every optimistic change locally first, then replay it to the server.
  const mirrorChange = async (leadAfter: AppLead, type: PendingOpType, payload: Record<string, unknown> = {}) => {
    const opId = await persistLeadMutation(
      leadAfter.id,
      leadAfter,
      type,
      payload,
      recoveredIds.has(leadAfter.id) ? 'local' : 'server',
    )
    if (opId) setPendingOpsCount((c) => c + 1)
    return opId
  }
  const confirmChange = async (leadId: string, opId: string | null) => {
    await confirmLeadMutation(leadId, opId, recoveredIds.has(leadId) ? 'local' : 'server')
    setPendingOpsCount((c) => Math.max(0, c - 1))
  }
  const noticeOffline = () =>
    addToast({ type: 'info', message: 'Saved on this device · will sync when online' })

  const handleClearOfflineCopy = async () => {
    const uid = currentUid()
    if (!uid) return
    await clearOfflineCopy(uid)
    setRecoveredIds(new Set())
    setPendingOpsCount(0)
    setUsingOfflineCopy(false)
    addToast({ type: 'success', message: 'Offline copy cleared · reloading from server' })
    const result = await loadSavedLeads()
    setSavedLeads(result.leads)
    setRecoveredIds(result.recoveredIds)
  }

  const toggleActionMenu = (leadId: string) => {
    if (openActionDropdownId === leadId) {
      setOpenActionDropdownId(null)
      setMenuPos(null)
      return
    }
    const btn = actionBtnRefs.current.get(leadId)
    if (btn) {
      const rect = btn.getBoundingClientRect()
      const W = 208
      const GAP = 8
      const EST_H = 380
      const openUp = window.innerHeight - rect.bottom < EST_H + GAP
      setMenuPos({
        left: Math.max(8, Math.min(rect.right - W, window.innerWidth - W - 8)),
        top: openUp ? Math.max(8, rect.top - EST_H - GAP) : rect.bottom + GAP,
      })
    } else {
      setMenuPos(null)
    }
    setOpenActionDropdownId(leadId)
  }

  useEffect(() => {
    if (!openActionDropdownId) {
      setMenuPos(null)
      return
    }
    const close = () => {
      setOpenActionDropdownId(null)
      setMenuPos(null)
    }
    window.addEventListener('resize', close)
    // Use click-outside instead of scroll to avoid closing when scrolling inside dropdown
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('[data-action-dropdown]')) {
        close()
      }
    }
    setTimeout(() => window.addEventListener('click', handleClickOutside), 0)
    return () => {
      window.removeEventListener('resize', close)
      window.removeEventListener('click', handleClickOutside)
    }
  }, [openActionDropdownId])

  const dismissScrollHint = (e: React.UIEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollLeft > 24 && !scrollHintSeen) {
      setScrollHintSeen(true)
      window.localStorage.setItem('lhc-saved-scrollhint', '1')
    }
  }

  // --- Hover card: reveal contact details when hovering a lead's name ---
  const [hoverCard, setHoverCard] = useState<{
    leadId: string
    top: number
    left: number
  } | null>(null)
  const hoverShowTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hoverHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearHoverTimers = () => {
    if (hoverShowTimer.current) clearTimeout(hoverShowTimer.current)
    if (hoverHideTimer.current) clearTimeout(hoverHideTimer.current)
  }

  const openLeadHoverCard = (lead: AppLead, el: HTMLElement, immediate = false) => {
    if (openActionDropdownId === lead.id) return
    clearHoverTimers()
    const show = () => {
      const rect = el.getBoundingClientRect()
      const CARD_W = 300
      const CARD_H = 248
      const GAP = 10
      const top =
        rect.bottom + GAP + CARD_H > window.innerHeight
          ? Math.max(8, rect.top - GAP - CARD_H)
          : rect.bottom + GAP
      const left = Math.min(
        Math.max(8, rect.left),
        Math.max(8, window.innerWidth - CARD_W - 8),
      )
      setHoverCard({ leadId: lead.id, top, left })
    }
    if (immediate) show()
    else hoverShowTimer.current = setTimeout(show, 240)
  }

  const scheduleCloseLeadHoverCard = () => {
    clearHoverTimers()
    hoverHideTimer.current = setTimeout(() => setHoverCard(null), 160)
  }

  const keepLeadHoverCardOpen = () => {
    if (hoverHideTimer.current) clearTimeout(hoverHideTimer.current)
  }

  const closeLeadHoverCard = () => {
    clearHoverTimers()
    setHoverCard(null)
  }

  useEffect(() => () => clearHoverTimers(), [])

  // --- Lead drawer: clicking a lead's name opens the same popup as the lead feed ---
  const openLead = (id: string) => {
    closeLeadHoverCard()
    setSelectedLeadId(id)
    setDrawerLeadDetail(savedLeads.find((l) => l.id === id) || null)
    try {
      const url = new URL(window.location.href)
      url.searchParams.set('lead', id)
      window.history.pushState({}, '', url.toString())
    } catch {
      // non-fatal
    }
  }

  const closeLead = () => {
    setSelectedLeadId(null)
    setDrawerLeadDetail(null)
    try {
      const url = new URL(window.location.href)
      url.searchParams.delete('lead')
      window.history.pushState({}, '', url.toString())
    } catch {
      // non-fatal
    }
  }

  // Deep-link: ?lead=<id> opens the drawer on load / share
  useEffect(() => {
    try {
      const id = new URLSearchParams(window.location.search).get('lead')
      if (id) setSelectedLeadId(id)
    } catch {
      // ignore malformed URL
    }
  }, [])

  // Fresh detail on open: update drawer detail state without mutating or
  // re-sorting the saved table.
  useEffect(() => {
    if (!selectedLeadId) {
      setDrawerLeadDetail(null)
      return
    }
    if (
      selectedLeadId.startsWith('mock') ||
      selectedLeadId.startsWith('hero') ||
      selectedLeadId.startsWith('card')
    )
      return
    let cancelled = false
    ;(async () => {
      try {
        const token = await getFirebaseToken()
        const res = await fetch(`/api/leads/${selectedLeadId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const json = await res.json()
        if (!cancelled && res.ok && json.data) {
          const fresh = json.data as AppLead
          setDrawerLeadDetail((prev) => {
            if (!prev || prev.id !== fresh.id) return fresh
            return {
              ...prev,
              ...fresh,
              category:
                fresh.category && fresh.category !== 'General'
                  ? fresh.category
                  : prev.category || fresh.category,
              niche:
                fresh.niche && fresh.niche !== 'General'
                  ? fresh.niche
                  : prev.niche || fresh.niche,
              niches: fresh.niches && fresh.niches.length > 0 ? fresh.niches : prev.niches,
              nicheTags:
                fresh.nicheTags && fresh.nicheTags.length > 0 ? fresh.nicheTags : prev.nicheTags,
            }
          })
        }
      } catch {
        // keep existing drawer data
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selectedLeadId])

  // Esc closes the drawer + lock background scroll (body + scrolling <main>) while open
  useEffect(() => {
    if (!selectedLeadId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLead()
    }
    window.addEventListener('keydown', onKey)
    const prevBody = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const mainEl = mainRef.current
    const prevMain = mainEl ? mainEl.style.overflow : ''
    if (mainEl) mainEl.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevBody
      if (mainEl) mainEl.style.overflow = prevMain
    }
  }, [selectedLeadId])

  // Close the hover card on scroll / resize / Escape
  useEffect(() => {
    if (!hoverCard) return
    const close = () => setHoverCard(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHoverCard(null)
    }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [hoverCard])

  const readyCount = savedLeads.filter(
    (l) => l.isRevealed && (l.status === 'new' || l.status === 'saved'),
  ).length
  const activeCount = savedLeads.filter((l) =>
    ['drafting', 'sent', 'follow-up'].includes(l.status),
  ).length
  const repliedCount = savedLeads.filter((l) => l.status === 'replied').length
  const priorityCount = savedLeads.filter(
    (l) => l.urgency === 'critical' || l.urgency === 'high',
  ).length

  const dynamicSummaryCards = [
    {
      label: 'Reply Received',
      sub: 'Awaiting negotiation',
      count: `${repliedCount} Leads`,
      accent: 'purple',
      icon: ChatBubbleLeftRightIcon,
    },
    {
      label: 'Active Conversations',
      sub: 'Currently being contacted',
      count: `${activeCount} Active`,
      accent: 'purple',
      icon: PaperAirplaneIcon,
    },
    {
      label: 'Ready to Contact',
      sub: 'Unlocked & waiting',
      count: `${readyCount} Ready`,
      accent: 'mint',
      icon: PhoneIcon,
    },
    {
      label: 'High Priority Targets',
      sub: 'Critical & High Urgency',
      count: `${priorityCount} Urgent`,
      accent: 'purple',
      icon: ExclamationTriangleIcon,
    },
  ]

  const handleMarkStatus = async (leadId: string, status: string, label: string) => {
    console.log('[handleMarkStatus]', { leadId, status, label })
    const lead = savedLeads.find((l) => l.id === leadId)
    if (!lead) return
    const next = { ...lead, status: status as AppLead['status'] }
    setSavedLeads((prev) => prev.map((l) => (l.id === leadId ? next : l)))
    addToast({ type: 'success', message: `✓ Marked as ${label}` })
    const opId = await mirrorChange(next, 'status', { status })

    try {
      const token = await getFirebaseToken()
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) {
        noticeOffline()
        return
      }
      await confirmChange(leadId, opId)
    } catch {
      noticeOffline()
    }
  }

  // --- Follow-up counter actions ---
  const handleLogFollowUp = async (leadId: string) => {
    const lead = savedLeads.find((l) => l.id === leadId)
    if (!lead) return
    const currentCount = lead.followUpCount ?? 0
    const newCount = currentCount + 1
    const wasSaved = lead.status === 'saved' || lead.status === 'new'
    const newStatus = wasSaved ? 'follow-up' : lead.status
    const next = {
      ...lead,
      followUpCount: newCount,
      lastFollowUpAt: new Date().toISOString(),
      status: newStatus,
    }

    setSavedLeads((prev) => prev.map((l) => (l.id === leadId ? next : l)))
    const msg = `✓ Follow-up ${newCount} logged${wasSaved ? ' (moved to Follow-up)' : ''}`
    console.log('[handleLogFollowUp]', { leadId, currentCount, newCount, wasSaved, newStatus, msg })
    addToast({ type: 'success', message: msg })
    const opId = await mirrorChange(next, 'followUp')

    try {
      const token = await getFirebaseToken()
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ logFollowUp: true }),
      })
      if (!res.ok) {
        noticeOffline()
        return
      }
      await confirmChange(leadId, opId)
    } catch {
      noticeOffline()
    }
  }

  const handleSetFollowUpCount = async (leadId: string, count: number) => {
    console.log('[handleSetFollowUpCount]', { leadId, count })
    if (count < 0) return
    const lead = savedLeads.find((l) => l.id === leadId)
    if (!lead) return
    const next = { ...lead, followUpCount: count, lastFollowUpAt: new Date().toISOString() }

    setSavedLeads((prev) => prev.map((l) => (l.id === leadId ? next : l)))
    addToast({ type: 'success', message: `✓ Follow-up count set to ${count}` })
    const opId = await mirrorChange(next, 'setFollowUpCount', { count })

    try {
      const token = await getFirebaseToken()
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ followUpCount: count }),
      })
      if (!res.ok) {
        noticeOffline()
        return
      }
      await confirmChange(leadId, opId)
    } catch {
      noticeOffline()
    }
  }

  const getRows = () => {
    if (filteredLeads.length === 0) {
      addToast({ type: 'error', message: 'No leads to export' })
      return null
    }
    return leadsToRows(filteredLeads).map((row, i) => ({
      ...row,
      Origin: recoveredIds.has(filteredLeads[i].id) ? 'This device only' : 'Server',
    }))
  }

  const handleExportSheet = async () => {
    const rows = getRows()
    if (!rows) return
    setExporting('sheet')
    try {
      const date = new Date().toISOString().slice(0, 10)
      await downloadXlsx(
        `leadhunter-leads-${date}.xlsx`,
        rows,
        `Exported ${date} | View: ${activeTab} | Count: ${filteredLeads.length}`,
      )
      addToast({ type: 'success', message: `✓ Downloaded ${filteredLeads.length} leads as Excel` })
    } catch {
      addToast({ type: 'error', message: 'Failed to download Excel file' })
    } finally {
      setExporting(null)
      setExportOpen(false)
    }
  }

  const handleCopyTsv = async () => {
    const rows = getRows()
    if (!rows) return
    setExporting('tsv')
    try {
      await navigator.clipboard.writeText(toTsv(rows))
      addToast({
        type: 'success',
        message: `✓ Copied ${filteredLeads.length} leads · Paste into Excel/Sheets`,
      })
    } catch {
      addToast({ type: 'error', message: 'Clipboard access blocked' })
    } finally {
      setExporting(null)
      setExportOpen(false)
    }
  }

  const handleCopyCsv = async () => {
    const rows = getRows()
    if (!rows) return
    setExporting('csv')
    try {
      await navigator.clipboard.writeText(toCsv(rows))
      addToast({
        type: 'success',
        message: `✓ Copied ${filteredLeads.length} leads as CSV`,
      })
    } catch {
      addToast({ type: 'error', message: 'Clipboard access blocked' })
    } finally {
      setExporting(null)
      setExportOpen(false)
    }
  }

  const handleCopyEmail = async (lead: AppLead) => {
    if (!lead.isRevealed) {
      addToast({ type: 'info', message: 'Reveal contact info to view and copy email' })
      return
    }
    if (!lead.email || lead.email.includes('hidden')) {
      addToast({ type: 'error', message: 'No valid email available for this lead' })
      return
    }
    try {
      await navigator.clipboard.writeText(lead.email)
      addToast({ type: 'success', message: `✓ Copied ${lead.email}` })
    } catch {
      addToast({ type: 'error', message: 'Clipboard access blocked' })
    }
  }

  const handleCopyLeadInfo = async (lead: AppLead) => {
    if (!lead.isRevealed) {
      addToast({ type: 'info', message: 'Unlock the lead to copy lead intel' })
      return
    }
    try {
      // Same builder the lead feed drawer uses, so the copied intel matches
      // the Deep Intel shown on the lead feed cards exactly.
      await navigator.clipboard.writeText(buildLeadIntelText(lead))
      addToast({ type: 'success', message: '✓ Lead intel copied to clipboard' })
    } catch {
      addToast({ type: 'error', message: 'Clipboard access blocked' })
    }
  }

  const handleRemoveSaved = async (leadId: string) => {
    const lead = savedLeads.find((l) => l.id === leadId)
    if (!lead) return
    const next: AppLead = {
      ...lead,
      isSaved: false,
      status: 'dismissed' as unknown as AppLead['status'],
    }

    setSavedLeads((prev) => prev.filter((l) => l.id !== leadId))
    setRecoveredIds((prev) => {
      const nextSet = new Set(prev)
      nextSet.delete(leadId)
      return nextSet
    })
    addToast({ type: 'success', message: '✓ Removed from saved leads' })
    const opId = await mirrorChange(next, 'unsave')

    try {
      const token = await getFirebaseToken()
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ isSaved: false, status: 'dismissed' }),
      })
      if (!res.ok) {
        noticeOffline()
        return
      }
      await confirmChange(leadId, opId)
      await dropCachedLead(leadId)
    } catch {
      noticeOffline()
    }
  }

  useEffect(() => {
    if (!exportOpen && !openActionDropdownId) return
    const close = () => {
      setExportOpen(false)
      setOpenActionDropdownId(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false)
        setOpenActionDropdownId(null)
      }
    }
    window.addEventListener('click', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [exportOpen, openActionDropdownId])

  useEffect(() => {
    const load = async () => {
      try {
        // Replay any writes that failed while offline before reading the server.
        await flushPendingOps()
        const result = await loadSavedLeads()
        setSavedLeads(result.leads)
        setRecoveredIds(result.recoveredIds)
        setUsingOfflineCopy(!result.serverReachable && result.leads.length > 0)
        setPendingOpsCount(await pendingCount())
      } catch {
        console.error('Failed to load saved leads')
      } finally {
        setLoading(false)
      }
    }
    load()

    const onOnline = async () => {
      const flushed = await flushPendingOps()
      if (flushed > 0) {
        const result = await loadSavedLeads()
        setSavedLeads(result.leads)
        setRecoveredIds(result.recoveredIds)
        setUsingOfflineCopy(!result.serverReachable && result.leads.length > 0)
      }
      setPendingOpsCount(await pendingCount())
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  const filteredLeads = savedLeads.filter((lead) => {
    if (activeTab === 'In Progress') return ['drafting', 'sent', 'follow-up'].includes(lead.status)
    if (activeTab === 'Archived') return lead.status === 'replied'
    const term = searchTerm.trim().toLowerCase()
    if (term) {
      const name = (lead.isRevealed ? lead.name : '').toLowerCase()
      const email = (lead.isRevealed ? lead.email : '').toLowerCase()
      const company = (lead.company ?? '').toLowerCase()
      if (!(name.includes(term) || email.includes(term) || company.includes(term))) return false
    }
    return true
  })

  // --- Pagination: 10 rows per page. Export/drawer/hover keep using the full
  // filtered list — only the rendered rows are sliced.
  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / SAVED_PAGE_SIZE))
  const pagedLeads = filteredLeads.slice((page - 1) * SAVED_PAGE_SIZE, page * SAVED_PAGE_SIZE)
  const pageStart = filteredLeads.length === 0 ? 0 : (page - 1) * SAVED_PAGE_SIZE + 1
  const pageEnd = Math.min(page * SAVED_PAGE_SIZE, filteredLeads.length)
  const pageNumbers = (() => {
    const maxButtons = 5
    const end = Math.min(totalPages, Math.max(page + Math.floor(maxButtons / 2), maxButtons))
    const start = Math.max(1, end - maxButtons + 1)
    return Array.from({ length: end - start + 1 }, (_, i) => start + i)
  })()

  const goToPage = (p: number) => {
    setPage(Math.min(Math.max(1, p), totalPages))
    tableCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Back to first page whenever the view changes
  useEffect(() => {
    setPage(1)
  }, [activeTab, searchTerm])

  // Clamp when the list shrinks (e.g. removing the last row of the last page)
  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const statusBadgeColor: Record<string, 'mint' | 'purple' | 'cyan'> = {
    new: 'mint',
    saved: 'mint',
    drafting: 'cyan',
    sent: 'purple',
    replied: 'purple',
    'follow-up': 'purple',
  }

  const statusActionConfig: Record<
    string,
    { label: string; icon: typeof BookmarkIcon; iconColor?: string }
  > = {
    saved: { label: 'Mark as Saved', icon: BookmarkIcon, iconColor: 'text-accent-mint' },
    new: { label: 'Mark as Saved', icon: BookmarkIcon, iconColor: 'text-accent-mint' },
    drafting: { label: 'Mark as Drafting', icon: PencilSquareIcon, iconColor: 'text-accent-cyan' },
    sent: { label: 'Mark as Sent', icon: PaperAirplaneIcon, iconColor: 'text-primary' },
    'follow-up': { label: 'Mark as Follow-up', icon: ArrowPathIcon, iconColor: 'text-primary' },
    replied: { label: 'Mark as Replied', icon: ChatBubbleLeftRightIcon, iconColor: 'text-accent-mint' },
  }

  const selectedLead =
    (drawerLeadDetail && drawerLeadDetail.id === selectedLeadId ? drawerLeadDetail : null) ??
    savedLeads.find((l) => l.id === selectedLeadId) ??
    null

  return (
    <main
      ref={mainRef}
      data-lenis-prevent
      className="flex-1 h-full min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-6 lg:px-8 pt-8 pb-28 md:py-10 relative scrollbar-hide"
    >
      <div className="max-w-[1400px] mx-auto relative z-10">
        {/* Summary Cards Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
          {dynamicSummaryCards.map((card) => (
            <div
              key={card.label}
              className="group relative p-6 metallic-card transition-all duration-300 overflow-hidden"
            >
              <div className="flex justify-between items-start mb-6">
                <div
                  className={`p-3 rounded-2xl bg-accent-${card.accent}/10 text-accent-${card.accent} shadow-inner`}
                >
                  <card.icon className="w-[22px] h-[22px]" />
                </div>
                <span
                  className={`text-xxs font-bold uppercase tracking-widest text-accent-${card.accent}`}
                >
                  {card.count}
                </span>
              </div>
              <h3 className="text-lg font-bold text-text-primary tracking-tight">{card.label}</h3>
              <p className="text-xs text-text-secondary mt-1">{card.sub}</p>
              <div
                className={`absolute bottom-0 left-0 w-full h-1 bg-accent-${card.accent}/20 group-hover:bg-accent-${card.accent}/40 transition-all`}
              />
            </div>
          ))}
        </div>

        {/* Table Controls */}
        <div className="flex flex-col md:flex-row flex-wrap items-center md:justify-between gap-4 mb-8">
          <div className="flex flex-col md:flex-row items-center gap-3 sm:gap-8 min-w-0">
            <h2 className="text-2xl font-bold text-text-primary tracking-tight flex items-center gap-3 whitespace-nowrap shrink-0">
              <BookmarkIcon className="w-6 h-6 text-text-secondary" />
              Saved Leads
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-1 bg-white/5 p-1 rounded-xl border border-white/5 min-w-0 self-center md:self-auto">
              {['All Leads', 'In Progress', 'Archived'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 sm:px-4 py-2 min-h-[44px] rounded-lg text-11 font-bold uppercase tracking-widest transition-all ${
                    activeTab === tab
                      ? 'bg-accent-purple text-text-on-accent shadow-lg'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="relative group">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
              <input
                type="text"
                placeholder="Search by name, email, or company..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-surface-secondary/50 border border-white/10 rounded-xl py-2.5 min-h-[44px] pl-10 pr-4 text-xs focus:outline-none focus:border-border-subtle transition-all w-48 sm:w-60 focus:w-64"
              />
            </div>

            {(pendingOpsCount > 0 || usingOfflineCopy || recoveredIds.size > 0) && (
              <div className="hidden sm:flex flex-col items-end gap-0.5 mr-1">
                <span className="text-[10px] text-text-secondary whitespace-nowrap">
                  {pendingOpsCount > 0
                    ? `${pendingOpsCount} change${pendingOpsCount === 1 ? '' : 's'} pending sync`
                    : usingOfflineCopy
                      ? 'Offline copy in use'
                      : `${recoveredIds.size} recovered on this device`}
                </span>
                <button
                  type="button"
                  onClick={handleClearOfflineCopy}
                  className="text-[10px] text-text-secondary hover:text-accent-purple underline underline-offset-2"
                >
                  Clear offline copy
                </button>
              </div>
            )}

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="primary"
                color="mint"
                size="sm"
                className="min-h-[44px]"
                onClick={() => setExportOpen((o) => !o)}
              >
                <DocumentArrowDownIcon className="w-3 h-3" />
                Export
                <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                </svg>
              </Button>

              {exportOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-surface-elevated border border-white/10 shadow-2xl shadow-black/40 overflow-hidden z-50">
                  <button
                    onClick={handleCopyCsv}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5 transition-colors"
                  >
                    <ClipboardDocumentListIcon className="w-4 h-4 text-accent-mint shrink-0" />
                    <span>
                      <span className="block text-xs font-bold text-text-primary">Copy as CSV</span>
                      <span className="block text-[10px] text-text-secondary mt-0.5">Comma-separated · Universal format</span>
                    </span>
                  </button>
                  <div className="h-px bg-white/[0.05]" />
                  <button
                    onClick={handleCopyTsv}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5 transition-colors"
                  >
                    <ClipboardDocumentListIcon className="w-4 h-4 text-accent-purple shrink-0" />
                    <span>
                      <span className="block text-xs font-bold text-text-primary">Copy as TSV</span>
                      <span className="block text-[10px] text-text-secondary mt-0.5">Tab-separated · Paste into Sheets/Excel</span>
                    </span>
                  </button>
                  <div className="h-px bg-white/[0.05]" />
                  <button
                    onClick={handleExportSheet}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5 transition-colors"
                  >
                    <DocumentArrowDownIcon className="w-4 h-4 text-accent-mint shrink-0" />
                    <span>
                      <span className="block text-xs font-bold text-text-primary">Download Sheet</span>
                      <span className="block text-[10px] text-text-secondary mt-0.5">Formatted .xlsx · Headers, filters, frozen row</span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Pipeline Table */}
        <div ref={tableCardRef} className="metallic-card min-h-[420px] pb-16">
          {filteredLeads.length === 0 && !loading && (
            <div className="p-12 text-center">
              <p className="text-text-secondary text-sm">No leads match this view.</p>
              {activeTab !== 'All Leads' && (
                <button
                  onClick={() => setActiveTab('All Leads')}
                  className="mt-3 text-accent-mint text-xs hover:underline"
                >
                  View all leads
                </button>
              )}
            </div>
          )}

          {!scrollHintSeen && filteredLeads.length > 0 && (
            <div className="pointer-events-none md:hidden absolute right-3 top-1/2 -translate-y-1/2 z-20 flex items-center gap-1 px-2.5 py-2 rounded-full bg-black/70 border border-white/10 text-[10px] font-bold uppercase tracking-widest text-text-secondary backdrop-blur">
              Scroll
              <ChevronRightIcon className="w-3 h-3" />
            </div>
          )}

          {filteredLeads.length > 0 && (
            <div className="overflow-x-auto scrollbar-hide" onScroll={dismissScrollHint}>
              <div className="min-w-[760px]">
                <div className="grid grid-cols-12 gap-4 px-6 sm:px-8 py-4 border-b border-white/[0.05] text-xxs font-bold text-text-secondary uppercase tracking-super">
                  <div className="col-span-1 sticky left-0 z-20 -ml-6 pl-6 sm:-ml-8 sm:pl-8 bg-surface border-r border-white/5">Status</div>
                  <div className="col-span-3">Lead</div>
                  <div className="col-span-2">Stage</div>
                  <div className="col-span-2">Urgency</div>
                  <div className="col-span-4 text-right pr-2">Actions</div>
                </div>

                <div className="divide-y divide-white/[0.03]">
                  {pagedLeads.map((lead) => {
                    const isDropdownOpen = openActionDropdownId === lead.id

                    return (
                      <div
                        key={lead.id}
                        className={`grid grid-cols-12 gap-4 px-6 sm:px-8 py-4 items-center group hover:bg-white/[0.02] transition-colors relative ${
                          isDropdownOpen ? 'z-30' : 'z-10'
                        }`}
                      >
                        <div className="col-span-1 sticky left-0 z-10 -ml-6 pl-6 sm:-ml-8 sm:pl-8 bg-surface border-r border-white/5 flex items-center self-stretch py-4">
                          <div
                            className={`w-2.5 h-2.5 rounded-full ${
                              lead.status === 'drafting'
                                ? 'bg-accent-cyan'
                                : lead.status === 'replied' ||
                                    lead.status === 'sent' ||
                                    lead.status === 'follow-up'
                                  ? 'bg-accent-purple'
                                  : 'bg-accent-mint'
                            } ${lead.isActionable ? 'animate-pulse ring-4 ring-accent-purple/20' : ''}`}
                          />
                        </div>

                        <div className="col-span-3 flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full border flex items-center justify-center text-11 font-bold overflow-hidden shrink-0 ${
                            lead.isRevealed
                              ? 'bg-surface-elevated border-white/10 text-text-primary'
                              : 'bg-accent-purple/10 border-accent-purple/20 text-accent-purple'
                          }`}>
                            {lead.isRevealed
                              ? lead.name.split(' ').map((n) => n[0]).join('')
                              : <LockClosedIcon className="w-3.5 h-3.5" />}
                          </div>
                          <div
                            className="min-w-0 rounded-md -m-1 p-1 outline-none cursor-pointer focus-visible:ring-1 focus-visible:ring-accent-purple/50"
                            tabIndex={0}
                            role="button"
                            onClick={() => openLead(lead.id)}
                            onMouseEnter={(e) => openLeadHoverCard(lead, e.currentTarget)}
                            onMouseLeave={scheduleCloseLeadHoverCard}
                            onFocus={(e) => openLeadHoverCard(lead, e.currentTarget, true)}
                            onBlur={closeLeadHoverCard}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') closeLeadHoverCard()
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                openLead(lead.id)
                              }
                            }}
                          >
                            <div className="text-sm font-bold text-text-primary truncate flex items-center gap-1.5">
                              {lead.isRevealed ? lead.name : (lead.title || lead.category || 'Saved Lead')}
                              {!lead.isRevealed && (
                                <span className="text-[9px] font-bold uppercase tracking-wider text-accent-purple bg-accent-purple/10 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                                  Locked
                                </span>
                              )}
                              {recoveredIds.has(lead.id) && (
                                <span
                                  title="This lead is stored only in this browser — the server no longer has its record"
                                  className="text-[9px] font-bold uppercase tracking-wider text-accent-cyan bg-accent-cyan/10 px-1.5 py-0.5 rounded-full whitespace-nowrap"
                                >
                                  On this device
                                </span>
                              )}
                            </div>
                            <div className="text-xxs text-text-secondary truncate">
                              {lead.isRevealed
                                ? lead.email
                                : (lead.nicheTags?.slice(0, 3).join(' · ') || lead.category || 'Reveal to see contact')}
                            </div>
                          </div>
                        </div>

                        <div className="col-span-2">
                          <Badge size="sm" color={statusBadgeColor[lead.status] || 'mint'}>
                            {lead.status}
                          </Badge>
                        </div>

                        <div className="col-span-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge
                              size="sm"
                              color={
                                lead.urgency === 'critical' || lead.urgency === 'high'
                                  ? 'mint'
                                  : 'purple'
                              }
                            >
                              {lead.urgency}
                            </Badge>
                            {(lead.followUpCount ?? 0) > 0 && (
                              <Badge size="sm" color="purple">
                                FU {lead.followUpCount}
                              </Badge>
                            )}
                            {lead.replyProbability > 0 && (
                              <span className="text-xxs text-text-secondary">
                                {lead.replyProbability}%
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="col-span-4 text-right flex items-center justify-end gap-2 relative pr-2">
                          {autopilotAllowed && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleSetOutreach(lead)
                              }}
                              disabled={enrollingId === lead.id || autopilotEnrolledIds.has(lead.id)}
                              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] w-[128px] rounded-lg text-xs font-semibold border transition-all shrink-0 whitespace-nowrap ${
                                autopilotEnrolledIds.has(lead.id)
                                  ? 'bg-accent-mint/10 text-accent-mint border-accent-mint/30 cursor-default'
                                  : 'bg-accent-purple/10 hover:bg-accent-purple/20 text-accent-purple border-accent-purple/30'
                              }`}
                            >
                              <PaperAirplaneIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {enrollingId === lead.id
                                  ? 'Setting...'
                                  : autopilotEnrolledIds.has(lead.id)
                                    ? 'Outreach Set'
                                    : 'Set Outreach'}
                              </span>
                            </button>
                          )}
                          {!lead.id.startsWith('mock') && !lead.id.startsWith('hero') && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setDisputeLeadId(lead.id)
                              }}
                              title="Report issue / request credit refund"
                              aria-label="Report issue"
                              className="inline-flex items-center justify-center min-h-[44px] w-[44px] rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:border-amber-500/40 transition-all shrink-0"
                            >
                              <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
                            </button>
                          )}
                          <div className="relative inline-block text-left" onClick={(e) => e.stopPropagation()}>
                            {(() => {
                              const currentAction = statusActionConfig[lead.status] || {
                                label: 'Actions',
                                icon: BookmarkIcon,
                              }
                              const ActionIcon = currentAction.icon

                              return (
                                <button
                                  type="button"
                                  ref={(el) => {
                                    if (el) actionBtnRefs.current.set(lead.id, el)
                                    else actionBtnRefs.current.delete(lead.id)
                                  }}
                                  onClick={() => toggleActionMenu(lead.id)}
                                  className={`inline-flex items-center justify-between gap-1.5 px-3 py-1.5 min-h-[44px] w-[178px] rounded-lg text-xs font-semibold border transition-all shrink-0 ${
                                    isDropdownOpen
                                      ? 'bg-white/15 text-text-primary border-primary/40 shadow-sm'
                                      : 'bg-white/5 hover:bg-white/10 text-text-secondary hover:text-text-primary border-white/10'
                                  }`}
                                  aria-expanded={isDropdownOpen}
                                  aria-haspopup="true"
                                >
                                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                                    <ActionIcon className={`w-3.5 h-3.5 shrink-0 ${currentAction.iconColor ?? 'text-primary'}`} />
                                    <span>{currentAction.label}</span>
                                  </span>
                                  <ChevronDownIcon
                                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                      isDropdownOpen ? 'rotate-180 text-primary' : 'text-text-secondary'
                                    }`}
                                  />
                                </button>
                              )
                            })()}

                            {isDropdownOpen && menuPos && createPortal(
                              <div
                                className="fixed inset-0 z-50 cursor-default"
                                onClick={() => {
                                  setOpenActionDropdownId(null)
                                  setMenuPos(null)
                                }}
                              >
                                <div
                                  role="menu"
                                  style={{ top: menuPos.top, left: menuPos.left }}
                                  className="fixed w-52 max-h-[380px] overflow-y-auto scrollbar-hide rounded-2xl bg-surface-elevated/95 border border-white/10 shadow-2xl shadow-black/80 py-2 z-50 text-left backdrop-blur-xl"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                <div className="px-3 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-text-secondary/70">
                                  Stage / Status
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleMarkStatus(lead.id, 'saved', 'Saved')
                                    setOpenActionDropdownId(null)
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2.5 text-xs transition-colors hover:bg-white/5 ${
                                    lead.status === 'saved' || lead.status === 'new'
                                      ? 'text-primary font-semibold bg-primary/10'
                                      : 'text-text-primary'
                                  }`}
                                >
                                  <span className="flex items-center gap-2">
                                    <BookmarkIcon className={`w-3.5 h-3.5 shrink-0 ${lead.status === 'saved' || lead.status === 'new' ? 'text-primary' : 'text-text-secondary'}`} />
                                    Mark as Saved
                                  </span>
                                  {(lead.status === 'saved' || lead.status === 'new') && (
                                    <CheckIcon className="w-3.5 h-3.5 text-primary" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleMarkStatus(lead.id, 'drafting', 'Drafting')
                                    setOpenActionDropdownId(null)
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2.5 text-xs transition-colors hover:bg-white/5 ${
                                    lead.status === 'drafting'
                                      ? 'text-primary font-semibold bg-primary/10'
                                      : 'text-text-primary'
                                  }`}
                                >
                                  <span className="flex items-center gap-2">
                                    <PencilSquareIcon className={`w-3.5 h-3.5 shrink-0 ${lead.status === 'drafting' ? 'text-primary' : 'text-text-secondary'}`} />
                                    Mark as Drafting
                                  </span>
                                  {lead.status === 'drafting' && (
                                    <CheckIcon className="w-3.5 h-3.5 text-primary" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleMarkStatus(lead.id, 'sent', 'Sent')
                                    setOpenActionDropdownId(null)
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2.5 text-xs transition-colors hover:bg-white/5 ${
                                    lead.status === 'sent'
                                      ? 'text-primary font-semibold bg-primary/10'
                                      : 'text-text-primary'
                                  }`}
                                >
                                  <span className="flex items-center gap-2">
                                    <PaperAirplaneIcon className={`w-3.5 h-3.5 shrink-0 ${lead.status === 'sent' ? 'text-primary' : 'text-text-secondary'}`} />
                                    Mark as Sent
                                  </span>
                                  {lead.status === 'sent' && (
                                    <CheckIcon className="w-3.5 h-3.5 text-primary" />
                                  )}
                                </button>

                                {(() => {
                                  const currentCount = lead.followUpCount ?? 0
                                  return (
                                    <div data-action-dropdown className="scrollbar-hide max-h-[380px] overflow-y-auto">
                                      <div className="px-3 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-text-secondary/70">
                                        Follow-ups
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleLogFollowUp(lead.id)
                                          setOpenActionDropdownId(null)
                                        }}
                                        className="w-full flex items-center justify-between px-3 py-2.5 text-xs text-text-primary hover:bg-white/5 transition-colors"
                                      >
                                        <span className="flex items-center gap-2">
                                          <ArrowPathIcon className="w-3.5 h-3.5 shrink-0 text-primary" />
                                          <span>Log follow-up</span>
                                          {currentCount > 0 && (
                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-primary/10 text-primary">
                                              {currentCount}
                                            </span>
                                          )}
                                        </span>
                                        <span className="text-[10px] text-text-secondary/50">+1</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const current = lead.followUpCount ?? 0
                                          setFollowUpInput(String(current))
                                          setFollowUpModal({ id: lead.id, current })
                                          setOpenActionDropdownId(null)
                                        }}
                                        className="w-full flex items-center justify-between px-3 py-2.5 text-xs text-text-secondary hover:bg-white/5 transition-colors"
                                      >
                                        <span className="flex items-center gap-2">
                                          <ArrowPathIcon className="w-3.5 h-3.5 shrink-0 text-text-secondary" />
                                          Set count
                                        </span>
                                        <span className="text-[10px] text-text-secondary/50">Custom</span>
                                      </button>
<div className="h-px bg-white/[0.08] my-1" />
                                    </div>
                                  )
                                  })()}

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleMarkStatus(lead.id, 'replied', 'Replied')
                                    setOpenActionDropdownId(null)
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2.5 text-xs transition-colors hover:bg-white/5 ${
                                    lead.status === 'replied'
                                      ? 'text-primary font-semibold bg-primary/10'
                                      : 'text-text-primary'
                                  }`}
                                >
                                  <span className="flex items-center gap-2">
                                    <ChatBubbleLeftRightIcon className={`w-3.5 h-3.5 shrink-0 ${lead.status === 'replied' ? 'text-primary' : 'text-text-secondary'}`} />
                                    Mark as Replied
                                  </span>
                                  {lead.status === 'replied' && (
                                    <CheckIcon className="w-3.5 h-3.5 text-primary" />
                                  )}
                                </button>

                                <div className="h-px bg-white/[0.08] my-1" />

                                <div className="px-3 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-text-secondary/70">
                                  Lead Actions
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleCopyEmail(lead)
                                    setOpenActionDropdownId(null)
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-text-primary hover:bg-white/5 transition-colors"
                                >
                                  <EnvelopeIcon className="w-3.5 h-3.5 text-text-secondary shrink-0" />
                                  Copy Email
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleCopyLeadInfo(lead)
                                    setOpenActionDropdownId(null)
                                  }}
                                  disabled={!lead.isRevealed}
                                  title={lead.isRevealed ? 'Copy lead intel' : 'Unlock the lead to copy lead intel'}
                                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-xs transition-colors ${
                                    lead.isRevealed
                                      ? 'text-text-primary hover:bg-white/5 cursor-pointer'
                                      : 'text-text-secondary/40 cursor-not-allowed opacity-60'
                                  }`}
                                >
                                  <ClipboardDocumentListIcon className="w-3.5 h-3.5 text-accent-mint shrink-0" />
                                  Copy lead intel
                                </button>

                                {(lead.isRevealed || lead.isSaved) && !lead.id.startsWith('mock') && !lead.id.startsWith('hero') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionDropdownId(null)
                                      setDisputeLeadId(lead.id)
                                    }}
                                    title="Report a bad lead or request a credit refund"
                                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-amber-300 hover:bg-amber-500/10 transition-colors"
                                  >
                                    <ExclamationTriangleIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                    Report issue
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleRemoveSaved(lead.id)
                                    setOpenActionDropdownId(null)
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                                >
                                  <TrashIcon className="w-3.5 h-3.5 text-red-400 shrink-0" />
                                  Remove from Saved
                                </button>
                                </div>
                              </div>,
                              document.body,
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
          {filteredLeads.length > 0 && totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 sm:px-8 py-5 border-t border-white/[0.05]">
                <p className="text-xs text-text-secondary">
                  Showing <span className="font-bold text-text-primary">{pageStart}–{pageEnd}</span>{' '}
                  of <span className="font-bold text-text-primary">{filteredLeads.length}</span> leads
                </p>
                <div className="flex items-center gap-1.5" role="navigation" aria-label="Saved leads pages">
                  <button
                    type="button"
                    onClick={() => goToPage(page - 1)}
                    disabled={page === 1}
                    aria-label="Previous page"
                    className="min-h-[44px] px-4 rounded-xl text-xs font-bold border transition-all bg-white/5 border-white/10 text-text-secondary hover:text-text-primary hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/5 disabled:hover:text-text-secondary"
                  >
                    Prev
                  </button>
                  {pageNumbers.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => goToPage(n)}
                      aria-label={`Page ${n}`}
                      aria-current={n === page ? 'page' : undefined}
                      className={`min-h-[44px] min-w-[44px] px-3 rounded-xl text-xs font-bold border transition-all ${
                        n === page
                          ? 'bg-accent-purple text-text-on-accent border-transparent shadow-lg'
                          : 'bg-white/5 border-white/10 text-text-secondary hover:text-text-primary hover:bg-white/10'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => goToPage(page + 1)}
                    disabled={page === totalPages}
                    aria-label="Next page"
                    className="min-h-[44px] px-4 rounded-xl text-xs font-bold border transition-all bg-white/5 border-white/10 text-text-secondary hover:text-text-primary hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/5 disabled:hover:text-text-secondary"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}

          {loading && <CustomLoader page="saved" />}
          {!loading && savedLeads.length === 0 && (
            <div className="p-12 text-center">
              <p className="text-text-secondary text-sm mb-4">No saved leads yet.</p>
              <Link href="/leads">
                <Button variant="primary" color="mint" size="md">
                  Go to Lead Feed
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Hover card: contact details revealed when hovering a lead's name */}
      {hoverCard &&
        (() => {
          const lead = savedLeads.find((l) => l.id === hoverCard.leadId)
          if (!lead) return null
          const revealed = Boolean(lead.isRevealed)
          const emailVisible = revealed && !!lead.email && !lead.email.includes('hidden')
          const phoneVisible = revealed && !!lead.phone
          const displayName =
            revealed && lead.name ? lead.name : lead.title || lead.category || 'Saved Lead'
          const role = Array.from(
            new Set([lead.role, lead.title].filter(Boolean) as string[]),
          ).join(' · ')
          const showPhoneRow = phoneVisible || lead.hasPhone

          return createPortal(
            <div
              role="tooltip"
              onMouseEnter={keepLeadHoverCardOpen}
              onMouseLeave={scheduleCloseLeadHoverCard}
              style={{ top: hoverCard.top, left: hoverCard.left, width: 300 }}
              className="fixed z-[60] rounded-2xl bg-surface-elevated/95 border border-white/10 shadow-2xl shadow-black/80 backdrop-blur-xl p-4 text-left"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-full border flex items-center justify-center text-11 font-bold overflow-hidden shrink-0 ${
                    revealed
                      ? 'bg-surface-elevated border-white/10 text-text-primary'
                      : 'bg-accent-purple/10 border-accent-purple/20 text-accent-purple'
                  }`}
                >
                  {revealed && lead.name ? (
                    lead.name.split(' ').map((n) => n[0]).join('')
                  ) : (
                    <LockClosedIcon className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-text-primary truncate">{displayName}</div>
                  <div className="text-[10px] text-text-secondary truncate">
                    {[role, lead.company].filter(Boolean).join(' @ ') ||
                      lead.category ||
                      'Saved lead'}
                  </div>
                </div>
              </div>

              <div className="h-px bg-white/[0.08] my-3" />

              <div className="space-y-2">
                <div className="flex items-start gap-2 text-xs">
                  <EnvelopeIcon className="w-3.5 h-3.5 text-text-secondary shrink-0 mt-0.5" />
                  <span className={emailVisible ? 'text-text-primary break-all' : 'text-text-secondary italic'}>
                    {emailVisible ? lead.email : 'Locked — reveal to view'}
                  </span>
                </div>
                {showPhoneRow && (
                  <div className="flex items-start gap-2 text-xs">
                    <PhoneIcon className="w-3.5 h-3.5 text-text-secondary shrink-0 mt-0.5" />
                    <span className={phoneVisible ? 'text-text-primary' : 'text-text-secondary italic'}>
                      {phoneVisible ? lead.phone : 'Locked — reveal to view'}
                    </span>
                  </div>
                )}
                {lead.company && (
                  <div className="flex items-start gap-2 text-xs">
                    <BuildingOffice2Icon className="w-3.5 h-3.5 text-text-secondary shrink-0 mt-0.5" />
                    <span className="text-text-primary truncate">{lead.company}</span>
                  </div>
                )}
                {lead.source && (
                  <div className="flex items-start gap-2 text-xs">
                    <GlobeAltIcon className="w-3.5 h-3.5 text-text-secondary shrink-0 mt-0.5" />
                    <span className="text-text-secondary truncate">Source: {lead.source}</span>
                  </div>
                )}
              </div>

              {lead.signalContext && (
                <p className="text-[10px] text-text-secondary leading-relaxed mt-2.5 line-clamp-2">
                  {lead.signalContext}
                </p>
              )}
              {!revealed && (
                <p className="text-[10px] text-accent-purple mt-2.5">
                  Reveal this lead to unlock full contact details.
                </p>
              )}

              <div className="h-px bg-white/[0.08] my-3" />
              <div className="flex items-center justify-between gap-2">
                <Badge size="sm" color={statusBadgeColor[lead.status] || 'mint'}>
                  {lead.status}
                </Badge>
                <Badge
                  size="sm"
                  color={lead.urgency === 'critical' || lead.urgency === 'high' ? 'mint' : 'purple'}
                >
                  {lead.urgency} urgency
                </Badge>
                {lead.replyProbability > 0 && (
                  <span className="text-xxs text-text-secondary">{lead.replyProbability}% reply</span>
                )}
              </div>
            </div>,
            document.body,
          )
        })()}

      {/* Lead detail drawer — same popup as the lead feed, opened by clicking a lead name */}
      <AnimatePresence>
        {selectedLead && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
          >
            <div
              onClick={closeLead}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, y: 36, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={{ type: 'spring', damping: 32, stiffness: 300 }}
              role="dialog"
              aria-modal="true"
              aria-label={`Lead details: ${selectedLead.title}`}
              className="relative h-[88dvh] w-full max-h-[88dvh] overflow-hidden rounded-t-3xl sm:h-[min(86vh,820px)] sm:max-h-[min(86vh,820px)] sm:w-[min(720px,100%)] sm:max-w-[720px] sm:rounded-[22px]"
            >
              <LeadDrawer
                lead={selectedLead}
                onClose={closeLead}
                onReveal={(name, email, phone, fullLead) => {
                  // Mirror the server: reveal sets isSaved + status 'saved'
                  // (see /api/leads/reveal), so the row keeps its stage accurate.
                  const revealed = {
                    isRevealed: true,
                    name,
                    email,
                    status: 'saved' as const,
                    isSaved: true,
                    ...(fullLead?.creditCost !== undefined ? { creditCost: fullLead.creditCost } : {}),
                  }
                  setSavedLeads((prev) =>
                    prev.map((l) =>
                      l.id === selectedLead.id ? { ...l, ...revealed, phone: phone ?? l.phone } : l,
                    ),
                  )
                  // Reveal spends credits server-side; persist only the result
                  // locally so the unlocked contact survives a backend hiccup.
                  const revealedLead: AppLead = {
                    ...selectedLead,
                    ...revealed,
                    phone: phone ?? selectedLead.phone,
                  }
                  void persistLeadMutation(selectedLead.id, revealedLead, 'reveal').then(() =>
                    confirmLeadMutation(selectedLead.id, null),
                  )
                  setDrawerLeadDetail((prev) =>
                    prev && prev.id === selectedLead.id
                      ? { ...prev, ...revealed, phone: phone ?? prev.phone }
                      : prev,
                  )
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <LeadDisputeModal
        open={Boolean(disputeLeadId)}
        leadId={disputeLeadId}
        onClose={() => setDisputeLeadId(null)}
      />
      {followUpModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setFollowUpModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#121416] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-text-primary">Set Follow-up Count</h3>
            <p className="text-xs text-text-secondary mt-1">
              Current count: <span className="text-text-primary font-semibold">{followUpModal.current}</span>
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const n = parseInt(followUpInput, 10)
                if (!isNaN(n) && n >= 0) {
                  handleSetFollowUpCount(followUpModal.id, n)
                }
                setFollowUpModal(null)
              }}
              className="mt-4 space-y-4"
            >
              <input
                type="number"
                min={0}
                autoFocus
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-text-primary focus:border-primary/60 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFollowUpModal(null)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/10 text-text-secondary hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-primary text-black hover:opacity-90"
                >
                  Save Count
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <CreditExhaustedModal />
    </main>
  )
}
