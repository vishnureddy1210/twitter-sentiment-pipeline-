import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react'
import {
  Activity, AlertTriangle, ArrowRight, Bell, Brain, Check,
  CircleAlert, Compass, Download, FileBarChart2, Filter,
  Gauge, HelpCircle, LayoutDashboard, LoaderCircle,
  MessageSquare, Pause, Play, Radio, RotateCcw, Search,
  Settings, Sparkles, Trash2, Upload, User, WandSparkles, X
} from 'lucide-react'
import {
  CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import TiltCard from './components/TiltCard'
import SceneErrorBoundary from './components/SceneErrorBoundary'

const AmbientScene3D = lazy(() => import('./components/AmbientScene3D'))

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

const COLORS = {
  Positive: '#10b981',
  Neutral: '#94a3b8',
  Negative: '#ef4444'
}

const examples = [
  {
    label: 'Positive Review',
    text: 'I absolutely love this app. It makes my work so much easier and saves me hours!'
  },
  {
    label: 'Angry Complaint',
    text: 'The delivery was late and customer support was incredibly rude. Very disappointed.'
  },
  {
    label: 'Neutral Update',
    text: 'The team product sync meeting is scheduled for 3 PM tomorrow.'
  }
]

const TOUR_STEPS = [
  {
    title: '1. Unified AI Composer & CSV Dropzone',
    description:
      'Paste a review, tweet, or emoji, press Ctrl+Enter to analyze, or drag & drop a CSV file (up to 25 rows) directly onto the composer.'
  },
  {
    title: '2. Instant Breakdown & Quick Stats',
    description:
      'See the sentiment score (-1.0 to +1.0), dominant emotion (joy, frustration, gratitude), and live percentage split across all analyzed texts.'
  },
  {
    title: '3. Visual Trends & Topic Cloud',
    description:
      'Track how customer sentiment shifts over time on the line chart, check overall mood on the gauge, and spot recurring keywords in the Topic Cloud.'
  },
  {
    title: '4. Command Bar & Live Stream',
    description:
      'Press Ctrl+K (or tap the search badge) to jump views or run presets, toggle "Simulate Live Feed" for real-time posts, and inspect negative alerts.'
  }
]

const LIVE_FEED_SAMPLES = [
  {
    source: 'Twitter',
    text: 'Super fast checkout experience and the UI feels clean and snappy!',
    sentiment: 'Positive',
    score: 0.86,
    emotion: 'joy',
    confidence: 0.95,
    explanation: 'Strong praise for speed and user interface design.',
    keywords: ['Fast', 'Clean UI', 'Snappy']
  },
  {
    source: 'Trustpilot',
    text: 'App keeps lagging whenever I switch tabs on mobile data. Pretty buggy.',
    sentiment: 'Negative',
    score: -0.72,
    emotion: 'frustration',
    confidence: 0.91,
    explanation: 'Reports performance lag and software bugs during navigation.',
    keywords: ['Lag', 'Buggy', 'Mobile']
  },
  {
    source: 'Twitter',
    text: 'Updated to version 2.4 this morning. Release notes list minor backend changes.',
    sentiment: 'Neutral',
    score: 0.04,
    emotion: 'calm / factual',
    confidence: 0.88,
    explanation: 'Purely informational statement about a software update.',
    keywords: ['Update', 'Version 2.4']
  },
  {
    source: 'Trustpilot',
    text: 'Easy to use and saved our team hours of manual reporting every week. Amazing!',
    sentiment: 'Positive',
    score: 0.92,
    emotion: 'gratitude',
    confidence: 0.97,
    explanation: 'Highlights ease of use and significant time savings.',
    keywords: ['Easy to use', 'Amazing', 'Time-saving']
  },
  {
    source: 'Twitter',
    text: 'Pricing tier jumped way too high for small teams. Getting too expensive.',
    sentiment: 'Negative',
    score: -0.65,
    emotion: 'disappointment',
    confidence: 0.89,
    explanation: 'Expresses dissatisfaction with recent price increases.',
    keywords: ['Expensive', 'Pricing']
  }
]

function parseCsvTexts(csvContent) {
  const rows = []
  let currentRow = []
  let currentCell = ''
  let inQuotes = false

  for (let i = 0; i < csvContent.length; i++) {
    const ch = csvContent[i]
    const next = csvContent[i + 1]

    if (ch === '"') {
      if (inQuotes && next === '"') {
        currentCell += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      currentRow.push(currentCell.trim())
      currentCell = ''
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++
      currentRow.push(currentCell.trim())
      if (currentRow.some(Boolean)) {
        rows.push(currentRow)
      }
      currentRow = []
      currentCell = ''
    } else {
      currentCell += ch
    }
  }

  currentRow.push(currentCell.trim())
  if (currentRow.some(Boolean)) {
    rows.push(currentRow)
  }

  if (!rows.length) return []

  const headerCells = rows[0].map(h => h.toLowerCase())
  const preferredCols = ['text', 'review', 'tweet', 'comment', 'feedback', 'content', 'message']
  let targetCol = headerCells.findIndex(h => preferredCols.includes(h))
  const hasHeader = targetCol !== -1

  if (!hasHeader) {
    targetCol = headerCells.length > 1 ? 1 : 0
  }

  const dataRows = hasHeader ? rows.slice(1) : rows
  return dataRows
    .map(row => (row[targetCol] || '').trim())
    .filter(Boolean)
    .slice(0, 25)
}

function formatErrorDetail(detail, fallback) {
  if (!detail) return fallback
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map(item => (typeof item === 'string' ? item : item?.msg))
      .filter(Boolean)
    if (messages.length) return messages.join(', ')
  }
  return fallback
}

function scoreLabel(score) {
  if (score >= 0.6) return 'Strong positive'
  if (score >= 0.15) return 'Mild positive'
  if (score <= -0.6) return 'Strong negative'
  if (score <= -0.15) return 'Mild negative'
  return 'Near neutral'
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [text, setText] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [result, setResult] = useState(null)
  const [selectedDetail, setSelectedDetail] = useState(null)

  // Command Palette & Drag-and-Drop Composer state
  const [commandOpen, setCommandOpen] = useState(false)
  const [commandQuery, setCommandQuery] = useState('')
  const [isDraggingCsv, setIsDraggingCsv] = useState(false)

  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('sentify_history')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  // Onboarding & Interactive Tour state
  const [showWelcome, setShowWelcome] = useState(() => {
    return localStorage.getItem('sentify_hide_welcome') !== 'true'
  })
  const [tourStep, setTourStep] = useState(null)

  const [openMenu, setOpenMenu] = useState(null)
  const [readAlertIds, setReadAlertIds] = useState(() => new Set())
  const [workspaceName, setWorkspaceName] = useState(
    () => localStorage.getItem('sentify_workspace') || 'Workspace'
  )
  const [alertThreshold, setAlertThreshold] = useState(-0.4)

  const [loading, setLoading] = useState(false)
  const [batchLoading, setBatchLoading] = useState(false)
  const [error, setError] = useState('')
  const [health, setHealth] = useState('checking')
  const [ambientEnabled, setAmbientEnabled] = useState(true)

  // Live Feed Simulator state
  const [liveSimActive, setLiveSimActive] = useState(false)
  const [streamIntervalMs, setStreamIntervalMs] = useState(7500)
  const [feedSentimentFilter, setFeedSentimentFilter] = useState('All')
  const [feedSourceFilter, setFeedSourceFilter] = useState('All')

  const simIndexRef = useRef(0)
  const fileInputRef = useRef(null)
  const topbarActionsRef = useRef(null)
  const commandInputRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem('sentify_history', JSON.stringify(history))
    } catch {
      // Ignore storage quota errors
    }
  }, [history])

  useEffect(() => {
    localStorage.setItem('sentify_workspace', workspaceName)
  }, [workspaceName])

  // Global Ctrl+K / Cmd+K Command Palette Shortcut
  useEffect(() => {
    const handleGlobalKeys = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen(prev => !prev)
      } else if (e.key === 'Escape') {
        setCommandOpen(false)
        setOpenMenu(null)
        setSelectedDetail(null)
      }
    }
    window.addEventListener('keydown', handleGlobalKeys)
    return () => window.removeEventListener('keydown', handleGlobalKeys)
  }, [])

  useEffect(() => {
    if (commandOpen) {
      setCommandQuery('')
      setTimeout(() => commandInputRef.current?.focus(), 25)
    }
  }, [commandOpen])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (topbarActionsRef.current && !topbarActionsRef.current.contains(e.target)) {
        setOpenMenu(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then(response => (response.ok ? response.json() : Promise.reject()))
      .then(data => {
        setHealth(data.api_key_configured ? 'ready' : 'missing')
      })
      .catch(() => setHealth('offline'))
  }, [])

  useEffect(() => {
    if (!liveSimActive) return

    const pushSimulatedItem = () => {
      const sample = LIVE_FEED_SAMPLES[simIndexRef.current % LIVE_FEED_SAMPLES.length]
      simIndexRef.current += 1

      const item = {
        ...sample,
        id: Date.now() + Math.random(),
        originalText: sample.text,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      }

      setResult(item)
      setHistory(old => [item, ...old].slice(0, 50))
    }

    pushSimulatedItem()
    const timer = setInterval(pushSimulatedItem, streamIntervalMs)
    return () => clearInterval(timer)
  }, [liveSimActive, streamIntervalMs])

  const runAnalysis = async (inputText) => {
    const trimmed = inputText.trim()
    if (!trimmed) {
      setError('Enter some text before analyzing.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(`${API_BASE}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed })
      })

      const rawBody = await response.text()
      let data = {}
      if (rawBody) {
        try {
          data = JSON.parse(rawBody)
        } catch {
          data = { detail: rawBody }
        }
      }

      if (!response.ok) {
        throw new Error(formatErrorDetail(data.detail, `Analysis failed (HTTP ${response.status}).`))
      }

      const item = {
        ...data,
        id: Date.now(),
        source: 'Direct',
        originalText: trimmed,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      }

      setResult(item)
      setHistory(old => [item, ...old].slice(0, 50))
    } catch (err) {
      setError(err.message || 'Could not reach the backend. Is FastAPI running?')
    } finally {
      setLoading(false)
    }
  }

  const analyze = async (event) => {
    event?.preventDefault()
    await runAnalysis(text)
  }

  const handleTryDemoNow = async () => {
    const demoText = examples[0].text
    setText(demoText)
    await runAnalysis(demoText)
  }

  const dismissWelcome = () => {
    setShowWelcome(false)
    localStorage.setItem('sentify_hide_welcome', 'true')
  }

  const processCsvFile = async (file) => {
    if (!file) return
    setError('')
    setBatchLoading(true)

    try {
      const content = await file.text()
      const texts = parseCsvTexts(content)

      if (!texts.length) {
        throw new Error('Could not find valid text rows in that CSV file.')
      }

      const response = await fetch(`${API_BASE}/api/analyze-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts })
      })

      const rawBody = await response.text()
      let data = {}
      if (rawBody) {
        try {
          data = JSON.parse(rawBody)
        } catch {
          data = { detail: rawBody }
        }
      }
      if (!response.ok) {
        throw new Error(formatErrorDetail(data.detail, `Batch failed (HTTP ${response.status}).`))
      }

      const timestamp = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })

      const batchItems = (data.results || []).map((res, idx) => ({
        ...res,
        id: Date.now() + idx,
        source: 'CSV Batch',
        originalText: texts[idx] || 'CSV Row',
        createdAt: timestamp
      }))

      if (batchItems.length) {
        setResult(batchItems[0])
        setHistory(old => [...batchItems.reverse(), ...old].slice(0, 50))
      }
    } catch (err) {
      setError(err.message || 'Failed to process CSV batch.')
    } finally {
      setBatchLoading(false)
    }
  }

  const handleCsvUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    await processCsvFile(file)
  }

  const handleComposerDrop = async (event) => {
    event.preventDefault()
    setIsDraggingCsv(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      if (!file.name.toLowerCase().endsWith('.csv')) {
        setError('Please drop a valid .csv file.')
        return
      }
      await processCsvFile(file)
    }
  }

  const handleComposerKeyDown = (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && text.trim() && !loading) {
      event.preventDefault()
      runAnalysis(text)
    }
  }

  const exportSessionCsv = () => {
    if (!history.length) return
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const rows = [
      ['Timestamp', 'Source', 'Sentiment', 'Score', 'Emotion', 'Confidence', 'Keywords', 'Text'].join(','),
      ...history.map(item =>
        [
          escapeCsv(item.createdAt),
          escapeCsv(item.source || 'Direct'),
          escapeCsv(item.sentiment),
          item.score,
          escapeCsv(item.emotion),
          item.confidence,
          escapeCsv((item.keywords || []).join('; ')),
          escapeCsv(item.originalText)
        ].join(',')
      )
    ].join('\n')

    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `sentify_report_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const downloadSampleCsv = () => {
    const sampleCsv = [
      'source,text',
      'Twitter,"Love the new dark mode dashboard, super intuitive!"',
      'Trustpilot,"Customer support took 3 days to reply and still did not fix the bug."',
      'Twitter,"The scheduled maintenance window starts at midnight UTC."',
      'Trustpilot,"Fastest onboarding workflow we have used all year. Worth every penny."',
      'Twitter,"Checkout page froze twice on Safari."'
    ].join('\n')

    const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'sentify_sample_batch.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setText('')
    setResult(null)
    setError('')
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
    { id: 'live', label: 'Live Feed', shortLabel: 'Live', icon: Radio, hasLiveDot: liveSimActive },
    { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: FileBarChart2 },
    { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
    { id: 'help', label: 'Help', shortLabel: 'Help', icon: HelpCircle }
  ]

  // Command Palette Actions List
  const paletteCommands = useMemo(() => [
    {
      id: 'run-pos',
      group: 'Quick Run',
      label: 'Analyze Positive Review Sample',
      shortcut: '1',
      run: () => {
        setActiveTab('dashboard')
        setText(examples[0].text)
        runAnalysis(examples[0].text)
      }
    },
    {
      id: 'run-neg',
      group: 'Quick Run',
      label: 'Analyze Angry Complaint Sample',
      shortcut: '2',
      run: () => {
        setActiveTab('dashboard')
        setText(examples[1].text)
        runAnalysis(examples[1].text)
      }
    },
    {
      id: 'upload-csv',
      group: 'Quick Run',
      label: 'Upload CSV Batch File',
      shortcut: 'U',
      run: () => fileInputRef.current?.click()
    },
    {
      id: 'toggle-live',
      group: 'Stream',
      label: liveSimActive ? 'Pause Live Sentiment Feed' : 'Start Live Sentiment Feed',
      shortcut: 'L',
      run: () => setLiveSimActive(v => !v)
    },
    {
      id: 'export-csv',
      group: 'Data',
      label: 'Export Session Results as CSV',
      shortcut: 'E',
      run: exportSessionCsv
    },
    {
      id: 'nav-dash',
      group: 'Navigate',
      label: 'Go to Dashboard',
      shortcut: 'G D',
      run: () => setActiveTab('dashboard')
    },
    {
      id: 'nav-live',
      group: 'Navigate',
      label: 'Go to Live Feed',
      shortcut: 'G L',
      run: () => setActiveTab('live')
    },
    {
      id: 'nav-reports',
      group: 'Navigate',
      label: 'Go to Reports',
      shortcut: 'G R',
      run: () => setActiveTab('reports')
    },
    {
      id: 'nav-settings',
      group: 'Navigate',
      label: 'Go to Settings',
      shortcut: 'G S',
      run: () => setActiveTab('settings')
    },
    {
      id: 'start-tour',
      group: 'Help',
      label: 'Start Interactive Quick Tour',
      shortcut: '?',
      run: () => {
        setActiveTab('dashboard')
        setTourStep(0)
      }
    }
  ], [liveSimActive, history])

  const filteredCommands = useMemo(() => {
    const q = commandQuery.trim().toLowerCase()
    if (!q) return paletteCommands
    return paletteCommands.filter(
      cmd => cmd.label.toLowerCase().includes(q) || cmd.group.toLowerCase().includes(q)
    )
  }, [paletteCommands, commandQuery])

  const alerts = useMemo(() => {
    return history
      .filter(item => item.sentiment === 'Negative' || item.score <= alertThreshold)
      .slice(0, 10)
  }, [history, alertThreshold])

  const unreadAlertsCount = useMemo(() => {
    return alerts.filter(a => !readAlertIds.has(a.id)).length
  }, [alerts, readAlertIds])

  const markAllAlertsRead = () => {
    setReadAlertIds(new Set(alerts.map(a => a.id)))
  }

  const stats = useMemo(() => {
    const total = history.length
    const pos = history.filter(i => i.sentiment === 'Positive').length
    const neu = history.filter(i => i.sentiment === 'Neutral').length
    const neg = history.filter(i => i.sentiment === 'Negative').length

    const posPct = total ? Math.round((pos / total) * 100) : 0
    const neuPct = total ? Math.round((neu / total) * 100) : 0
    const negPct = total ? Math.round((neg / total) * 100) : 0

    const avgScore = total
      ? history.reduce((sum, item) => sum + (item.score || 0), 0) / total
      : 0

    let dominantLabel = 'No Data'
    let dominantPct = 0
    let dominantColor = '#14b8a6'

    if (total > 0) {
      if (pos >= neu && pos >= neg) {
        dominantLabel = 'Positive'
        dominantPct = posPct
        dominantColor = COLORS.Positive
      } else if (neg >= pos && neg >= neu) {
        dominantLabel = 'Negative'
        dominantPct = negPct
        dominantColor = COLORS.Negative
      } else {
        dominantLabel = 'Neutral'
        dominantPct = neuPct
        dominantColor = COLORS.Neutral
      }
    }

    return { total, pos, neu, neg, posPct, neuPct, negPct, avgScore, dominantLabel, dominantPct, dominantColor }
  }, [history])

  const trendData = useMemo(() => {
    const chronological = [...history].reverse().slice(-15)
    return chronological.map((item, idx) => ({
      step: `#${idx + 1}`,
      time: item.createdAt,
      Positive: item.sentiment === 'Positive' ? Math.round(item.confidence * 100) : 14,
      Neutral: item.sentiment === 'Neutral' ? Math.round(item.confidence * 100) : 14,
      Negative: item.sentiment === 'Negative' ? Math.round(item.confidence * 100) : 14
    }))
  }, [history])

  const topicWords = useMemo(() => {
    const map = new Map()
    history.forEach(item => {
      ; (item.keywords || []).forEach(rawWord => {
        const key = rawWord.toLowerCase().trim()
        if (!key) return
        const existing = map.get(key) || { word: rawWord, count: 0, sentiment: item.sentiment }
        existing.count += 1
        existing.sentiment = item.sentiment
        map.set(key, existing)
      })
    })
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 14)
  }, [history])

  const filteredHistory = useMemo(() => {
    if (!searchQuery.trim()) return history
    const q = searchQuery.toLowerCase()
    return history.filter(
      item =>
        item.originalText.toLowerCase().includes(q) ||
        item.sentiment.toLowerCase().includes(q) ||
        item.source?.toLowerCase().includes(q) ||
        item.emotion?.toLowerCase().includes(q)
    )
  }, [history, searchQuery])

  const liveFilteredStream = useMemo(() => {
    return filteredHistory
      .filter(item => feedSentimentFilter === 'All' || item.sentiment === feedSentimentFilter)
      .filter(item => feedSourceFilter === 'All' || (item.source || 'Direct') === feedSourceFilter)
  }, [filteredHistory, feedSentimentFilter, feedSourceFilter])

  const gaugeData = stats.total
    ? [
      { name: stats.dominantLabel, value: stats.dominantPct, color: stats.dominantColor },
      { name: 'Remainder', value: Math.max(0, 100 - stats.dominantPct), color: '#1e293b' }
    ]
    : [{ name: 'Empty', value: 100, color: '#1e293b' }]

  const prefersReducedMotion = useReducedMotion()
  const sentimentColor = result ? COLORS[result.sentiment] || COLORS.Neutral : '#14b8a6'

  return (
    <MotionConfig reducedMotion="user">
      <div className="sentify-shell">
        {!prefersReducedMotion && ambientEnabled && (
          <SceneErrorBoundary>
            <Suspense fallback={null}>
              <AmbientScene3D accentColor={sentimentColor} />
            </Suspense>
          </SceneErrorBoundary>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleCsvUpload}
          style={{ display: 'none' }}
        />

        {/* Desktop Left Navigation Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-brand">
            <div className="brand-logo">
              <Brain size={20} />
            </div>
            <div>
              <span>Sentify</span>
              <small className="brand-sub">AI Sentiment Studio</small>
            </div>
          </div>

          <nav className="sidebar-nav">
            {navItems.map(item => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  {item.hasLiveDot && <span className="live-dot" />}
                </button>
              )
            })}
          </nav>

          <div className="sidebar-footer">
            <div className={`api-pill ${health}`}>
              <span className="status-dot" />
              <span>
                {health === 'ready'
                  ? 'Gemini API Ready'
                  : health === 'missing'
                    ? 'API Key Missing'
                    : health === 'offline'
                      ? 'FastAPI Offline'
                      : 'Connecting...'}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Workspace Area */}
        <div className="main-area">
          <header className="topbar">
            <div className="topbar-title">
              <div className="mobile-brand-badge" aria-hidden="true">
                <Brain size={16} />
              </div>
              <h1>SENTIMENT ANALYZER</h1>

              <span className={`mobile-api-dot ${health}`} title={`Backend status: ${health}`} />

              <button
                type="button"
                className={`sim-toggle-btn ${liveSimActive ? 'running' : ''}`}
                onClick={() => setLiveSimActive(v => !v)}
                title="Stream sample social posts every few seconds"
              >
                {liveSimActive ? <Pause size={13} /> : <Play size={13} />}
                <span className="hide-xs">
                  {liveSimActive
                    ? `Live: ON (${(streamIntervalMs / 1000).toFixed(1)}s)`
                    : 'Simulate Live Feed'}
                </span>
                <span className="show-xs">{liveSimActive ? 'Pause' : 'Live'}</span>
              </button>

              <button
                type="button"
                className="tour-launch-btn hide-sm"
                onClick={() => {
                  setActiveTab('dashboard')
                  setTourStep(0)
                }}
              >
                <Compass size={13} />
                <span>Quick Tour</span>
              </button>
            </div>

            <div className="topbar-actions" ref={topbarActionsRef}>
              {/* 2026 Command-Bar Omnibox */}
              <div className="search-box omnibox">
                <Search size={15} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search feed..."
                />
                {searchQuery ? (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setSearchQuery('')}
                  >
                    <X size={13} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="kbd-shortcut-btn"
                    title="Open Command Palette (Ctrl+K)"
                    onClick={() => setCommandOpen(true)}
                  >
                    <span className="hide-sm">Ctrl K</span>
                    <span className="show-sm">⌘</span>
                  </button>
                )}
              </div>

              {/* Insights Summary Popover Button */}
              <div className="menu-anchor">
                <button
                  type="button"
                  className={`icon-btn ${openMenu === 'insights' ? 'active' : ''}`}
                  title="Quick Session Insights"
                  onClick={() => setOpenMenu(m => (m === 'insights' ? null : 'insights'))}
                >
                  <MessageSquare size={17} />
                </button>

                <AnimatePresence>
                  {openMenu === 'insights' && (
                    <motion.div
                      className="topbar-popover"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                    >
                      <div className="popover-head">
                        <strong>Session Pulse</strong>
                        <span className="muted-tag">{stats.total} items</span>
                      </div>
                      <div className="popover-stats-mini">
                        <div>
                          <span>Avg Polarity</span>
                          <strong>
                            {stats.total
                              ? stats.avgScore > 0
                                ? `+${stats.avgScore.toFixed(2)}`
                                : stats.avgScore.toFixed(2)
                              : '—'}
                          </strong>
                        </div>
                        <div>
                          <span>Dominant</span>
                          <strong style={{ color: stats.dominantColor }}>{stats.dominantLabel}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="popover-action-btn"
                        disabled={!history.length}
                        onClick={() => {
                          exportSessionCsv()
                          setOpenMenu(null)
                        }}
                      >
                        <Download size={14} /> Export Session CSV
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Working Notification Bell */}
              <div className="menu-anchor">
                <button
                  type="button"
                  className={`icon-btn ${openMenu === 'notifications' ? 'active' : ''}`}
                  title="Sentiment Alerts"
                  onClick={() => setOpenMenu(m => (m === 'notifications' ? null : 'notifications'))}
                >
                  <Bell size={17} />
                  {unreadAlertsCount > 0 && (
                    <span className="notif-count">{unreadAlertsCount}</span>
                  )}
                </button>

                <AnimatePresence>
                  {openMenu === 'notifications' && (
                    <motion.div
                      className="topbar-popover wide"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                    >
                      <div className="popover-head">
                        <strong>Negative Sentiment Alerts</strong>
                        {unreadAlertsCount > 0 && (
                          <button type="button" className="text-link-btn" onClick={markAllAlertsRead}>
                            <Check size={12} /> Mark all read
                          </button>
                        )}
                      </div>

                      {alerts.length > 0 ? (
                        <div className="alert-list">
                          {alerts.map(alert => {
                            const isUnread = !readAlertIds.has(alert.id)
                            return (
                              <button
                                key={alert.id}
                                type="button"
                                className={`alert-item ${isUnread ? 'unread' : ''}`}
                                onClick={() => {
                                  setReadAlertIds(prev => new Set(prev).add(alert.id))
                                  setSelectedDetail(alert)
                                  setOpenMenu(null)
                                }}
                              >
                                <AlertTriangle size={15} className="alert-icon" />
                                <div className="alert-body">
                                  <p>{alert.originalText}</p>
                                  <span>
                                    Score {alert.score.toFixed(2)} · {alert.emotion} · {alert.createdAt}
                                  </span>
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      ) : (
                        <div className="popover-empty">
                          No negative sentiment alerts triggered yet.
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Editable Workspace Profile Chip */}
              <div className="menu-anchor">
                <button
                  type="button"
                  className="workspace-chip"
                  onClick={() => setOpenMenu(m => (m === 'profile' ? null : 'profile'))}
                >
                  <User size={15} />
                  <span className="hide-sm">{workspaceName}</span>
                </button>

                <AnimatePresence>
                  {openMenu === 'profile' && (
                    <motion.div
                      className="topbar-popover"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                    >
                      <div className="popover-head">
                        <strong>Workspace Settings</strong>
                      </div>
                      <label className="popover-field">
                        <span>Workspace Label</span>
                        <input
                          type="text"
                          value={workspaceName}
                          maxLength={20}
                          onChange={e => setWorkspaceName(e.target.value)}
                          placeholder="My Workspace"
                        />
                      </label>
                      <button
                        type="button"
                        className="popover-menu-link"
                        onClick={() => {
                          setActiveTab('reports')
                          setOpenMenu(null)
                        }}
                      >
                        <FileBarChart2 size={14} /> View Full Report
                      </button>
                      <button
                        type="button"
                        className="popover-menu-link"
                        onClick={() => {
                          setActiveTab('settings')
                          setOpenMenu(null)
                        }}
                      >
                        <Settings size={14} /> Preferences
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </header>

          <main className="dashboard-canvas">
            {/* Interactive Guided Tour Overlay Banner */}
            <AnimatePresence>
              {tourStep !== null && (
                <motion.div
                  className="tour-banner"
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                >
                  <div className="tour-content">
                    <span className="tour-step-badge">
                      Step {tourStep + 1} of {TOUR_STEPS.length}
                    </span>
                    <div>
                      <strong>{TOUR_STEPS[tourStep].title}</strong>
                      <p>{TOUR_STEPS[tourStep].description}</p>
                    </div>
                  </div>

                  <div className="tour-controls">
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => setTourStep(null)}
                    >
                      Close
                    </button>
                    {tourStep > 0 && (
                      <button
                        type="button"
                        className="pill-btn"
                        onClick={() => setTourStep(s => s - 1)}
                      >
                        Back
                      </button>
                    )}
                    {tourStep < TOUR_STEPS.length - 1 ? (
                      <button
                        type="button"
                        className="analyze-btn"
                        onClick={() => setTourStep(s => s + 1)}
                      >
                        Next <ArrowRight size={14} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="analyze-btn"
                        onClick={() => setTourStep(null)}
                      >
                        Done <Check size={14} />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* TAB 1: DASHBOARD OVERVIEW */}
            {activeTab === 'dashboard' && (
              <>
                {/* First-Time Visitor Onboarding Explainer Card */}
                {showWelcome && (
                  <div className="welcome-card">
                    <div className="welcome-top">
                      <div>
                        <span className="welcome-eyebrow">NEW HERE? START IN 10 SECONDS</span>
                        <h2>Understand customer mood & emotions behind any text</h2>
                        <p>
                          Sentify uses Gemini AI to classify reviews, tweets, or feedback into <strong>Positive</strong>, <strong>Neutral</strong>, or <strong>Negative</strong>—extracting emotions, confidence scores, and key topics automatically.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={dismissWelcome}
                        title="Dismiss guide"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="welcome-steps">
                      <div className="w-step">
                        <span className="w-num">1</span>
                        <div>
                          <strong>Paste Text or Drop CSV</strong>
                          <small>Type a review, press Ctrl+Enter, or drop a CSV</small>
                        </div>
                      </div>
                      <div className="w-step">
                        <span className="w-num">2</span>
                        <div>
                          <strong>AI Emotion & Score</strong>
                          <small>Instant -1.0 to +1.0 polarity & explanation</small>
                        </div>
                      </div>
                      <div className="w-step">
                        <span className="w-num">3</span>
                        <div>
                          <strong>Monitor Trends & Alerts</strong>
                          <small>Track live shifts & get negative alerts</small>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="analyze-btn demo-cta-btn"
                        onClick={handleTryDemoNow}
                        disabled={loading}
                      >
                        <WandSparkles size={15} />
                        <span>Try Sample Analysis Now</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid-row-asymmetric">
                  {/* Unified Prompt Composer + Drag-and-Drop CSV Dock */}
                  <TiltCard
                    className={`dash-card input-card ${tourStep === 0 ? 'tour-highlight' : ''}`}
                    maxTilt={1.2}
                  >
                    <div className="card-header">
                      <div>
                        <h2>AI Sentiment Composer</h2>
                        <span className="card-sub">
                          Type text, upload a .csv file, or pick a quick preset
                        </span>
                      </div>
                      <div className="example-pills">
                        {examples.map((ex, idx) => (
                          <button
                            key={idx}
                            type="button"
                            className="pill-btn"
                            onClick={() => setText(ex.text)}
                          >
                            {ex.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <form onSubmit={analyze} className="input-form">
                      <div
                        className={`textarea-wrapper composer-dock ${isDraggingCsv ? 'dragging' : ''}`}
                        onDragOver={e => {
                          e.preventDefault()
                          setIsDraggingCsv(true)
                        }}
                        onDragLeave={() => setIsDraggingCsv(false)}
                        onDrop={handleComposerDrop}
                      >
                        <textarea
                          value={text}
                          onChange={e => setText(e.target.value)}
                          onKeyDown={handleComposerKeyDown}
                          maxLength={5000}
                          placeholder="Paste a review, tweet, emoji—or drop a .csv file here..."
                        />

                        <div className="textarea-toolbar">
                          <div className="composer-left-tools">
                            <button
                              type="button"
                              className="pill-btn csv-pill"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={batchLoading}
                            >
                              {batchLoading ? (
                                <LoaderCircle className="spin" size={12} />
                              ) : (
                                <Upload size={12} />
                              )}
                              <span>{batchLoading ? 'Processing...' : 'Upload CSV'}</span>
                            </button>
                            <button
                              type="button"
                              className="pill-btn"
                              onClick={downloadSampleCsv}
                              title="Download sample CSV batch"
                            >
                              <Download size={12} />
                              <span>Sample CSV</span>
                            </button>
                            <span className="char-count">
                              {text.length.toLocaleString()} / 5,000
                              {text && (
                                <button type="button" className="clear-link" onClick={reset}>
                                  <RotateCcw size={12} /> Clear
                                </button>
                              )}
                            </span>
                          </div>

                          <button
                            type="submit"
                            className="analyze-btn full-width-xs"
                            disabled={loading || !text.trim()}
                          >
                            {loading ? (
                              <>
                                <LoaderCircle className="spin" size={15} />
                                Analyzing...
                              </>
                            ) : (
                              <>
                                <WandSparkles size={15} />
                                Analyze Sentiment
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </form>

                    {error && (
                      <div className="error-banner">
                        <CircleAlert size={15} />
                        <span>{error}</span>
                      </div>
                    )}

                    <AnimatePresence mode="wait">
                      {result && (
                        <motion.div
                          key={result.id}
                          className="latest-result-strip"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          style={{ borderColor: `${sentimentColor}55` }}
                        >
                          <div className="result-strip-top">
                            <span
                              className="sentiment-tag"
                              style={{
                                background: `${sentimentColor}22`,
                                color: sentimentColor
                              }}
                            >
                              {result.sentiment} ({result.score > 0 ? '+' : ''}
                              {result.score.toFixed(2)})
                            </span>
                            <span className="meta-chip">
                              Emotion: <strong>{result.emotion}</strong>
                            </span>
                            <span className="meta-chip">
                              Confidence: <strong>{Math.round(result.confidence * 100)}%</strong>
                            </span>
                            <span className="meta-chip muted">{scoreLabel(result.score)}</span>
                          </div>
                          <p className="result-explanation">{result.explanation}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </TiltCard>

                  <TiltCard
                    className={`dash-card quick-stats-card ${tourStep === 1 ? 'tour-highlight' : ''}`}
                    maxTilt={1.5}
                  >
                    <div className="card-header">
                      <div>
                        <h2>Quick Stats</h2>
                        <span className="card-sub">Live breakdown of all analyzed texts</span>
                      </div>
                      <Activity size={16} className="muted-icon" />
                    </div>

                    <div className="quick-stats-grid">
                      <div className="q-stat border-teal">
                        <span className="q-label">Total Analyzed</span>
                        <strong className="q-value">{stats.total}</strong>
                      </div>

                      <div className="q-stat border-green">
                        <span className="q-label">Positive</span>
                        <strong className="q-value">{stats.posPct}%</strong>
                      </div>

                      <div className="q-stat border-slate">
                        <span className="q-label">Neutral</span>
                        <strong className="q-value">{stats.neuPct}%</strong>
                      </div>

                      <div className="q-stat border-red">
                        <span className="q-label">Negative</span>
                        <strong className="q-value">{stats.negPct}%</strong>
                      </div>
                    </div>
                  </TiltCard>
                </div>

                <div className="grid-row-asymmetric">
                  <TiltCard
                    className={`dash-card chart-card ${tourStep === 2 ? 'tour-highlight' : ''}`}
                    maxTilt={1.2}
                  >
                    <div className="card-header">
                      <div>
                        <h2>Sentiment Over Time</h2>
                        <span className="card-sub">Confidence trend across your last 15 analyses</span>
                      </div>
                      <div className="chart-legend-inline">
                        <span><i style={{ background: COLORS.Positive }} /> Positive</span>
                        <span><i style={{ background: COLORS.Neutral }} /> Neutral</span>
                        <span><i style={{ background: COLORS.Negative }} /> Negative</span>
                      </div>
                    </div>

                    {trendData.length > 0 ? (
                      <div className="chart-container">
                        <ResponsiveContainer width="100%" height={220}>
                          <LineChart data={trendData} margin={{ top: 10, right: 16, left: -20, bottom: 0 }}>
                            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="step" stroke="#64748b" fontSize={11} tickLine={false} />
                            <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickLine={false} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#0f172a',
                                borderColor: '#1e293b',
                                borderRadius: '8px',
                                fontSize: '12px'
                              }}
                            />
                            <Line
                              type="monotone"
                              dataKey="Positive"
                              stroke={COLORS.Positive}
                              strokeWidth={2.5}
                              dot={{ r: 3 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="Neutral"
                              stroke={COLORS.Neutral}
                              strokeWidth={2}
                              dot={{ r: 2.5 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="Negative"
                              stroke={COLORS.Negative}
                              strokeWidth={2.5}
                              dot={{ r: 3 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="empty-placeholder">
                        Click "Try Sample Analysis Now" or analyze any text to plot sentiment trends.
                      </div>
                    )}
                  </TiltCard>

                  <TiltCard
                    className={`dash-card gauge-card ${tourStep === 2 ? 'tour-highlight' : ''}`}
                    maxTilt={1.5}
                  >
                    <div className="card-header">
                      <div>
                        <h2>Overall Sentiment</h2>
                        <span className="card-sub">Dominant mood share</span>
                      </div>
                      <Sparkles size={16} className="muted-icon" />
                    </div>

                    <div className="gauge-wrapper">
                      <ResponsiveContainer width="100%" height={210}>
                        <PieChart>
                          <Pie
                            data={gaugeData}
                            dataKey="value"
                            innerRadius={64}
                            outerRadius={84}
                            startAngle={220}
                            endAngle={-40}
                            stroke="none"
                            cornerRadius={8}
                          >
                            {gaugeData.map((entry, index) => (
                              <Cell key={index} fill={entry.color} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>

                      <div className="gauge-center">
                        <strong>{stats.total ? `${stats.dominantPct}%` : '—'}</strong>
                        <span>{stats.dominantLabel}</span>
                      </div>
                    </div>
                  </TiltCard>
                </div>

                <div className="grid-row-asymmetric">
                  <div className={`dash-card feed-card ${tourStep === 3 ? 'tour-highlight' : ''}`}>
                    <div className="card-header">
                      <div>
                        <h2>Recent Analysis Feed</h2>
                        <span className="card-sub">Tap "Details" on any row for full AI reasoning</span>
                      </div>
                      <div className="example-pills">
                        <button
                          type="button"
                          className="clear-link"
                          onClick={() => setActiveTab('live')}
                        >
                          Open Full Stream →
                        </button>
                        {history.length > 0 && (
                          <button className="clear-link" onClick={() => setHistory([])}>
                            Clear Feed
                          </button>
                        )}
                      </div>
                    </div>

                    {filteredHistory.length > 0 ? (
                      <div className="feed-table-wrap">
                        <table className="feed-table responsive-feed-table">
                          <thead>
                            <tr>
                              <th>Source</th>
                              <th>Text Snippet</th>
                              <th>Sentiment Score</th>
                              <th>Details</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredHistory.slice(0, 8).map(item => (
                              <tr key={item.id}>
                                <td className="td-source">
                                  <span className="source-pill">{item.source || 'Direct'}</span>
                                </td>
                                <td className="td-snippet" title={item.originalText}>
                                  {item.originalText}
                                </td>
                                <td className="td-badge">
                                  <span
                                    className="feed-badge"
                                    style={{
                                      background: `${COLORS[item.sentiment]}22`,
                                      color: COLORS[item.sentiment]
                                    }}
                                  >
                                    {item.sentiment}
                                  </span>
                                </td>
                                <td className="td-action">
                                  <button
                                    className="details-btn"
                                    onClick={() => setSelectedDetail(item)}
                                  >
                                    Details
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="empty-placeholder">
                        {searchQuery
                          ? `No results matching "${searchQuery}".`
                          : 'No analyzed entries yet. Submit text above or start the Live Feed Simulator.'}
                      </div>
                    )}
                  </div>

                  <TiltCard className="dash-card cloud-card" maxTilt={1.5}>
                    <div className="card-header">
                      <div>
                        <h2>Topic Cloud</h2>
                        <span className="card-sub">Key themes extracted by Gemini</span>
                      </div>
                    </div>

                    {topicWords.length > 0 ? (
                      <div className="word-cloud">
                        {topicWords.map((w, idx) => {
                          const size = Math.min(24, 13 + w.count * 3)
                          return (
                            <span
                              key={`${w.word}-${idx}`}
                              className="cloud-word"
                              style={{
                                fontSize: `${size}px`,
                                color: COLORS[w.sentiment] || '#2dd4bf'
                              }}
                            >
                              {w.word}
                            </span>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="empty-placeholder">
                        Keywords from your analyzed texts will appear here sized by frequency.
                      </div>
                    )}
                  </TiltCard>
                </div>
              </>
            )}

            {/* TAB 2: DEDICATED LIVE FEED STREAM MONITOR */}
            {activeTab === 'live' && (
              <div className="live-feed-page">
                <div className="dash-card live-header-card">
                  <div className="live-header-left">
                    <div className="live-title-row">
                      <span className={`pulse-indicator ${liveSimActive ? 'active' : ''}`} />
                      <h2>Real-Time Sentiment Stream</h2>
                      <span className="muted-tag">
                        {liveSimActive
                          ? `1 post / ${(streamIntervalMs / 1000).toFixed(1)}s`
                          : 'Paused'}
                      </span>
                    </div>
                    <p className="sub-text">
                      Watch incoming social posts & reviews arrive at a comfortable reading pace, filter by sentiment, and read full explanations inline.
                    </p>
                  </div>

                  <div className="live-header-actions">
                    <div className="speed-control">
                      <Gauge size={14} className="muted-icon" />
                      <span>Pace:</span>
                      {[
                        { label: '10s', ms: 10000 },
                        { label: '7.5s', ms: 7500 },
                        { label: '4s', ms: 4000 }
                      ].map(opt => (
                        <button
                          key={opt.ms}
                          type="button"
                          className={`pill-btn ${streamIntervalMs === opt.ms ? 'csv-pill' : ''}`}
                          onClick={() => setStreamIntervalMs(opt.ms)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className={`sim-toggle-btn ${liveSimActive ? 'running' : ''}`}
                      onClick={() => setLiveSimActive(v => !v)}
                    >
                      {liveSimActive ? <Pause size={14} /> : <Play size={14} />}
                      <span>{liveSimActive ? 'Pause Stream' : 'Start Stream'}</span>
                    </button>

                    {history.length > 0 && (
                      <button
                        type="button"
                        className="pill-btn"
                        onClick={() => setHistory([])}
                      >
                        <Trash2 size={13} /> Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="live-filter-bar">
                  <div className="filter-group">
                    <Filter size={14} className="muted-icon" />
                    <span>Sentiment:</span>
                    {['All', 'Positive', 'Neutral', 'Negative'].map(sent => (
                      <button
                        key={sent}
                        type="button"
                        className={`pill-btn ${feedSentimentFilter === sent ? 'csv-pill' : ''}`}
                        onClick={() => setFeedSentimentFilter(sent)}
                      >
                        {sent}
                      </button>
                    ))}
                  </div>

                  <div className="filter-group">
                    <span>Source:</span>
                    {['All', 'Twitter', 'Trustpilot', 'Direct', 'CSV Batch'].map(src => (
                      <button
                        key={src}
                        type="button"
                        className={`pill-btn ${feedSourceFilter === src ? 'csv-pill' : ''}`}
                        onClick={() => setFeedSourceFilter(src)}
                      >
                        {src}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="live-stream-list">
                  {liveFilteredStream.map(item => {
                    const itemColor = COLORS[item.sentiment] || COLORS.Neutral
                    return (
                      <motion.div
                        key={item.id}
                        className="dash-card stream-item-card"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35 }}
                        style={{ borderLeft: `4px solid ${itemColor}` }}
                      >
                        <div className="stream-item-top">
                          <div className="stream-badges">
                            <span className="source-pill">{item.source || 'Direct'}</span>
                            <span
                              className="feed-badge"
                              style={{ background: `${itemColor}22`, color: itemColor }}
                            >
                              {item.sentiment} ({item.score > 0 ? '+' : ''}{item.score.toFixed(2)})
                            </span>
                            <span className="meta-chip">
                              Emotion: <strong>{item.emotion}</strong>
                            </span>
                            <span className="meta-chip">
                              Confidence: <strong>{Math.round(item.confidence * 100)}%</strong>
                            </span>
                          </div>
                          <span className="td-time">{item.createdAt}</span>
                        </div>

                        <p className="stream-quote">"{item.originalText}"</p>
                        <p className="result-explanation">{item.explanation}</p>

                        {item.keywords?.length > 0 && (
                          <div className="modal-tags" style={{ marginTop: '10px' }}>
                            {item.keywords.map((kw, i) => (
                              <span key={i}>{kw}</span>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )
                  })}

                  {liveFilteredStream.length === 0 && (
                    <div className="dash-card empty-placeholder">
                      No stream items match your current filters. Tap "Start Stream" above or analyze text on the Dashboard.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: REPORTS */}
            {activeTab === 'reports' && (
              <div className="dash-card">
                <div className="card-header">
                  <div>
                    <h2>Session Sentiment Report</h2>
                    <span className="card-sub">Downloadable summary of all evaluated texts</span>
                  </div>
                  <div className="example-pills">
                    <button className="pill-btn" onClick={downloadSampleCsv}>
                      <Download size={13} /> Sample CSV
                    </button>
                    <button
                      className="pill-btn csv-pill"
                      onClick={exportSessionCsv}
                      disabled={!history.length}
                    >
                      <Download size={13} /> Export Results ({history.length})
                    </button>
                  </div>
                </div>

                <div className="report-summary-grid">
                  <div className="report-box">
                    <span>Total Evaluated</span>
                    <strong>{stats.total}</strong>
                  </div>
                  <div className="report-box">
                    <span>Positive</span>
                    <strong style={{ color: COLORS.Positive }}>
                      {stats.pos} ({stats.posPct}%)
                    </strong>
                  </div>
                  <div className="report-box">
                    <span>Neutral</span>
                    <strong style={{ color: COLORS.Neutral }}>
                      {stats.neu} ({stats.neuPct}%)
                    </strong>
                  </div>
                  <div className="report-box">
                    <span>Negative</span>
                    <strong style={{ color: COLORS.Negative }}>
                      {stats.neg} ({stats.negPct}%)
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: SETTINGS */}
            {activeTab === 'settings' && (
              <div className="dash-card settings-stack">
                <div className="card-header">
                  <h2>Application Preferences</h2>
                </div>

                <label className="toggle-row">
                  <input
                    type="checkbox"
                    checked={ambientEnabled}
                    onChange={e => setAmbientEnabled(e.target.checked)}
                  />
                  <span>Enable 3D Ambient Background Orb</span>
                </label>

                <label className="toggle-row">
                  <input
                    type="checkbox"
                    checked={showWelcome}
                    onChange={e => {
                      setShowWelcome(e.target.checked)
                      localStorage.setItem('sentify_hide_welcome', String(!e.target.checked))
                    }}
                  />
                  <span>Show Beginner Welcome Guide Banner on Dashboard</span>
                </label>

                <div className="setting-item">
                  <span>Live Stream Speed ({(streamIntervalMs / 1000).toFixed(1)} seconds per item)</span>
                  <input
                    type="range"
                    min="3000"
                    max="15000"
                    step="500"
                    value={streamIntervalMs}
                    onChange={e => setStreamIntervalMs(Number(e.target.value))}
                  />
                </div>

                <div className="setting-item">
                  <span>Negative Alert Trigger Threshold ({alertThreshold.toFixed(1)})</span>
                  <input
                    type="range"
                    min="-0.9"
                    max="0"
                    step="0.1"
                    value={alertThreshold}
                    onChange={e => setAlertThreshold(parseFloat(e.target.value))}
                  />
                </div>

                <div className="setting-footer">
                  <p className="sub-text">Backend API: <code className="code-wrap">{API_BASE}</code></p>
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={() => {
                      setHistory([])
                      setResult(null)
                      localStorage.removeItem('sentify_history')
                    }}
                  >
                    <Trash2 size={14} /> Reset Saved Session Data
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: HELP */}
            {activeTab === 'help' && (
              <div className="dash-card">
                <div className="card-header">
                  <h2>How Sentify Works</h2>
                  <button
                    type="button"
                    className="analyze-btn"
                    onClick={() => {
                      setActiveTab('dashboard')
                      setTourStep(0)
                    }}
                  >
                    <Compass size={14} /> Start Interactive Tour
                  </button>
                </div>
                <p className="sub-text">
                  1. <strong>What is Sentiment Analysis?</strong> It automatically reads text—like customer reviews, social media posts, or support messages—and measures whether the author feels Positive, Neutral, or Negative.
                </p>
                <p className="sub-text">
                  2. <strong>Single Text & CSV Batching:</strong> Test individual sentences (press <code>Ctrl + Enter</code>) or upload/drop a CSV file (up to 25 rows) onto the composer to process feedback in bulk.
                </p>
                <p className="sub-text">
                  3. <strong>Command Bar & Alerts:</strong> Press <code>Ctrl + K</code> (or tap <code>⌘</code> on mobile) to jump views or run sample analyses, or tap the Bell icon to review negative sentiment alerts.
                </p>
              </div>
            )}
          </main>
        </div>

        {/* Mobile Bottom Thumb-Zone Navigation Bar (< 768px) */}
        <nav className="mobile-bottom-nav" aria-label="Primary Mobile Navigation">
          {navItems.map(item => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={`mobile-nav-btn ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
              >
                <span className="mobile-nav-icon-wrap">
                  <Icon size={19} />
                  {item.hasLiveDot && <span className="mobile-nav-live-dot" />}
                </span>
                <span>{item.shortLabel}</span>
              </button>
            )
          })}
        </nav>

        {/* Ctrl+K Command Palette Modal */}
        <AnimatePresence>
          {commandOpen && (
            <motion.div
              className="cmd-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCommandOpen(false)}
            >
              <motion.div
                className="cmd-palette"
                initial={{ opacity: 0, scale: 0.96, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -10 }}
                onClick={e => e.stopPropagation()}
              >
                <div className="cmd-header">
                  <Search size={16} className="muted-icon" />
                  <input
                    ref={commandInputRef}
                    type="text"
                    className="cmd-search"
                    value={commandQuery}
                    onChange={e => setCommandQuery(e.target.value)}
                    placeholder="Type a command or jump to a view..."
                  />
                  <button
                    type="button"
                    className="kbd-shortcut-btn"
                    onClick={() => setCommandOpen(false)}
                  >
                    ESC
                  </button>
                </div>

                <div className="cmd-list">
                  {filteredCommands.length > 0 ? (
                    filteredCommands.map(cmd => (
                      <button
                        key={cmd.id}
                        type="button"
                        className="cmd-item"
                        onClick={() => {
                          cmd.run()
                          setCommandOpen(false)
                        }}
                      >
                        <div className="cmd-item-left">
                          <span className="cmd-group">{cmd.group}</span>
                          <span>{cmd.label}</span>
                        </div>
                        <kbd className="kbd-shortcut-btn hide-sm">{cmd.shortcut}</kbd>
                      </button>
                    ))
                  ) : (
                    <div className="cmd-empty">No matching commands found.</div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Details Modal (Bottom Sheet on Mobile) */}
        <AnimatePresence>
          {selectedDetail && (
            <motion.div
              className="modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedDetail(null)}
            >
              <motion.div
                className="modal-card"
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={e => e.stopPropagation()}
              >
                <div className="modal-header">
                  <h3>Analysis Details ({selectedDetail.source || 'Direct'})</h3>
                  <button className="icon-btn" onClick={() => setSelectedDetail(null)}>
                    <X size={16} />
                  </button>
                </div>
                <p className="modal-quote">"{selectedDetail.originalText}"</p>
                <div className="modal-metrics">
                  <div>
                    <span>Sentiment</span>
                    <strong style={{ color: COLORS[selectedDetail.sentiment] }}>
                      {selectedDetail.sentiment} ({selectedDetail.score.toFixed(2)})
                    </strong>
                  </div>
                  <div>
                    <span>Emotion</span>
                    <strong>{selectedDetail.emotion}</strong>
                  </div>
                  <div>
                    <span>Confidence</span>
                    <strong>{Math.round(selectedDetail.confidence * 100)}%</strong>
                  </div>
                </div>
                <p className="modal-exp">{selectedDetail.explanation}</p>
                {selectedDetail.keywords?.length > 0 && (
                  <div className="modal-tags">
                    {selectedDetail.keywords.map((kw, i) => (
                      <span key={i}>{kw}</span>
                    ))}
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}