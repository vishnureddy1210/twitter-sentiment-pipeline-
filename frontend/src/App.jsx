
import { useEffect, useMemo, useState } from 'react'
import {
  Activity, Brain, ChartNoAxesCombined, CheckCircle2, CircleAlert,
  Heart, LoaderCircle, MessageSquareText, RotateCcw, Sparkles, WandSparkles
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from 'recharts'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

const COLORS = {
  Positive: '#16a36a',
  Negative: '#e05252',
  Neutral: '#8b95a7'
}

const examples = [
  'I absolutely love this app. It makes my work so much easier!',
  'The delivery was late and customer support was incredibly rude.',
  'The meeting is scheduled for 3 PM tomorrow.'
]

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

function StatCard({ icon: Icon, label, value, detail, color }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon" style={{ color }}>
          <Icon size={18} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-detail">{detail}</div>
    </div>
  )
}

export default function App() {
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [health, setHealth] = useState('checking')

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then(response => response.ok ? response.json() : Promise.reject())
      .then(data => {
        setHealth(data.api_key_configured ? 'ready' : 'missing')
      })
      .catch(() => setHealth('offline'))
  }, [])

  const counts = useMemo(() => {
    return ['Positive', 'Negative', 'Neutral'].map(name => ({
      name,
      value: history.filter(item => item.sentiment === name).length
    }))
  }, [history])

  const analyze = async (event) => {
    event?.preventDefault()

    if (!text.trim()) {
      setError('Enter some text before analyzing.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(`${API_BASE}/api/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text: text.trim() })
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
        originalText: text.trim(),
        createdAt: new Date().toLocaleTimeString()
      }

      setResult(item)
      setHistory(old => [item, ...old].slice(0, 20))

    } catch (err) {
      setError(err.message || 'Could not reach the backend. Is FastAPI running?')
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setText('')
    setResult(null)
    setError('')
  }

  const sentimentColor = result
    ? COLORS[result.sentiment] || COLORS.Neutral
    : '#64748b'

  const avgScore = history.length
    ? history.reduce((sum, item) => sum + item.score, 0) / history.length
    : 0

  const pieData = counts.filter(item => item.value > 0)

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Brain size={22} />
          </div>
          <div>
            <strong>Sentiment Studio</strong>
            <small>Everything-Proof Analyzer</small>
          </div>
        </div>

        <div className={`api-status ${health}`}>
          <span className="status-dot" />
          {health === 'ready'
            ? 'Gemini connected'
            : health === 'missing'
              ? 'API key missing'
              : health === 'offline'
                ? 'Backend offline'
                : 'Checking API'}
        </div>
      </header>

      <main className="main-content">
        <section className="hero">
          <div className="eyebrow">
            <Sparkles size={14} />
            AI-POWERED TEXT INTELLIGENCE
          </div>

          <h1>
            Understand the <span>feeling</span>
            <br />
            behind every word.
          </h1>

          <p>
            Analyze sentiment, uncover emotions, and turn text into clear
            insights with Gemini AI.
          </p>
        </section>

        <section className="workspace">
          <div className="panel input-panel">
            <div className="panel-heading">
              <div>
                <div className="section-kicker">ANALYSIS INPUT</div>
                <h2>Enter your text</h2>
              </div>
              <MessageSquareText size={21} />
            </div>

            <form onSubmit={analyze}>
              <textarea
                value={text}
                onChange={event => setText(event.target.value)}
                maxLength={5000}
                placeholder="Paste a review, comment, message, or any text you want to understand..."
              />

              <div className="input-meta">
                <span>{text.length.toLocaleString()} / 5,000 characters</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={reset}
                >
                  <RotateCcw size={14} />
                  Clear
                </button>
              </div>

              <div className="examples">
                <span>TRY AN EXAMPLE</span>
                {examples.map((example, index) => (
                  <button
                    type="button"
                    key={index}
                    onClick={() => setText(example)}
                  >
                    Example {index + 1}
                  </button>
                ))}
              </div>

              <button
                className="primary-button"
                type="submit"
                disabled={loading || !text.trim()}
              >
                {loading ? (
                  <>
                    <LoaderCircle className="spin" size={18} />
                    Analyzing with Gemini...
                  </>
                ) : (
                  <>
                    <WandSparkles size={18} />
                    Analyze sentiment
                  </>
                )}
              </button>
            </form>

            {error && (
              <div className="error-message">
                <CircleAlert size={17} />
                {error}
              </div>
            )}

            <div className="privacy-note">
              Your text is sent to Gemini for analysis. Avoid entering
              passwords or sensitive personal information.
            </div>
          </div>

          <div className="panel result-panel">
            <div className="panel-heading">
              <div>
                <div className="section-kicker">AI INSIGHTS</div>
                <h2>Analysis result</h2>
              </div>
              <Activity size={21} />
            </div>

            {!result ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <Brain size={34} />
                </div>
                <h3>Your insights will appear here</h3>
                <p>
                  Enter text and run an analysis to see its sentiment,
                  emotional tone, and score.
                </p>
                <div className="empty-tags">
                  <span>Sentiment</span>
                  <span>Emotion</span>
                  <span>Confidence</span>
                </div>
              </div>
            ) : (
              <div className="result-content">
                <div
                  className="sentiment-banner"
                  style={{ '--sentiment': sentimentColor }}
                >
                  <div className="sentiment-symbol">
                    {result.sentiment === 'Positive'
                      ? '☺'
                      : result.sentiment === 'Negative'
                        ? '☹'
                        : '◉'}
                  </div>

                  <div>
                    <span>OVERALL SENTIMENT</span>
                    <strong>{result.sentiment}</strong>
                    <small>{scoreLabel(result.score)}</small>
                  </div>

                  <div className="confidence">
                    <strong>{Math.round(result.confidence * 100)}%</strong>
                    <span>confidence</span>
                  </div>
                </div>

                <div className="result-metrics">
                  <div>
                    <span>Sentiment score</span>
                    <strong>
                      {result.score > 0 ? '+' : ''}
                      {result.score.toFixed(2)}
                    </strong>

                    <div className="score-track">
                      <div className="score-mid" />
                      <div
                        className="score-marker"
                        style={{
                          left: `${((result.score + 1) / 2) * 100}%`
                        }}
                      />
                    </div>

                    <div className="score-labels">
                      <span>-1 Negative</span>
                      <span>+1 Positive</span>
                    </div>
                  </div>

                  <div className="emotion-box">
                    <span>DOMINANT EMOTION</span>
                    <strong>
                      <Heart size={18} />
                      {result.emotion}
                    </strong>
                  </div>
                </div>

                <div className="explanation">
                  <span>WHY THIS RESULT?</span>
                  <p>{result.explanation}</p>
                </div>

                <div className="keywords">
                  <span>KEYWORDS</span>
                  <div>
                    {result.keywords?.length
                      ? result.keywords.map((keyword, index) => (
                        <em key={index}>{keyword}</em>
                      ))
                      : <em>None detected</em>}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="dashboard">
          <div className="section-title">
            <div>
              <div className="section-kicker">YOUR SESSION</div>
              <h2>Analysis dashboard</h2>
            </div>
            <span className="session-count">
              {history.length} analyses
            </span>
          </div>

          <div className="stats-grid">
            <StatCard
              icon={ChartNoAxesCombined}
              label="Total analyzed"
              value={history.length}
              detail="This browser session"
              color="#6478e8"
            />

            <StatCard
              icon={CheckCircle2}
              label="Positive"
              value={counts[0].value}
              detail="Positive classifications"
              color={COLORS.Positive}
            />

            <StatCard
              icon={CircleAlert}
              label="Negative"
              value={counts[1].value}
              detail="Negative classifications"
              color={COLORS.Negative}
            />

            <StatCard
              icon={Activity}
              label="Average score"
              value={history.length ? avgScore.toFixed(2) : '—'}
              detail="Range: -1 to +1"
              color="#8b70d6"
            />
          </div>

          <div className="charts-grid">
            <div className="panel chart-panel">
              <div className="chart-heading">
                <div>
                  <h3>Sentiment distribution</h3>
                  <p>Breakdown of your analyzed texts</p>
                </div>
              </div>

              {pieData.length ? (
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={58}
                        outerRadius={84}
                        paddingAngle={4}
                      >
                        {pieData.map(entry => (
                          <Cell
                            key={entry.name}
                            fill={COLORS[entry.name]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="legend">
                    {counts.map(item => (
                      <div key={item.name}>
                        <i style={{ background: COLORS[item.name] }} />
                        {item.name}
                        <b>{item.value}</b>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="chart-empty">
                  Run your first analysis to populate this chart.
                </div>
              )}
            </div>

            <div className="panel chart-panel">
              <div className="chart-heading">
                <div>
                  <h3>Sentiment count</h3>
                  <p>Number of results by category</p>
                </div>
              </div>

              {history.length ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart
                    data={counts}
                    margin={{ top: 12, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="value"
                      radius={[7, 7, 0, 0]}
                    >
                      {counts.map(item => (
                        <Cell
                          key={item.name}
                          fill={COLORS[item.name]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="chart-empty">
                  Your sentiment comparison will appear here.
                </div>
              )}
            </div>
          </div>

          <div className="panel history-panel">
            <div className="chart-heading">
              <div>
                <h3>Recent analyses</h3>
                <p>Latest results from this session</p>
              </div>

              <button
                className="text-button"
                onClick={() => setHistory([])}
                disabled={!history.length}
              >
                Clear history
              </button>
            </div>

            {history.length ? (
              <div className="history-list">
                {history.map((item, index) => (
                  <div className="history-row" key={index}>
                    <span
                      className="history-dot"
                      style={{ background: COLORS[item.sentiment] }}
                    />

                    <div className="history-text">
                      <strong>{item.originalText}</strong>
                      <small>
                        {item.createdAt} · {item.emotion}
                      </small>
                    </div>

                    <span
                      className="history-score"
                      style={{ color: COLORS[item.sentiment] }}
                    >
                      {item.score > 0 ? '+' : ''}
                      {item.score.toFixed(2)}
                    </span>

                    <span
                      className="history-badge"
                      style={{
                        color: COLORS[item.sentiment],
                        background: `${COLORS[item.sentiment]}14`
                      }}
                    >
                      {item.sentiment}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="history-empty">
                No analyses yet. Your recent results will be listed here.
              </div>
            )}
          </div>
        </section>

        <footer>
          Built with React, FastAPI & Gemini API
          <span>·</span>
          Free-tier usage subject to Google quotas
        </footer>
      </main>
    </div>
  )
}
