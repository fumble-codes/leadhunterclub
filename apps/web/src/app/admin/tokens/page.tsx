'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { getFirebaseToken } from '@/lib/firebase'
import {
  KeyIcon, PlusIcon, TrashIcon, ShieldCheckIcon, ShieldExclamationIcon,
  EyeIcon, EyeSlashIcon, CheckCircleIcon, ArrowPathIcon, Cog6ToothIcon,
  ExclamationTriangleIcon, XCircleIcon, ClockIcon, NoSymbolIcon,
} from '@heroicons/react/24/solid'
import { CustomLoader } from '@/components/ui/CustomLoader'
import { useToast } from '@/components/ui/Toast'
import { parseApifyTokens } from '@/lib/apify-token-parser'
import { ScraperKeyPoolManager, ScraperPoolKey } from '@/components/admin/ScraperKeyPoolManager'
import type { LastScrapeInfo } from '@/lib/external-api/client'
import { formatScrapeTiming, getScraperToolInfo } from '@/lib/scraper-tool'

interface ApifyKey {
  _id: string
  id: string
  key: string
  label: string | null
  is_active: boolean
  error_message?: string | null
  comments_used: number
  comments_limit: number
  comments_remaining: number
  assigned_worker: string | null
  usage?: {
    status?: string
    exhausted?: boolean
    used?: number
    limit?: number
    remaining?: number
    extra_note?: string | null
  } | null
  platform_usage?: {
    status?: string
    exhausted?: boolean
    used?: number
    limit?: number
    remaining?: number
    extra_note?: string | null
  } | null
}

interface AutomationSettings {
  auto_scrape_enabled: boolean
  auto_enrichment_enabled: boolean
  keep_alive_enabled: boolean
  keep_alive_configured: boolean
  scrape_interval_minutes: number
  keep_alive_interval_minutes: number
}

export default function AdminTokensPage() {
  type EngineTab = 'hunter_crawler' | 'apify' | 'scrapedog' | 'crawlbase' | 'scrapingbee' | 'zenrows' | 'zyte' | 'routing'
  const [activeEngineTab, setActiveEngineTab] = useState<EngineTab>('apify')

  const [tokens, setTokens] = useState<ApifyKey[]>([])
  const [revokedLog, setRevokedLog] = useState<Array<{ label: string; revokedAt: string }>>([])
  const [loading, setLoading] = useState(true)
  const [newKey, setNewKey] = useState('')
  const [newLabel, setNewLabel] = useState('')
  const [isAddingKey, setIsAddingKey] = useState(false)
  const [isBulkMode, setIsBulkMode] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [isBulkAdding, setIsBulkAdding] = useState(false)
  const [deletingKeyId, setDeletingKeyId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)
  const { addToast } = useToast()

  const [scrapedogKeys, setScrapedogKeys] = useState<ScraperPoolKey[]>([])
  const [crawlbaseKeys, setCrawlbaseKeys] = useState<ScraperPoolKey[]>([])
  const [scrapingbeeKeys, setScrapingbeeKeys] = useState<ScraperPoolKey[]>([])
  const [zenrowsKeys, setZenrowsKeys] = useState<ScraperPoolKey[]>([])
  const [zyteKeys, setZyteKeys] = useState<ScraperPoolKey[]>([])

  const [scrapedogLoading, setScrapedogLoading] = useState(false)
  const [crawlbaseLoading, setCrawlbaseLoading] = useState(false)
  const [scrapingbeeLoading, setScrapingbeeLoading] = useState(false)
  const [zenrowsLoading, setZenrowsLoading] = useState(false)
  const [zyteLoading, setZyteLoading] = useState(false)

  const [primaryEngine, setPrimaryEngine] = useState<string>('apify')
  const [fallbackEngines, setFallbackEngines] = useState<string[]>(['scrapingbee', 'zenrows', 'zyte', 'scrapedog', 'crawlbase'])
  const [isSavingRouting, setIsSavingRouting] = useState(false)
  const [pausedEngines, setPausedEngines] = useState<string[]>([])
  const [isTogglingEnginePause, setIsTogglingEnginePause] = useState<Record<string, boolean>>({})

  const [lastScrapeInfo, setLastScrapeInfo] = useState<LastScrapeInfo | null>(null)
  const [isRefreshingScrape, setIsRefreshingScrape] = useState(false)

  const [pausedEnrichment, setPausedEnrichment] = useState<string[]>([])
  const [isTogglingEnrichmentPause, setIsTogglingEnrichmentPause] = useState<Record<string, boolean>>({})

  const parsedPreview = useMemo(() => {
    return parseApifyTokens(bulkText)
  }, [bulkText])

  const [enrichmentKeys, setEnrichmentKeys] = useState<Record<string, { is_configured: boolean; value: string }>>({})
  const [automationSettings, setAutomationSettings] = useState<AutomationSettings | null>(null)
  const [automationLoading, setAutomationLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [showValues, setShowValues] = useState<Record<string, boolean>>({})

  const apiCall = useCallback(async (path: string, init?: RequestInit) => {
    const token = await getFirebaseToken()
    if (!token) throw new Error('Not authenticated')
    const res = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
        ...init?.headers,
      },
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(json?.message || `Request failed: ${res.status}`)
    return json
  }, [])

  const fetchTokens = useCallback(async () => {
    const token = await getFirebaseToken()
    if (!token) return
    try {
      const res = await fetch('/api/admin/apify-keys', { headers: { Authorization: `Bearer ${token}` } })
      const json = await res.json()
      const list = Array.isArray(json.data) ? [...json.data] : []
      list.sort((a: any, b: any) => Number(Boolean(b.is_active)) - Number(Boolean(a.is_active)))
      setTokens(list)
      setSelectedIds([])
      fetch('/api/admin/apify-keys/revoked-log', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((rj) => {
          if (Array.isArray(rj?.data)) setRevokedLog(rj.data)
        })
        .catch(() => {})
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }, [])

  const fetchScrapedogKeys = useCallback(async () => {
    setScrapedogLoading(true)
    try {
      const res = await apiCall('/api/admin/scraper-keys/scrapedog')
      setScrapedogKeys(res.data || [])
    } catch (e) {
      console.error('Failed to load Scrapingdog keys:', e)
    } finally {
      setScrapedogLoading(false)
    }
  }, [apiCall])

  const fetchCrawlbaseKeys = useCallback(async () => {
    setCrawlbaseLoading(true)
    try {
      const res = await apiCall('/api/admin/scraper-keys/crawlbase')
      setCrawlbaseKeys(res.data || [])
    } catch (e) {
      console.error('Failed to load Crawlbase keys:', e)
    } finally {
      setCrawlbaseLoading(false)
    }
  }, [apiCall])

  const fetchScrapingbeeKeys = useCallback(async () => {
    setScrapingbeeLoading(true)
    try {
      const res = await apiCall('/api/admin/scraper-keys/scrapingbee')
      setScrapingbeeKeys(res.data || [])
    } catch (e) {
      console.error('Failed to load ScrapingBee keys:', e)
    } finally {
      setScrapingbeeLoading(false)
    }
  }, [apiCall])

  const fetchZenrowsKeys = useCallback(async () => {
    setZenrowsLoading(true)
    try {
      const res = await apiCall('/api/admin/scraper-keys/zenrows')
      setZenrowsKeys(res.data || [])
    } catch (e) {
      console.error('Failed to load ZenRows keys:', e)
    } finally {
      setZenrowsLoading(false)
    }
  }, [apiCall])

  const fetchZyteKeys = useCallback(async () => {
    setZyteLoading(true)
    try {
      const res = await apiCall('/api/admin/scraper-keys/zyte')
      setZyteKeys(res.data || [])
    } catch (e) {
      console.error('Failed to load Zyte keys:', e)
    } finally {
      setZyteLoading(false)
    }
  }, [apiCall])

  const fetchScraperEngines = useCallback(async () => {
    try {
      const res = await apiCall('/api/admin/settings?service=scraper-engines')
      if (res?.data) {
        setPrimaryEngine(res.data.primaryEngine || res.data.primary_engine || 'apify')
        setFallbackEngines(res.data.fallbackEngines || res.data.fallback_engines || ['scrapingbee', 'zenrows', 'zyte', 'scrapedog', 'crawlbase'])
        setPausedEngines(res.data.pausedEngines || res.data.paused_engines || [])
        if (res.data.last_scrape) {
          setLastScrapeInfo(res.data.last_scrape)
        }
      }
    } catch (e) {
      console.error('Failed to load scraper engines:', e)
    }
  }, [apiCall])

  const fetchLastScrape = useCallback(async () => {
    setIsRefreshingScrape(true)
    try {
      const res = await apiCall('/api/admin/settings?service=last-scrape')
      if (res?.data) {
        setLastScrapeInfo(res.data)
      }
    } catch (e) {
      console.error('Failed to load last scrape status:', e)
    } finally {
      setIsRefreshingScrape(false)
    }
  }, [apiCall])

  const handleSaveRouting = async () => {
    setIsSavingRouting(true)
    try {
      await apiCall('/api/admin/settings?service=scraper-engines', {
        method: 'POST',
        body: JSON.stringify({
          primaryEngine,
          fallbackEngines,
          paused_engines: pausedEngines,
        }),
      })
      addToast({ type: 'success', message: 'Scraper engine routing saved successfully' })
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to save routing settings' })
    } finally {
      setIsSavingRouting(false)
    }
  }

  const handleQuickSwitchEngine = async (targetEngine: string) => {
    if (primaryEngine === targetEngine || isSavingRouting) return
    setIsSavingRouting(true)
    try {
      await apiCall('/api/admin/settings?service=scraper-engines', {
        method: 'POST',
        body: JSON.stringify({
          primaryEngine: targetEngine,
          primary_engine: targetEngine,
          fallbackEngines: fallbackEngines.filter((e) => e !== targetEngine),
          paused_engines: pausedEngines,
        }),
      })
      setPrimaryEngine(targetEngine)
      const name =
        targetEngine === 'hunter_crawler'
          ? 'HunterCrawler'
          : targetEngine === 'apify'
          ? 'Apify'
          : targetEngine.charAt(0).toUpperCase() + targetEngine.slice(1)
      addToast({ type: 'success', message: `Primary scraper engine flipped to ${name}!` })
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to switch scraper engine' })
    } finally {
      setIsSavingRouting(false)
    }
  }

  const handleToggleScraperPause = async (engine: string, paused?: boolean) => {
    setIsTogglingEnginePause(prev => ({ ...prev, [engine]: true }))
    try {
      const res = await apiCall('/api/admin/settings?service=toggle-scraper-pause', {
        method: 'POST',
        body: JSON.stringify({ engine, paused }),
      })
      if (res?.data?.paused_engines) {
        setPausedEngines(res.data.paused_engines)
      } else {
        setPausedEngines(prev => {
          const isPaused = prev.includes(engine)
          return isPaused ? prev.filter(e => e !== engine) : [...prev, engine]
        })
      }
      const isNowPaused = res?.data?.is_paused ?? !pausedEngines.includes(engine)
      addToast({
        type: isNowPaused ? 'info' : 'success',
        message: `${engine.toUpperCase()} scraping is now ${isNowPaused ? 'PAUSED' : 'ACTIVE'}`,
      })
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || `Failed to update ${engine} status` })
    } finally {
      setIsTogglingEnginePause(prev => ({ ...prev, [engine]: false }))
    }
  }

  const handleToggleEnrichmentPause = async (service: string) => {
    const providerKey = service.toLowerCase().replace(/[-_]/g, '')
    setIsTogglingEnrichmentPause(prev => ({ ...prev, [service]: true }))
    try {
      const res = await apiCall('/api/admin/settings?service=toggle-enrichment-pause', {
        method: 'POST',
        body: JSON.stringify({ provider: service }),
      })
      if (res?.data?.paused_providers) {
        setPausedEnrichment(res.data.paused_providers)
      } else {
        setPausedEnrichment(prev => {
          const isPaused = prev.map(p => p.toLowerCase().replace(/[-_]/g, '')).includes(providerKey)
          return isPaused
            ? prev.filter(p => p.toLowerCase().replace(/[-_]/g, '') !== providerKey)
            : [...prev, service]
        })
      }
      const isNowPaused = res?.data?.is_paused ?? !pausedEnrichment.map(p => p.toLowerCase().replace(/[-_]/g, '')).includes(providerKey)
      addToast({
        type: isNowPaused ? 'info' : 'success',
        message: `${service} enrichment is now ${isNowPaused ? 'PAUSED' : 'ACTIVE'}`,
      })
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || `Failed to update ${service} status` })
    } finally {
      setIsTogglingEnrichmentPause(prev => ({ ...prev, [service]: false }))
    }
  }

  const fetchEnrichmentKeys = useCallback(async () => {
    try {
      const [intel, compass, hunter, contactout, apollo, paused] = await Promise.all([
        apiCall('/api/admin/settings?service=openrouter'),
        apiCall('/api/admin/settings?service=contact-compass'),
        apiCall('/api/admin/settings?service=hunter'),
        apiCall('/api/admin/settings?service=contactout'),
        apiCall('/api/admin/settings?service=apollo'),
        apiCall('/api/admin/settings?service=enrichment-paused').catch(() => ({})),
      ])
      if (paused?.data?.paused_providers) {
        setPausedEnrichment(paused.data.paused_providers)
      }
      const d = (r: { data?: Record<string, unknown> }) => r?.data || {}
      const newStates = {
        'OpenRouter API Key': {
          is_configured: Boolean(d(intel).is_configured),
          value: (d(intel).api_key as string) || '',
        },
        'Contact Compass Token': {
          is_configured: Boolean(d(compass).is_configured),
          value: (d(compass).token as string) || '',
        },
        'Hunter.io API Key': {
          is_configured: Boolean(d(hunter).is_configured),
          value: (d(hunter).api_key as string) || '',
        },
        'ContactOut API Token': {
          is_configured: Boolean(d(contactout).is_configured),
          value: (d(contactout).token as string) || '',
        },
        'Apollo.io API Key': {
          is_configured: Boolean(d(apollo).is_configured),
          value: (d(apollo).api_key as string) || '',
        },
      }
      setEnrichmentKeys(newStates)
    } catch (error) {
      console.error('Failed to load enrichment keys:', error)
    }
  }, [apiCall])

  const fetchAutomationSettings = useCallback(async () => {
    setAutomationLoading(true)
    try {
      const res = await apiCall('/api/admin/settings?service=automation')
      if (res?.data) setAutomationSettings(res.data as AutomationSettings)
    } catch (error) {
      console.error('Failed to load automation settings:', error)
    } finally {
      setAutomationLoading(false)
    }
  }, [apiCall])

  useEffect(() => {
    fetchTokens()
    fetchScrapedogKeys()
    fetchCrawlbaseKeys()
    fetchScrapingbeeKeys()
    fetchZenrowsKeys()
    fetchZyteKeys()
    fetchScraperEngines()
    fetchEnrichmentKeys()
    fetchAutomationSettings()
  }, [
    fetchTokens,
    fetchScrapedogKeys,
    fetchCrawlbaseKeys,
    fetchScrapingbeeKeys,
    fetchZenrowsKeys,
    fetchZyteKeys,
    fetchScraperEngines,
    fetchEnrichmentKeys,
    fetchAutomationSettings,
  ])

  const addKey = async () => {
    const keyTrimmed = newKey.trim()
    if (!keyTrimmed) {
      addToast({ type: 'error', message: 'Please enter an Apify API key' })
      return
    }

    setIsAddingKey(true)
    try {
      const token = await getFirebaseToken()
      if (!token) {
        throw new Error('Not authenticated. Please log in as an administrator.')
      }

      const res = await fetch('/api/admin/apify-keys', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: keyTrimmed, label: newLabel.trim() || undefined }),
      })

      const json = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(json?.message || `Failed to add key (HTTP ${res.status})`)
      }

      setNewKey('')
      setNewLabel('')
      await fetchTokens()
      window.dispatchEvent(new CustomEvent('apify-keys-updated'))
      try {
        sessionStorage.removeItem('apify_exhausted_modal_dismissed')
      } catch {}
      addToast({ type: 'success', message: 'Apify key added successfully' })
    } catch (err: any) {
      const msg = err?.message || 'Failed to add Apify key'
      addToast({ type: 'error', message: msg })
      console.error('Failed to add Apify key:', err)
    } finally {
      setIsAddingKey(false)
    }
  }

  const handleKeyPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text')
    const detected = parseApifyTokens(pasted)
    if (detected.length > 1 || pasted.includes('\n') || /^[a-zA-Z0-9_\-\s]+:\s*apify_api_/i.test(pasted)) {
      e.preventDefault()
      setBulkText(pasted)
      setIsBulkMode(true)
      addToast({
        type: 'info',
        message: `Detected ${detected.length > 0 ? detected.length : 'bulk'} token(s). Switched to Bulk Add!`,
      })
    }
  }

  const handleBulkAdd = async () => {
    if (!bulkText.trim() || parsedPreview.length === 0) {
      addToast({ type: 'error', message: 'No valid Apify tokens detected in the text' })
      return
    }

    setIsBulkAdding(true)
    try {
      const token = await getFirebaseToken()
      if (!token) throw new Error('Not authenticated. Please log in as an administrator.')

      const res = await fetch('/api/admin/apify-keys/bulk', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: parsedPreview }),
      })
      const json = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(json.message || 'Failed to import tokens')
      }

      setBulkText('')
      setIsBulkMode(false)
      await fetchTokens()
      window.dispatchEvent(new CustomEvent('apify-keys-updated'))
      try {
        sessionStorage.removeItem('apify_exhausted_modal_dismissed')
      } catch {}

      if (json.errors && json.errors.length > 0) {
        json.errors.forEach((err: any) => {
          addToast({
            type: 'error',
            message: `Dropped ${err.label || err.key.slice(0, 15)}: ${err.error}`,
            duration: 8000,
          })
        })
      }

      if (json.addedCount > 0) {
        addToast({
          type: json.errorsCount > 0 ? 'info' : 'success',
          message: json.message || `Successfully added ${json.addedCount} Apify keys!`,
        })
      } else if (json.errorsCount > 0) {
        addToast({
          type: 'error',
          message: json.message || `All ${json.errorsCount} token(s) were invalid and dropped.`,
        })
      }
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to bulk import Apify keys' })
    } finally {
      setIsBulkAdding(false)
    }
  }

  const deleteKey = async (id: string) => {
    setDeletingKeyId(id)
    try {
      const token = await getFirebaseToken()
      if (!token) {
        throw new Error('Not authenticated as an administrator')
      }

      const res = await fetch(`/api/admin/apify-keys/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      const json = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(json?.message || `Failed to delete key (HTTP ${res.status})`)
      }

      await fetchTokens()
      window.dispatchEvent(new CustomEvent('apify-keys-updated'))
      addToast({ type: 'success', message: 'Apify key removed successfully' })
    } catch (err: any) {
      const msg = err?.message || 'Failed to delete Apify key'
      addToast({ type: 'error', message: msg })
      console.error('Failed to delete Apify key:', err)
    } finally {
      setDeletingKeyId(null)
    }
  }

  const handleBulkDelete = async (deleteAll = false) => {
    const idsToDelete = deleteAll ? tokens.map((k) => k._id || k.id).filter(Boolean) : selectedIds
    if (idsToDelete.length === 0) return

    const count = idsToDelete.length
    const confirmMsg = deleteAll
      ? `Are you sure you want to delete ALL ${count} Apify key${count > 1 ? 's' : ''}? This cannot be undone.`
      : `Are you sure you want to delete ${count} selected Apify key${count > 1 ? 's' : ''}?`

    if (!window.confirm(confirmMsg)) return

    setIsBulkDeleting(true)
    try {
      const token = await getFirebaseToken()
      if (!token) throw new Error('Not authenticated as an administrator')

      const res = await fetch('/api/admin/apify-keys/bulk', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(deleteAll ? { all: true } : { ids: idsToDelete }),
      })

      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json?.message || `Failed to delete keys (HTTP ${res.status})`)
      }

      setSelectedIds([])
      await fetchTokens()
      window.dispatchEvent(new CustomEvent('apify-keys-updated'))
      addToast({ type: 'success', message: `Successfully deleted ${count} Apify key${count > 1 ? 's' : ''}` })
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to bulk delete keys' })
    } finally {
      setIsBulkDeleting(false)
    }
  }

  const handleEnrichmentSave = async (service: string, label: string, value: string) => {
    if (!value?.trim()) {
      addToast({ type: 'error', message: 'Please enter a value' })
      return
    }
    // Real backend payloads: token-based services vs api_key-based services.
    const body =
      service === 'hunter' || service === 'apollo' || service === 'openrouter'
        ? { api_key: value.trim() }
        : { token: value.trim() }
    setSaving(label)
    try {
      await apiCall(`/api/admin/settings?service=${service}`, { method: 'POST', body: JSON.stringify(body) })
      addToast({ type: 'success', message: `${label} updated successfully` })
      const fresh = await apiCall(`/api/admin/settings?service=${service}`)
      const data = fresh?.data || {}
      setEnrichmentKeys(prev => ({
        ...prev,
        [label]: {
          is_configured: Boolean(data.is_configured),
          value: value.trim(),
        },
      }))
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to update setting'
      addToast({ type: 'error', message: msg })
    } finally {
      setSaving(null)
    }
  }

  const handleAutomationSave = async (key: 'auto_scrape_enabled' | 'auto_enrichment_enabled' | 'keep_alive_enabled') => {
    if (!automationSettings) return
    const newValue = !automationSettings[key]
    setSaving(key)
    try {
      const res = await apiCall('/api/admin/settings?service=automation', {
        method: 'POST',
        body: JSON.stringify({ [key]: newValue }),
      })
      if (res?.data) setAutomationSettings(res.data as AutomationSettings)
      addToast({ type: 'success', message: 'Automation setting updated' })
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to update setting'
      addToast({ type: 'error', message: msg })
    } finally {
      setSaving(null)
    }
  }

  const enrichmentFields = [
    {
      service: 'openrouter',
      label: 'OpenRouter API Key',
      description: 'Used for AI intelligence reports and lead enrichment. Editable from this page.',
      placeholder: 'sk-or-v1-...',
      icon: Cog6ToothIcon,
    },
    {
      service: 'contact-compass',
      label: 'Contact Compass Token',
      description: 'Primary email finder service. Used for discovering contact emails from LinkedIn profiles.',
      placeholder: 'cc_...',
      icon: KeyIcon,
    },
    {
      service: 'hunter',
      label: 'Hunter.io API Key',
      description: 'Email verification and domain search service. Used to verify discovered email addresses.',
      placeholder: 'hunter_...',
      icon: ShieldCheckIcon,
    },
    {
      service: 'contactout',
      label: 'ContactOut API Token',
      description: 'Additional contact discovery service for emails and phone numbers.',
      placeholder: 'co_...',
      icon: KeyIcon,
    },
    {
      service: 'apollo',
      label: 'Apollo.io API Key',
      description: 'B2B contact and company database. Used for enrichment and lead discovery.',
      placeholder: 'apollo_...',
      icon: KeyIcon,
    },
  ]

  const automationItems = [
    {
      key: 'auto_scrape_enabled' as const,
      label: 'Auto Scrape (Every 30 min)',
      description: 'Automatically enqueue scraping jobs for all active keywords and watchlist targets every 30 minutes',
      icon: ArrowPathIcon,
    },
    {
      key: 'auto_enrichment_enabled' as const,
      label: 'Auto Enrichment',
      description: 'Automatically find contact details when a lead is marked relevant',
      icon: KeyIcon,
    },
    {
      key: 'keep_alive_enabled' as const,
      label: 'Keep Services Awake (Every 10 min)',
      description: 'Ping Render services (API, Frontend, AI) every 10 minutes to prevent idle sleep on free tier',
      icon: ShieldCheckIcon,
    },
  ]

  return (
    <div>
      {revokedLog.length > 0 && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          <span>
            Revoked &amp; auto-deleted tokens:{' '}
            <strong className="font-semibold text-white">
              {revokedLog.map((r) => r.label).join(', ')}
            </strong>{' '}
            (remaining tokens renumbered sequentially).
          </span>
          <button
            type="button"
            onClick={async () => {
              const token = await getFirebaseToken()
              if (!token) return
              await fetch('/api/admin/apify-keys/revoked-log', {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
              }).catch(() => {})
              setRevokedLog([])
            }}
            className="shrink-0 rounded-lg border border-red-400/30 px-2.5 py-1 text-[11px] font-medium hover:bg-red-500/20"
          >
            Dismiss
          </button>
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-8">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary tracking-tight">API Keys & Tokens</h1>
          <p className="text-sm text-text-secondary mt-1">Manage scraping and enrichment service credentials</p>
        </div>

        {/* Real-time Last Scrape Timing Card */}
        {(() => {
          const timing = formatScrapeTiming(lastScrapeInfo?.last_scraped_at)
          const tool = getScraperToolInfo({
            scraper_engine: lastScrapeInfo?.last_engine || 'apify',
          })
          return (
            <div className="flex flex-wrap items-center gap-3 max-w-full bg-surface/60 backdrop-blur-xl border border-white/[0.08] px-4 py-3 rounded-2xl shadow-lg shadow-black/20 self-start sm:self-auto">
              <div className="w-9 h-9 rounded-xl bg-accent-mint/10 border border-accent-mint/20 flex items-center justify-center shrink-0">
                <ClockIcon className="w-5 h-5 text-accent-mint" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    Last Scrape Performed
                  </span>
                  {timing.isRecent && (
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-sm font-bold text-white tracking-tight" title={lastScrapeInfo?.last_scraped_at || ''}>
                    {timing.relative}
                  </span>
                  <span className="text-xs text-text-secondary">
                    • {timing.formatted}
                  </span>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${tool.badgeClass}`}>
                    <span>{tool.icon}</span>
                    <span>{tool.name}</span>
                  </span>
                  {lastScrapeInfo?.last_platform && (
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-white/5 text-text-secondary border border-white/5">
                      {lastScrapeInfo.last_platform}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={fetchLastScrape}
                disabled={isRefreshingScrape}
                title="Refresh scrape timing"
                className="ml-2 p-2.5 sm:p-2 rounded-xl text-text-secondary hover:text-white hover:bg-white/5 border border-transparent hover:border-white/10 transition-all"
              >
                <ArrowPathIcon className={`w-4 h-4 ${isRefreshingScrape ? 'animate-spin text-accent-mint' : ''}`} />
              </button>
            </div>
          )
        })()}
      </div>

      {loading ? (
        <CustomLoader page="admin" />
      ) : (
        <div className="space-y-6">
          {/* Quick Primary Engine Flip Switch */}
          <div className="bg-surface/60 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 sm:gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-accent-mint/10 border border-accent-mint/25 flex items-center justify-center shrink-0 text-2xl shadow-inner shadow-accent-mint/10">
                  {primaryEngine === 'hunter_crawler' ? '🎯' : primaryEngine === 'apify' ? '⚡' : '🌐'}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] uppercase tracking-wider font-bold text-text-secondary">
                      Active Primary Scraper Engine
                    </span>
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-base font-bold text-white tracking-tight">
                      {primaryEngine === 'hunter_crawler'
                        ? 'HunterCrawler'
                        : primaryEngine === 'apify'
                        ? 'Apify Cloud Actors'
                        : primaryEngine.charAt(0).toUpperCase() + primaryEngine.slice(1)}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-md bg-accent-mint/10 text-accent-mint border border-accent-mint/20 font-medium">
                      {primaryEngine === 'hunter_crawler' ? 'Local / Playwright' : 'Cloud API'}
                    </span>
                    <span className="text-xs text-text-secondary hidden sm:inline">
                      • {primaryEngine === 'hunter_crawler'
                        ? 'Scrapes directly using local session and proxy (bypasses Apify tokens)'
                        : 'Scrapes cloud-side with zero login, zero checkpoints, zero IP blocks'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Instant 1-Click Flip Toggle */}
              <div className="flex items-center gap-2.5 self-start lg:self-auto flex-wrap">
                <div className="flex items-center p-1 bg-surface-elevated/90 border border-white/10 rounded-xl shadow-inner">
                  <button
                    type="button"
                    disabled={isSavingRouting}
                    onClick={() => handleQuickSwitchEngine('hunter_crawler')}
                    className={`flex items-center gap-1.5 h-10 sm:h-auto px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      primaryEngine === 'hunter_crawler'
                        ? 'bg-accent-mint text-black shadow-md shadow-accent-mint/25 scale-[1.02]'
                        : 'text-text-secondary hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>🎯</span>
                    <span>HunterCrawler</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSavingRouting}
                    onClick={() => handleQuickSwitchEngine('apify')}
                    className={`flex items-center gap-1.5 h-10 sm:h-auto px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      primaryEngine === 'apify'
                        ? 'bg-accent-mint text-black shadow-md shadow-accent-mint/25 scale-[1.02]'
                        : 'text-text-secondary hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>⚡</span>
                    <span>Apify</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                      primaryEngine === 'apify' ? 'bg-black/20 text-black' : 'bg-white/10 text-text-secondary'
                    }`}>
                      {tokens.filter(k => !k.error_message && !(k as any).is_exhausted && k.is_active).length}
                    </span>
                  </button>
                </div>

                {/* Flip Switch Button */}
                <button
                  type="button"
                  disabled={isSavingRouting}
                  onClick={() => handleQuickSwitchEngine(primaryEngine === 'hunter_crawler' ? 'apify' : 'hunter_crawler')}
                  title={`Flip to ${primaryEngine === 'hunter_crawler' ? 'Apify' : 'HunterCrawler'}`}
                  className="flex items-center gap-1.5 h-10 sm:h-auto px-3 py-2 rounded-xl bg-surface-elevated/90 border border-white/10 hover:border-accent-mint/50 text-xs font-semibold text-text-secondary hover:text-white transition-all shadow-md group"
                >
                  <ArrowPathIcon className={`w-3.5 h-3.5 text-accent-mint transition-transform duration-300 ${isSavingRouting ? 'animate-spin' : 'group-hover:rotate-180'}`} />
                  <span>Flip</span>
                </button>

                {/* Provider Selector Dropdown */}
                <select
                  value={primaryEngine}
                  disabled={isSavingRouting}
                  onChange={(e) => handleQuickSwitchEngine(e.target.value)}
                  className="bg-surface-elevated/90 border border-white/10 text-xs text-text-secondary hover:text-white rounded-xl px-3 py-2 h-10 sm:h-auto outline-none focus:border-accent-mint transition-all cursor-pointer shadow-md min-w-0 max-w-full"
                >
                  <option value="hunter_crawler">🎯 HunterCrawler (Local)</option>
                  <option value="apify">⚡ Apify ({tokens.filter(k => !k.error_message && !(k as any).is_exhausted && k.is_active).length} active)</option>
                  <option value="scrapedog">🐶 Scrapingdog</option>
                  <option value="crawlbase">🕷️ Crawlbase</option>
                  <option value="scrapingbee">🐝 ScrapingBee</option>
                  <option value="zenrows">🛡️ ZenRows</option>
                  <option value="zyte">⚡ Zyte API</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-surface/40 backdrop-blur-xl border border-white/[0.06] rounded-2xl p-4 sm:p-6">
            {/* Scraper Engine Selection Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-4 mb-6">
              <button
                type="button"
                onClick={() => setActiveEngineTab('hunter_crawler')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all h-10 sm:h-auto ${
                  activeEngineTab === 'hunter_crawler'
                    ? 'bg-accent-mint text-black font-bold shadow-md shadow-accent-mint/20'
                    : 'bg-surface-elevated/60 text-text-secondary hover:text-white hover:bg-surface-elevated border border-white/5'
                }`}
              >
                <span>🎯 HunterCrawler</span>
                {primaryEngine === 'hunter_crawler' ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    Primary
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-white/10 text-text-secondary">
                    Local
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveEngineTab('apify')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all h-10 sm:h-auto ${
                  activeEngineTab === 'apify'
                    ? 'bg-accent-mint text-black font-bold shadow-md shadow-accent-mint/20'
                    : 'bg-surface-elevated/60 text-text-secondary hover:text-white hover:bg-surface-elevated border border-white/5'
                }`}
              >
                <span>Apify</span>
                {pausedEngines.includes('apify') ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Paused
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] ${activeEngineTab === 'apify' ? 'bg-black/20 text-black font-bold' : 'bg-white/10 text-text-secondary'}`}>
                    {tokens.filter(k => !k.error_message && !(k as any).is_exhausted && k.is_active).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveEngineTab('scrapedog')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all h-10 sm:h-auto ${
                  activeEngineTab === 'scrapedog'
                    ? 'bg-accent-mint text-black font-bold shadow-md shadow-accent-mint/20'
                    : 'bg-surface-elevated/60 text-text-secondary hover:text-white hover:bg-surface-elevated border border-white/5'
                }`}
              >
                <span>🐶 Scrapingdog</span>
                {pausedEngines.includes('scrapedog') ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Paused
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] ${activeEngineTab === 'scrapedog' ? 'bg-black/20 text-black font-bold' : 'bg-white/10 text-text-secondary'}`}>
                    {scrapedogKeys.filter(k => k.is_active && !k.is_exhausted && !k.error_message).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveEngineTab('crawlbase')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all h-10 sm:h-auto ${
                  activeEngineTab === 'crawlbase'
                    ? 'bg-accent-mint text-black font-bold shadow-md shadow-accent-mint/20'
                    : 'bg-surface-elevated/60 text-text-secondary hover:text-white hover:bg-surface-elevated border border-white/5'
                }`}
              >
                <span>🕷️ Crawlbase</span>
                {pausedEngines.includes('crawlbase') ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Paused
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] ${activeEngineTab === 'crawlbase' ? 'bg-black/20 text-black font-bold' : 'bg-white/10 text-text-secondary'}`}>
                    {crawlbaseKeys.filter(k => k.is_active && !k.is_exhausted && !k.error_message).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveEngineTab('scrapingbee')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all h-10 sm:h-auto ${
                  activeEngineTab === 'scrapingbee'
                    ? 'bg-accent-mint text-black font-bold shadow-md shadow-accent-mint/20'
                    : 'bg-surface-elevated/60 text-text-secondary hover:text-white hover:bg-surface-elevated border border-white/5'
                }`}
              >
                <span>🐝 ScrapingBee</span>
                {pausedEngines.includes('scrapingbee') ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Paused
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] ${activeEngineTab === 'scrapingbee' ? 'bg-black/20 text-black font-bold' : 'bg-white/10 text-text-secondary'}`}>
                    {scrapingbeeKeys.filter(k => k.is_active && !k.is_exhausted && !k.error_message).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveEngineTab('zenrows')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all h-10 sm:h-auto ${
                  activeEngineTab === 'zenrows'
                    ? 'bg-accent-mint text-black font-bold shadow-md shadow-accent-mint/20'
                    : 'bg-surface-elevated/60 text-text-secondary hover:text-white hover:bg-surface-elevated border border-white/5'
                }`}
              >
                <span>🛡️ ZenRows</span>
                {pausedEngines.includes('zenrows') ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Paused
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] ${activeEngineTab === 'zenrows' ? 'bg-black/20 text-black font-bold' : 'bg-white/10 text-text-secondary'}`}>
                    {zenrowsKeys.filter(k => k.is_active && !k.is_exhausted && !k.error_message).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveEngineTab('zyte')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all h-10 sm:h-auto ${
                  activeEngineTab === 'zyte'
                    ? 'bg-accent-mint text-black font-bold shadow-md shadow-accent-mint/20'
                    : 'bg-surface-elevated/60 text-text-secondary hover:text-white hover:bg-surface-elevated border border-white/5'
                }`}
              >
                <span>⚡ Zyte API</span>
                {pausedEngines.includes('zyte') ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Paused
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] ${activeEngineTab === 'zyte' ? 'bg-black/20 text-black font-bold' : 'bg-white/10 text-text-secondary'}`}>
                    {zyteKeys.filter(k => k.is_active && !k.is_exhausted && !k.error_message).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveEngineTab('routing')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ml-auto h-10 sm:h-auto ${
                  activeEngineTab === 'routing'
                    ? 'bg-accent-mint text-black font-bold shadow-md shadow-accent-mint/20'
                    : 'bg-surface-elevated/60 text-text-secondary hover:text-white hover:bg-surface-elevated border border-white/5'
                }`}
              >
                <Cog6ToothIcon className="w-3.5 h-3.5" />
                <span>Failover Routing</span>
              </button>
            </div>

            {activeEngineTab === 'hunter_crawler' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-text-primary flex items-center gap-2">
                      <span className="text-xl">🎯</span>
                      <span>HunterCrawler Engine</span>
                      {primaryEngine === 'hunter_crawler' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          Active Primary Engine
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-text-secondary border border-white/10">
                          Secondary / Standby
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-text-secondary mt-1">
                      Direct browser crawler using Playwright, local Brave/Chromium session, and residential proxy rotation.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {primaryEngine !== 'hunter_crawler' ? (
                      <button
                        type="button"
                        disabled={isSavingRouting}
                        onClick={() => handleQuickSwitchEngine('hunter_crawler')}
                        className="flex items-center gap-1.5 h-10 sm:h-auto px-4 py-2 rounded-xl text-xs font-bold bg-accent-mint hover:bg-accent-mint/90 text-black shadow-md shadow-accent-mint/20 transition-all"
                      >
                        <span>🎯 Set as Primary Engine</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSavingRouting}
                        onClick={() => handleQuickSwitchEngine('apify')}
                        className="flex items-center gap-1.5 h-10 sm:h-auto px-4 py-2 rounded-xl text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-all"
                      >
                        <span>⚡ Switch to Apify Cloud</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Status Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-surface-elevated/40 border border-white/5 space-y-1">
                    <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Engine Mode</div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <span>Direct Playwright Browser</span>
                    </div>
                    <p className="text-[11px] text-text-secondary">Scrapes full post permalinks, real SDR author data & comment timestamps.</p>
                  </div>

                  <div className="p-4 rounded-xl bg-surface-elevated/40 border border-white/5 space-y-1">
                    <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Residential Proxy</div>
                    <div className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span>Webshare Rotating (p.webshare.io)</span>
                    </div>
                    <p className="text-[11px] text-text-secondary">Protects direct IP during high-frequency watchlist crawls.</p>
                  </div>

                  <div className="p-4 rounded-xl bg-surface-elevated/40 border border-white/5 space-y-1">
                    <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Watchlist Coverage</div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <span>35 Creator & Decision-Maker Profiles</span>
                    </div>
                    <p className="text-[11px] text-text-secondary">Monitors public discussion & buyer request activity.</p>
                  </div>
                </div>

                {/* Operational Commands & Triggering */}
                <div className="p-4 sm:p-5 rounded-2xl bg-surface-elevated/30 border border-white/[0.08] space-y-3">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">Operational Commands & Triggering</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                      <div className="text-xs font-mono text-accent-mint mb-1">npm run scrape:local</div>
                      <p className="text-[11px] text-text-secondary">Runs local crawler across all 35 watchlist targets and saves fresh leads into database.</p>
                    </div>
                    <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                      <div className="text-xs font-mono text-accent-mint mb-1">npm run login:local</div>
                      <p className="text-[11px] text-text-secondary">Opens persistent browser session for manual 2FA / checkpoint renewal if needed.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeEngineTab === 'apify' && (
              <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                    <KeyIcon className="w-4 h-4 text-accent-mint" />Apify API Keys
                  </h2>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 text-text-secondary border border-white/5">
                    {tokens.length} Active
                  </span>
                  {pausedEngines.includes('apify') ? (
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                      PAUSED
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Running
                    </span>
                  )}
                  {/* Apify Last Scrape Badge */}
                  {(() => {
                    const apifyLast = lastScrapeInfo?.engines?.apify?.last_scraped_at || (lastScrapeInfo?.last_engine === 'apify' ? lastScrapeInfo.last_scraped_at : null)
                    const timing = formatScrapeTiming(apifyLast)
                    return (
                      <span
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/5 text-text-secondary border border-white/5 flex items-center gap-1"
                        title={apifyLast ? `Last Apify scrape: ${timing.formatted} (${timing.relative})` : 'No Apify scrapes recorded'}
                      >
                        <ClockIcon className="w-3 h-3 text-amber-400" />
                        <span>Last run: <strong className="text-white font-semibold">{timing.relative}</strong></span>
                      </span>
                    )
                  })()}
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                <button
                  type="button"
                  disabled={isTogglingEnginePause['apify']}
                  onClick={() => handleToggleScraperPause('apify', !pausedEngines.includes('apify'))}
                  className={`h-10 sm:h-auto px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                    pausedEngines.includes('apify')
                      ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/40'
                  }`}
                >
                  <span>{pausedEngines.includes('apify') ? '▶️' : '⏸️'}</span>
                  <span>{pausedEngines.includes('apify') ? 'Resume Apify' : 'Pause Apify'}</span>
                </button>

                <button
                  onClick={() => setIsBulkMode(!isBulkMode)}
                  className={`h-10 sm:h-auto px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm ${
                    isBulkMode
                      ? 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                      : 'bg-accent-mint text-black hover:bg-accent-mint/90'
                  }`}
                >
                  {isBulkMode ? (
                    <>
                      <KeyIcon className="w-3.5 h-3.5" />
                      <span>Single Key</span>
                    </>
                  ) : (
                    <>
                      <span>⚡</span>
                      <span>Bulk Add Keys</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {pausedEngines.includes('apify') && (
              <div className="p-3.5 mb-5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex flex-wrap items-start gap-2.5">
                <span className="text-base">⏸️</span>
                <div className="min-w-0">
                  <span className="font-bold">Apify scraper engine is currently paused.</span>
                  <span className="text-amber-300/80 ml-1.5">
                    Keyword scrapes and profile monitoring will bypass Apify and failover to active engines (Scrapingdog / Crawlbase) or wait until resumed.
                  </span>
                </div>
              </div>
            )}

            {/* Mode Switcher Tabs */}
            <div className="flex flex-wrap items-center gap-2 mb-4 p-1 bg-surface-elevated/70 border border-white/5 rounded-xl w-full sm:w-fit max-w-full">
              <button
                type="button"
                onClick={() => setIsBulkMode(false)}
                className={`flex items-center gap-2 h-10 sm:h-auto px-3.5 py-1.5 rounded-lg text-xs transition-all ${
                  !isBulkMode
                    ? 'bg-accent-mint text-black font-bold shadow-sm'
                    : 'text-text-secondary hover:text-white font-medium'
                }`}
              >
                <KeyIcon className="w-3.5 h-3.5" />
                <span>Single Key</span>
              </button>
              <button
                type="button"
                onClick={() => setIsBulkMode(true)}
                className={`flex items-center gap-2 h-10 sm:h-auto px-3.5 py-1.5 rounded-lg text-xs transition-all ${
                  isBulkMode
                    ? 'bg-accent-mint text-black font-bold shadow-sm'
                    : 'text-text-secondary hover:text-white font-medium'
                }`}
              >
                <span>⚡</span>
                <span>Bulk Add (Paste List / Message)</span>
              </button>
            </div>

            {isBulkMode ? (
              <div className="mb-6 p-4 rounded-xl bg-surface-elevated/60 border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-text-primary flex flex-wrap items-center gap-2">
                    <span>Paste Tokens / Message</span>
                    <span className="text-[10px] text-text-secondary font-normal">
                      (Supports format: <code className="text-accent-mint">T1: apify_api_...</code> or one token per line)
                    </span>
                  </label>
                  {parsedPreview.length > 0 && (
                    <span className="text-[11px] font-semibold text-accent-mint bg-accent-mint/10 border border-accent-mint/20 px-2.5 py-0.5 rounded-full">
                      {parsedPreview.length} token{parsedPreview.length > 1 ? 's' : ''} detected
                    </span>
                  )}
                </div>

                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`T1: apify_api_sampleKey123AbcDef\nt2: apify_api_sampleKey456GhiJkl\nt3: apify_api_sampleKey789MnoPqr`}
                  rows={5}
                  className="w-full bg-surface border border-white/10 text-white font-mono text-xs rounded-xl outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all p-3 resize-y placeholder:text-zinc-600"
                />

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
                  <div className="text-[11px] text-text-secondary">
                    {parsedPreview.length > 0 ? (
                      <span>
                        Labels auto-detected:{' '}
                        <span className="text-white font-medium">
                          {parsedPreview.map((p) => p.label).slice(0, 4).join(', ')}
                          {parsedPreview.length > 4 ? ` (+${parsedPreview.length - 4} more)` : ''}
                        </span>
                      </span>
                    ) : (
                      <span>Paste your token list or message above to preview</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                    <button
                      onClick={() => {
                        setBulkText('')
                        setIsBulkMode(false)
                      }}
                      className="h-10 sm:h-auto px-3.5 py-2 rounded-xl text-xs font-medium text-text-secondary hover:text-white transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleBulkAdd}
                      disabled={isBulkAdding || parsedPreview.length === 0}
                      className="h-10 sm:h-auto px-5 py-2 rounded-xl bg-accent-mint text-black text-xs font-bold hover:bg-accent-mint/90 transition-all disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-accent-mint/10"
                    >
                      {isBulkAdding ? (
                        <>
                          <ArrowPathIcon className="w-4 h-4 animate-spin" />
                          <span>Verifying & Adding...</span>
                        </>
                      ) : (
                        <>
                          <PlusIcon className="w-4 h-4" />
                          <span>Add All {parsedPreview.length > 0 ? `(${parsedPreview.length})` : ''} Tokens</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mb-6 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex-1 min-w-0">
                    <label className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider mb-1 block">API Key</label>
                    <input
                      value={newKey}
                      onChange={e => setNewKey(e.target.value)}
                      onPaste={handleKeyPaste}
                      placeholder="apify_api_... (or paste multi-key message)"
                      className="w-full bg-surface-elevated border border-white/5 text-white rounded-xl outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all px-4 py-2.5 text-sm"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <label className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider mb-1 block">Label</label>
                    <input
                      value={newLabel}
                      onChange={e => setNewLabel(e.target.value)}
                      placeholder="My Key"
                      className="w-full bg-surface-elevated border border-white/5 text-white rounded-xl outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all px-4 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    onClick={addKey}
                    disabled={!newKey.trim() || isAddingKey}
                    className="h-11 sm:h-auto w-full sm:w-auto px-5 py-2.5 rounded-xl bg-accent-mint text-white text-sm font-medium hover:bg-accent-mint/90 transition-all disabled:opacity-50 flex items-center justify-center min-w-[48px] shrink-0"
                    title="Add Apify Key"
                  >
                    {isAddingKey ? (
                      <ArrowPathIcon className="w-4 h-4 animate-spin" />
                    ) : (
                      <PlusIcon className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => setIsBulkMode(true)}
                    className="text-[11px] text-text-secondary hover:text-accent-mint transition-colors flex items-center gap-1.5"
                  >
                    <span>⚡ Have multiple tokens or a message list? Click to Bulk Add</span>
                  </button>
                </div>
              </div>
            )}

            {tokens.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-surface-elevated/40 border border-white/[0.06] rounded-xl mb-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-text-secondary hover:text-white transition-colors">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === tokens.length && tokens.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(tokens.map((k) => k._id || k.id).filter(Boolean))
                        } else {
                          setSelectedIds([])
                        }
                      }}
                      className="w-4 h-4 rounded border-white/20 bg-surface text-accent-mint focus:ring-accent-mint/30 focus:ring-offset-0 cursor-pointer accent-emerald-500"
                    />
                    <span>Select All ({tokens.length})</span>
                  </label>

                  {/* Summary badges */}
                  {(() => {
                    const isKeyInvalid = (k: any) => Boolean(k.error_message) && !k.error_message?.toLowerCase().includes('spend exhausted')
                    const isKeyExhausted = (k: any) => !isKeyInvalid(k) && (Boolean(k.is_exhausted) || Boolean(k.error_message?.toLowerCase().includes('spend exhausted')) || !k.is_active)
                    const activeKeys = tokens.filter(k => !isKeyInvalid(k) && !isKeyExhausted(k) && k.is_active)
                    const activeCount = activeKeys.length
                    const exhaustedCount = tokens.filter(isKeyExhausted).length
                    const invalidCount = tokens.filter(isKeyInvalid).length
                    const hasUsageData = activeKeys.some(k => k.platform_usage && typeof k.platform_usage.used === 'number')
                    const totalRemainingUsd = activeKeys.reduce((sum, k) => {
                      if (!k.platform_usage || typeof k.platform_usage.used !== 'number') return sum
                      const rem = k.platform_usage.remaining ?? Math.max(0, (k.platform_usage.limit ?? 5) - k.platform_usage.used)
                      return sum + Number(rem)
                    }, 0)
                    const DAILY_BURN_USD = 16.3
                    const MAX_CYCLE_USD = 1.48
                    const hoursLeft = (totalRemainingUsd / DAILY_BURN_USD) * 24
                    const minCyclesLeft = Math.floor(totalRemainingUsd / MAX_CYCLE_USD)
                    const timeLeftLabel =
                      hoursLeft < 1
                        ? '<1h'
                        : hoursLeft < 24
                          ? `~${Math.round(hoursLeft)}h`
                          : `~${(hoursLeft / 24).toFixed(1)}d`

                    return (
                      <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-medium">
                          {activeCount} Active
                        </span>
                        {hasUsageData && (
                          <span
                            title={`Estimated at ~$${DAILY_BURN_USD.toFixed(2)}/day avg burn · minimum cycles at $${MAX_CYCLE_USD.toFixed(2)}/cycle peak cost`}
                            className={`px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1 ${
                              hoursLeft < 24
                                ? 'bg-red-500/15 border border-red-500/30 text-red-300'
                                : 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                            }`}
                          >
                            <span>Runtime Left:</span>
                            <span className="font-mono">${totalRemainingUsd.toFixed(2)}</span>
                            <span className="opacity-80">({timeLeftLabel} · {minCyclesLeft}+ cycles)</span>
                          </span>
                        )}
                        {exhaustedCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold flex items-center gap-1">
                            <ExclamationTriangleIcon className="w-3 h-3" />
                            {exhaustedCount} Quota Exhausted ($5 limit)
                          </span>
                        )}
                        {invalidCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 font-semibold flex items-center gap-1">
                            <XCircleIcon className="w-3 h-3" />
                            {invalidCount} Invalid / 401 on Apify
                          </span>
                        )}
                      </div>
                    )
                  })()}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {(() => {
                    const isKeyInvalid = (k: any) => Boolean(k.error_message) && !k.error_message?.toLowerCase().includes('spend exhausted')
                    const isKeyExhausted = (k: any) => !isKeyInvalid(k) && (Boolean(k.is_exhausted) || Boolean(k.error_message?.toLowerCase().includes('spend exhausted')) || !k.is_active)
                    const invalidCount = tokens.filter(isKeyInvalid).length
                    const exhaustedCount = tokens.filter(isKeyExhausted).length

                    return (
                      <>
                        {invalidCount > 0 && selectedIds.length === 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const invalidIds = tokens.filter(isKeyInvalid).map(k => k._id || k.id).filter(Boolean)
                              setSelectedIds(invalidIds)
                            }}
                            className="h-10 sm:h-auto px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-[11px] font-semibold transition-all"
                          >
                            Select Invalid Only ({invalidCount})
                          </button>
                        )}
                        {exhaustedCount > 0 && selectedIds.length === 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const exhaustedIds = tokens.filter(isKeyExhausted).map(k => k._id || k.id).filter(Boolean)
                              setSelectedIds(exhaustedIds)
                            }}
                            className="h-10 sm:h-auto px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 text-[11px] font-semibold transition-all"
                          >
                            Select Exhausted Only ({exhaustedCount})
                          </button>
                        )}
                      </>
                    )
                  })()}
                  {selectedIds.length > 0 ? (
                    <>
                      <span className="text-xs text-text-secondary font-medium mr-1">
                        {selectedIds.length} of {tokens.length} selected
                      </span>
                      <button
                        type="button"
                        onClick={() => handleBulkDelete(false)}
                        disabled={isBulkDeleting}
                        className="flex items-center gap-1.5 h-10 sm:h-auto px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/20 text-xs font-bold transition-all disabled:opacity-50"
                      >
                        {isBulkDeleting ? (
                          <>
                            <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                            <span>Deleting...</span>
                          </>
                        ) : (
                          <>
                            <TrashIcon className="w-3.5 h-3.5" />
                            <span>Delete Selected ({selectedIds.length})</span>
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBulkDelete(true)}
                      disabled={isBulkDeleting}
                      className="flex items-center gap-1.5 h-10 sm:h-auto px-3 py-1.5 rounded-lg bg-white/5 hover:bg-red-500/10 text-text-secondary hover:text-red-400 border border-white/5 hover:border-red-500/20 text-xs font-medium transition-all disabled:opacity-50"
                      title="Delete all keys at once"
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                      <span>Delete All Keys</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {tokens.length === 0 ? (
                <p className="text-sm text-text-secondary text-center py-6">No API keys added yet</p>
              ) : tokens.map(k => {
                const keyId = k._id || k.id
                const isDeleting = deletingKeyId === keyId
                const isSelected = selectedIds.includes(keyId)
                const isInvalid = Boolean(k.error_message) && !k.error_message?.toLowerCase().includes('spend exhausted')
                const isExhausted = !isInvalid && (Boolean((k as any).is_exhausted) || Boolean(k.error_message?.toLowerCase().includes('spend exhausted')))
                const isActive = !isInvalid && !isExhausted && Boolean(k.is_active)
                const isInactive = !isInvalid && !isExhausted && !k.is_active

                return (
                  <div key={keyId} className={`flex items-start sm:items-center justify-between rounded-xl p-3.5 sm:px-4 sm:py-3 border transition-all ${
                    isInvalid
                      ? 'bg-red-950/20 border-red-500/30 shadow-sm shadow-red-950/20'
                      : isExhausted
                      ? 'bg-amber-950/15 border-amber-500/30 shadow-sm shadow-amber-950/10'
                      : isInactive
                      ? 'bg-white/[0.02] border-white/10 opacity-70'
                      : isSelected
                      ? 'bg-accent-mint/[0.04] border-accent-mint/30 shadow-sm'
                      : 'bg-surface-elevated/50 border-white/[0.03]'
                  }`}>
                    <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          e.stopPropagation()
                          setSelectedIds(prev =>
                            e.target.checked ? [...prev, keyId] : prev.filter(id => id !== keyId)
                          )
                        }}
                        className="w-4 h-4 mt-0.5 sm:mt-0 rounded border-white/20 bg-surface text-accent-mint focus:ring-accent-mint/30 focus:ring-offset-0 cursor-pointer accent-emerald-500 flex-shrink-0"
                      />

                      {/* Icon */}
                      {isInvalid ? (
                        <XCircleIcon className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5 sm:mt-0" />
                      ) : isExhausted ? (
                        <ExclamationTriangleIcon className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5 sm:mt-0" />
                      ) : isInactive ? (
                        <NoSymbolIcon className="w-4 h-4 text-text-secondary flex-shrink-0 mt-0.5 sm:mt-0" />
                      ) : (
                        <ShieldCheckIcon className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5 sm:mt-0" />
                      )}

                      {/* Details & prominent Flag in front of the token */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* FLAG IN FRONT OF THE TOKEN */}
                          {isInvalid ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/40 uppercase tracking-wider">
                              <XCircleIcon className="w-3 h-3" />
                              401 Invalid Token
                            </span>
                          ) : isExhausted ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase tracking-wider">
                              <ExclamationTriangleIcon className="w-3 h-3" />
                              Quota Exhausted ($5 limit)
                            </span>
                          ) : isInactive ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-white/10 text-text-secondary border border-white/20 uppercase tracking-wider">
                              Inactive / Paused
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 uppercase tracking-wider">
                              Active
                            </span>
                          )}

                          <span className="text-sm font-semibold text-text-primary">
                            {k.label || k.key.substring(0, 20)}
                          </span>

                          <span className="text-[11px] font-mono text-text-secondary/70">
                            ({k.key.substring(0, 14)}...{k.key.substring(k.key.length - 4)})
                          </span>
                        </div>

                        {/* Error explanation if present */}
                        {isInvalid ? (
                          <p className="text-[11px] text-red-400 font-medium flex flex-wrap items-center gap-1 mt-1">
                            <span>Apify Auth Error:</span>
                            <span className="min-w-0 break-all font-semibold">{k.error_message}</span>
                          </p>
                        ) : isExhausted ? (
                          <div className="mt-1 space-y-0.5">
                            <p className="text-[11px] text-amber-300/90 font-medium flex items-center gap-1">
                              <span>Apify Monthly Limit ($5 USD) reached:</span>
                              <span className="font-normal text-text-secondary">Free monthly credits are fully spent on this account.</span>
                            </p>
                            {k.platform_usage && typeof k.platform_usage.used === 'number' && (
                              <p className="text-[11px] text-amber-300 font-mono font-medium flex flex-wrap items-center gap-2">
                                <span>Used: ${k.platform_usage.used.toFixed(2)} / ${Number(k.platform_usage.limit ?? 5).toFixed(2)} | Remaining Balance: $0.00</span>
                                {k.platform_usage.reset_date && (
                                  <span className="text-amber-400/90 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 text-[10px]">
                                    🗓️ Renews: {new Date(new Date(k.platform_usage.reset_date).getTime() + 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                  </span>
                                )}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-text-secondary mt-0.5">
                            {k.platform_usage && typeof k.platform_usage.used === 'number' ? (
                              <span className="font-mono flex flex-wrap items-center gap-1.5">
                                <span className="text-text-secondary">Used: </span>
                                <span className="text-text-primary font-semibold">${k.platform_usage.used.toFixed(2)} / ${Number(k.platform_usage.limit ?? 5).toFixed(2)}</span>
                                <span className="text-white/20">|</span>
                                <span className="text-emerald-400 font-semibold">Remaining Balance: </span>
                                <span className="text-emerald-300 font-bold">${Number(k.platform_usage.remaining ?? Math.max(0, (k.platform_usage.limit ?? 5) - k.platform_usage.used)).toFixed(2)}</span>
                                {k.platform_usage.reset_date && (
                                  <>
                                    <span className="text-white/20">|</span>
                                    <span className="text-zinc-400 text-[10px]">
                                      🗓️ Renews: {new Date(new Date(k.platform_usage.reset_date).getTime() + 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                    </span>
                                  </>
                                )}
                              </span>
                            ) : (
                              <span>Used: {k.comments_used}/{k.comments_limit} | Remaining: {k.comments_remaining}</span>
                            )}
                            {k.assigned_worker && <> | Worker: {k.assigned_worker}</>}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => deleteKey(keyId)}
                      disabled={isDeleting || isBulkDeleting}
                      className="p-2.5 sm:p-1.5 ml-2 rounded-lg hover:bg-red-500/10 text-red-400 transition-all disabled:opacity-50 flex-shrink-0"
                      title="Delete key"
                    >
                      {isDeleting ? (
                        <ArrowPathIcon className="w-4 h-4 animate-spin" />
                      ) : (
                        <TrashIcon className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
              </>
            )}

            {activeEngineTab === 'scrapedog' && (
              <ScraperKeyPoolManager
                engine="scrapedog"
                title="Scrapingdog API Keys"
                subtitle="Residential proxy crawl for Reddit posts and Google SERP scraping for LinkedIn, Twitter, and Threads"
                iconEmoji="🐶"
                placeholder="66085a... (Scrapingdog API Key)"
                keys={scrapedogKeys}
                loading={scrapedogLoading}
                lastScrapedAt={lastScrapeInfo?.engines?.scrapedog?.last_scraped_at || (lastScrapeInfo?.last_engine === 'scrapedog' ? lastScrapeInfo.last_scraped_at : null)}
                isPaused={pausedEngines.includes('scrapedog')}
                onTogglePause={(paused) => handleToggleScraperPause('scrapedog', paused)}
                onRefresh={fetchScrapedogKeys}
                apiCall={apiCall}
                addToast={addToast}
              />
            )}

            {activeEngineTab === 'crawlbase' && (
              <ScraperKeyPoolManager
                engine="crawlbase"
                title="Crawlbase Tokens"
                subtitle="Rotating smart proxies and JavaScript rendering for anti-bot bypass on public social platforms"
                iconEmoji="🕷️"
                placeholder="crawlbase_token_... (Crawlbase Token)"
                keys={crawlbaseKeys}
                loading={crawlbaseLoading}
                lastScrapedAt={lastScrapeInfo?.engines?.crawlbase?.last_scraped_at || (lastScrapeInfo?.last_engine === 'crawlbase' ? lastScrapeInfo.last_scraped_at : null)}
                isPaused={pausedEngines.includes('crawlbase')}
                onTogglePause={(paused) => handleToggleScraperPause('crawlbase', paused)}
                onRefresh={fetchCrawlbaseKeys}
                apiCall={apiCall}
                addToast={addToast}
              />
            )}

            {activeEngineTab === 'scrapingbee' && (
              <ScraperKeyPoolManager
                engine="scrapingbee"
                title="ScrapingBee API Keys"
                subtitle="Google SERP scraping & residential proxy bypass for LinkedIn, Reddit, Twitter/X, and Threads"
                iconEmoji="🐝"
                placeholder="Enter ScrapingBee API Key..."
                keys={scrapingbeeKeys}
                loading={scrapingbeeLoading}
                lastScrapedAt={lastScrapeInfo?.engines?.scrapingbee?.last_scraped_at || (lastScrapeInfo?.last_engine === 'scrapingbee' ? lastScrapeInfo.last_scraped_at : null)}
                isPaused={pausedEngines.includes('scrapingbee')}
                onTogglePause={(paused) => handleToggleScraperPause('scrapingbee', paused)}
                onRefresh={fetchScrapingbeeKeys}
                apiCall={apiCall}
                addToast={addToast}
              />
            )}

            {activeEngineTab === 'zenrows' && (
              <ScraperKeyPoolManager
                engine="zenrows"
                title="ZenRows API Keys"
                subtitle="Anti-bot residential proxies and auto-bypass JavaScript rendering for social lead extraction"
                iconEmoji="🛡️"
                placeholder="Enter ZenRows API Key..."
                keys={zenrowsKeys}
                loading={zenrowsLoading}
                lastScrapedAt={lastScrapeInfo?.engines?.zenrows?.last_scraped_at || (lastScrapeInfo?.last_engine === 'zenrows' ? lastScrapeInfo.last_scraped_at : null)}
                isPaused={pausedEngines.includes('zenrows')}
                onTogglePause={(paused) => handleToggleScraperPause('zenrows', paused)}
                onRefresh={fetchZenrowsKeys}
                apiCall={apiCall}
                addToast={addToast}
              />
            )}

            {activeEngineTab === 'zyte' && (
              <ScraperKeyPoolManager
                engine="zyte"
                title="Zyte API Keys"
                subtitle="Enterprise headless browser automation and anti-ban extraction for high-intent discussions"
                iconEmoji="⚡"
                placeholder="Enter Zyte API Key..."
                keys={zyteKeys}
                loading={zyteLoading}
                lastScrapedAt={lastScrapeInfo?.engines?.zyte?.last_scraped_at || (lastScrapeInfo?.last_engine === 'zyte' ? lastScrapeInfo.last_scraped_at : null)}
                isPaused={pausedEngines.includes('zyte')}
                onTogglePause={(paused) => handleToggleScraperPause('zyte', paused)}
                onRefresh={fetchZyteKeys}
                apiCall={apiCall}
                addToast={addToast}
              />
            )}

            {activeEngineTab === 'routing' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                    <Cog6ToothIcon className="w-4 h-4 text-accent-mint" />
                    Scraper Failover & Engine Hierarchy
                  </h3>
                  <p className="text-xs text-text-secondary mt-1">
                    Configure the primary scraping engine used for keyword jobs, and the automatic failover sequence when rate limits or quotas are hit.
                  </p>
                </div>

                <div className="bg-surface-elevated/40 border border-white/[0.06] rounded-xl p-4 space-y-4">
                  {/* Provider Operational Status */}
                  <div>
                    <label className="text-xs font-semibold text-text-primary block mb-2">
                      Provider Operational State (Pause / Stop / Resume)
                    </label>
                    <p className="text-[11px] text-text-secondary mb-3">
                      Quickly stop or pause any scraping provider. Paused providers are automatically skipped during scraping and failover runs.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        { id: 'hunter_crawler', name: 'HunterCrawler', icon: '🎯' },
                        { id: 'apify', name: 'Apify', icon: '⚡' },
                        { id: 'scrapedog', name: 'Scrapingdog', icon: '🐶' },
                        { id: 'crawlbase', name: 'Crawlbase', icon: '🕷️' },
                        { id: 'scrapingbee', name: 'ScrapingBee', icon: '🐝' },
                        { id: 'zenrows', name: 'ZenRows', icon: '🛡️' },
                        { id: 'zyte', name: 'Zyte API', icon: '⚡' },
                      ].map((engine) => {
                        const isPaused = pausedEngines.includes(engine.id)
                        const engineLast = lastScrapeInfo?.engines?.[engine.id]?.last_scraped_at || (lastScrapeInfo?.last_engine === engine.id ? lastScrapeInfo.last_scraped_at : null)
                        const timing = formatScrapeTiming(engineLast)
                        return (
                          <div
                            key={engine.id}
                            className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 transition-all ${
                              isPaused
                                ? 'bg-amber-500/10 border-amber-500/30'
                                : 'bg-surface-elevated/60 border-white/5'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="text-base">{engine.icon}</span>
                              <div>
                                <div className="text-xs font-bold text-white">{engine.name}</div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <div className="text-[10px]">
                                    {isPaused ? (
                                      <span className="text-amber-300 font-semibold flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                                        Paused
                                      </span>
                                    ) : (
                                      <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                        Running
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-text-secondary" title={engineLast || ''}>
                                    • {timing.relative}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isTogglingEnginePause[engine.id]}
                              onClick={() => handleToggleScraperPause(engine.id, !isPaused)}
                              className={`h-10 sm:h-auto px-3 py-1 rounded-lg text-xs font-bold transition-all border ${
                                isPaused
                                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/40'
                              }`}
                            >
                              {isPaused ? 'Resume' : 'Pause'}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/5">
                    <label className="text-xs font-semibold text-text-primary block mb-2">
                      Primary Scraper Engine
                    </label>
                    <p className="text-[11px] text-text-secondary mb-3">
                      This engine will always be attempted first for all keyword and watchlist monitoring jobs.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        { id: 'hunter_crawler', name: 'HunterCrawler', desc: 'Direct Playwright browser crawler (Local session / proxy)' },
                        { id: 'apify', name: 'Apify', desc: 'Actor searches (LinkedIn, X, Reddit, Threads)' },
                        { id: 'scrapedog', name: 'Scrapingdog', desc: 'Reddit proxy & Google SERP scraper' },
                        { id: 'crawlbase', name: 'Crawlbase', desc: 'Crawling API & Smart Proxies' },
                        { id: 'scrapingbee', name: 'ScrapingBee', desc: 'Google SERP & Residential Proxies' },
                        { id: 'zenrows', name: 'ZenRows', desc: 'Residential Anti-Bot & JS Rendering' },
                        { id: 'zyte', name: 'Zyte API', desc: 'Headless Browser & Automated Unblocker' },
                      ].map((engine) => (
                        <label
                          key={engine.id}
                          onClick={() => setPrimaryEngine(engine.id)}
                          className={`flex flex-col p-3.5 rounded-xl border cursor-pointer transition-all ${
                            primaryEngine === engine.id
                              ? 'bg-accent-mint/10 border-accent-mint text-white'
                              : 'bg-surface-elevated/60 border-white/5 hover:border-white/10 text-text-secondary'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-white">{engine.name}</span>
                            <input
                              type="radio"
                              name="primaryEngine"
                              checked={primaryEngine === engine.id}
                              onChange={() => setPrimaryEngine(engine.id)}
                              className="accent-emerald-500"
                            />
                          </div>
                          <span className="text-[10px] text-text-secondary leading-tight">{engine.desc}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/5">
                    <label className="text-xs font-semibold text-text-primary block mb-2">
                      Fallback Engines (Auto-Relay)
                    </label>
                    <p className="text-[11px] text-text-secondary mb-3">
                      If the primary engine returns zero leads, reaches monthly quota, or gets rate-limited, the system automatically falls back to these engines in order.
                    </p>
                    <div className="space-y-2">
                      {['hunter_crawler', 'scrapingbee', 'zenrows', 'zyte', 'scrapedog', 'crawlbase', 'apify'].map((engine) => {
                        const isPrimary = primaryEngine === engine
                        const isChecked = fallbackEngines.includes(engine)
                        return (
                          <label
                            key={engine}
                            className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border text-xs ${
                              isPrimary
                                ? 'opacity-40 cursor-not-allowed border-white/5 bg-surface-elevated/20'
                                : 'border-white/5 bg-surface-elevated/40 hover:border-white/10 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                disabled={isPrimary}
                                checked={!isPrimary && isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setFallbackEngines((prev) => [...prev.filter((x) => x !== engine), engine])
                                  } else {
                                    setFallbackEngines((prev) => prev.filter((x) => x !== engine))
                                  }
                                }}
                                className="accent-emerald-500 rounded"
                              />
                              <span className="font-medium text-white capitalize">{engine}</span>
                              {isPrimary && (
                                <span className="text-[10px] text-accent-mint px-2 py-0.5 rounded bg-accent-mint/10">
                                  Primary
                                </span>
                              )}
                            </div>
                            <span className="min-w-0 break-words text-[10px] text-text-secondary">
                              {engine === 'hunter_crawler'
                                ? 'HunterCrawler Local & Playwright Scraper'
                                : engine === 'scrapedog'
                                ? 'Scrapingdog Residential & Google SERP'
                                : engine === 'crawlbase'
                                ? 'Crawlbase Proxy Crawler'
                                : engine === 'scrapingbee'
                                ? 'ScrapingBee Google SERP & Residential Proxies'
                                : engine === 'zenrows'
                                ? 'ZenRows Residential Anti-Bot Bypass'
                                : engine === 'zyte'
                                ? 'Zyte API Browser Extraction & Unblocker'
                                : 'Apify Cloud Actors'}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={handleSaveRouting}
                      disabled={isSavingRouting}
                      className="px-5 py-2.5 rounded-xl bg-accent-mint text-black font-bold text-xs hover:bg-accent-mint/90 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {isSavingRouting ? (
                        <>
                          <ArrowPathIcon className="w-4 h-4 animate-spin" />
                          <span>Saving Routing...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircleIcon className="w-4 h-4" />
                          <span>Save Routing Hierarchy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-surface/40 backdrop-blur-xl border border-white/[0.06] rounded-2xl p-4 sm:p-6">
            <h2 className="text-sm font-semibold text-text-primary mb-4 flex items-center gap-2">
              <KeyIcon className="w-4 h-4 text-accent-mint" />Enrichment Service Keys
            </h2>
            <p className="text-sm text-text-secondary mb-6">Configure API credentials for contact discovery, verification, and AI intelligence</p>

            <div className="space-y-4">
              {enrichmentFields.map((field) => {
                const state = enrichmentKeys[field.label]
                const isSaving = saving === field.label
                const show = showValues[field.label] || false
                const isProviderPaused = pausedEnrichment
                  .map(p => p.toLowerCase().replace(/[-_]/g, ''))
                  .includes(field.service.toLowerCase().replace(/[-_]/g, ''))
                return (
                  <div key={field.label} className={`border rounded-xl p-4 transition-all ${
                    isProviderPaused ? 'bg-amber-500/[0.04] border-amber-500/20' : 'bg-surface-elevated/30 border-white/[0.03]'
                  }`}>
                    <div className="flex flex-wrap items-center gap-3 mb-3">
                      <div className="w-9 h-9 bg-accent-mint/10 rounded-lg flex items-center justify-center">
                        <field.icon className="w-4 h-4 text-accent-mint" />
                      </div>
                      <div className="min-w-0 sm:flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-medium text-text-primary">{field.label}</h3>
                          {isProviderPaused && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              PAUSED
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-text-secondary">{field.description}</p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                          state?.is_configured
                            ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                            : 'bg-red-500/10 text-red-400 border border-red-500/20'
                        }`}>
                          {state?.is_configured ? 'Configured' : 'Not Set'}
                        </span>

                        {state?.is_configured && (
                          <button
                            type="button"
                            disabled={isTogglingEnrichmentPause[field.service]}
                            onClick={() => handleToggleEnrichmentPause(field.service)}
                            className={`h-10 sm:h-auto px-3 py-1 rounded-lg text-xs font-semibold transition-all border shadow-sm ${
                              isProviderPaused
                                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                                : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/40'
                            }`}
                          >
                            <span>{isProviderPaused ? '▶️ Resume' : '⏸️ Pause'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isProviderPaused && (
                      <p className="text-[11px] text-amber-300/80 mb-2.5 flex items-center gap-1.5">
                        <span>⏸️</span>
                        <span>This provider is paused. Automatic contact discovery will skip this service until resumed.</span>
                      </p>
                    )}

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="relative flex-1 min-w-0">
                        <input
                          type={show ? 'text' : 'password'}
                          value={state?.value || ''}
                          onChange={e => setEnrichmentKeys(prev => ({
                            ...prev,
                            [field.label]: { ...prev[field.label], value: e.target.value },
                          }))}
                          placeholder={field.placeholder}
                          disabled={isSaving}
                          className="w-full bg-surface-elevated border border-white/[0.08] text-white rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-accent-mint/50 transition-all disabled:opacity-50"
                        />
                        <button
                          type="button"
                          onClick={() => setShowValues(prev => ({ ...prev, [field.label]: !prev[field.label] }))}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white transition-colors"
                        >
                          {show ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                        </button>
                      </div>
                      <button
                        onClick={() => handleEnrichmentSave(field.service, field.label, state?.value || '')}
                        disabled={isSaving || !state?.value?.trim()}
                        className="h-10 w-full sm:w-auto px-5 rounded-lg bg-accent-mint text-black font-medium text-sm hover:bg-accent-mint/80 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {isSaving ? (
                          <>
                            <ArrowPathIcon className="w-4 h-4 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <CheckCircleIcon className="w-4 h-4" />
                            Save
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="bg-surface/40 backdrop-blur-xl border border-white/[0.06] rounded-2xl p-4 sm:p-6">
            <h2 className="text-sm font-semibold text-text-primary mb-4 flex items-center gap-2">
              <Cog6ToothIcon className="w-4 h-4 text-accent-mint" />Automation
            </h2>
            <p className="text-sm text-text-secondary mb-6">Configure background jobs for scraping, enrichment, and service keep-alive</p>

            {automationLoading ? (
              <div className="flex items-center justify-center py-8">
                <ArrowPathIcon className="w-6 h-6 animate-spin text-accent-mint mr-2" />
                <span className="text-text-secondary">Loading automation settings...</span>
              </div>
            ) : automationSettings ? (
              <div className="space-y-4">
                {automationItems.map((item) => (
                  <div key={item.key} className="bg-surface-elevated/30 border border-white/[0.03] rounded-xl p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center mb-3">
                      <div className="w-9 h-9 bg-accent-mint/10 rounded-lg flex items-center justify-center">
                        <item.icon className="w-4 h-4 text-accent-mint" />
                      </div>
                      <div className="min-w-0 sm:flex-1">
                        <h3 className="text-sm font-medium text-text-primary">{item.label}</h3>
                        <p className="text-[10px] text-text-secondary">{item.description}</p>
                      </div>
                      <button
                        onClick={() => handleAutomationSave(item.key)}
                        disabled={saving === item.key || (item.key === 'keep_alive_enabled' && !automationSettings.keep_alive_configured)}
                        className={`h-10 w-full sm:w-auto px-5 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2 shrink-0 ${
                          automationSettings[item.key]
                            ? 'bg-green-500 text-black hover:bg-green-600'
                            : 'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500 hover:text-black'
                        } ${saving === item.key ? 'opacity-50 cursor-not-allowed' : ''} ${item.key === 'keep_alive_enabled' && !automationSettings.keep_alive_configured ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        {saving === item.key ? (
                          <>
                            <ArrowPathIcon className="w-4 h-4 animate-spin" />
                            Saving...
                          </>
                        ) : automationSettings[item.key] ? (
                          <>
                            <CheckCircleIcon className="w-4 h-4" />
                            Enabled
                          </>
                        ) : (
                          <>
                            <ShieldExclamationIcon className="w-4 h-4" />
                            Disabled
                          </>
                        )}
                      </button>
                    </div>
                    {item.key === 'keep_alive_enabled' && !automationSettings.keep_alive_configured && (
                      <p className="text-[10px] text-yellow-400">
                        Not configured — set FRONTEND_URL, AI_SERVICE_URL, or KEEP_ALIVE_URLS in backend environment
                      </p>
                    )}
                    {item.key === 'auto_scrape_enabled' && automationSettings.auto_scrape_enabled && (
                      <div className="space-y-1">
                        <p className="text-[10px] text-accent-mint">
                          Runs every {automationSettings.scrape_interval_minutes} minutes for active keywords & LinkedIn watchlist targets
                        </p>
                        <p className="text-[10px] text-amber-300/90 flex items-center gap-1">
                          <span>🌙</span>
                          <span>Quiet Hours Active: Automation automatically pauses daily from 7:00 PM to 10:00 AM IST</span>
                        </p>
                      </div>
                    )}
                    {item.key === 'keep_alive_enabled' && automationSettings.keep_alive_enabled && (
                      <p className="text-[10px] text-accent-mint">
                        Pings every {automationSettings.keep_alive_interval_minutes} minutes
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-text-secondary">
                <ShieldExclamationIcon className="w-8 h-8 mx-auto mb-2 text-red-400/50" />
                <p>Failed to load automation settings</p>
                <p className="text-[10px] mt-1">Check backend connectivity or authentication</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
