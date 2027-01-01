import { useEffect, useState } from 'react'
import { ArrowUpRight, Clock3, LoaderCircle, ShieldCheck, ShieldX, Sparkles, X } from 'lucide-react'
import ActionCard from './components/ActionCard.jsx'
import FlagList from './components/FlagList.jsx'
import RiskGauge from './components/RiskGauge.jsx'
import ScanTabs from './components/ScanTabs.jsx'
import { fetchDemoFile, getHistory, scanFile, scanUrl } from './lib/api.js'

const DEMO_URL = 'http://internshalaa-careers.xyz/apply'
const allowedExt = {
  document: '.pdf,.png,.jpg,.jpeg,.webp,.bmp',
  audio: '.mp3,.wav,.ogg',
}

function LegacyApp() {
  const [active, setActive] = useState('url')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [history, setHistory] = useState([])

  useEffect(() => {
    if (!historyOpen) return
    getHistory().then(setHistory).catch(() => setHistory([]))
  }, [historyOpen, result])

  function chooseTab(tab) {
    setActive(tab)
    setResult(null)
    setError('')
    setFile(null)
  }

  async function runScan(input = {}) {
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const response = active === 'url'
        ? await scanUrl(input.url ?? url)
        : await scanFile(active, input.file ?? file)
      setResult(response)
    } catch (scanError) {
      setError(scanError.message || 'The scan could not be completed.')
    } finally {
      setLoading(false)
    }
  }

  async function loadDemo() {
    setError('')
    if (active === 'url') {
      setUrl(DEMO_URL)
      await runScan({ url: DEMO_URL })
      return
    }
    setLoading(true)
    setResult(null)
    try {
      const demoFile = await fetchDemoFile(active)
      setFile(demoFile)
      const response = await scanFile(active, demoFile)
      setResult(response)
    } catch (sampleError) {
      setError(sampleError.message || 'The demo sample could not be scanned.')
    } finally {
      setLoading(false)
    }
  }

  function onDrop(event) {
    event.preventDefault()
    const dropped = event.dataTransfer.files?.[0]
    if (dropped) {
      setFile(dropped)
      setResult(null)
      setError('')
    }
  }

  const isReady = active === 'url' ? url.trim().length > 0 : Boolean(file)

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="ScamShield Campus home">
          <span className="brand-mark"><ShieldCheck size={21} strokeWidth={2.2} /></span>
          <span className="brand-copy"><strong>ScamShield</strong><small>CAMPUS / AETHER '27</small></span>
        </a>
        <div className="topbar-right">
          <span className="system-status"><i /> Heuristics online</span>
          <button className="history-trigger" onClick={() => setHistoryOpen(true)} type="button">
            <Clock3 size={16} /><span>Scan history</span>
          </button>
        </div>
      </header>

      <main className="page-content" id="home">
        <section className="intro-row">
          <div>
            <div className="kicker"><span /> STUDENT CYBER SAFETY</div>
            <h1>Verify before<br /><em>you make a move.</em></h1>
            <p className="intro-copy">Check a campus offer, unfamiliar link, or voice note for signs of student-targeted scams.</p>
          </div>
          <div className="trust-note"><Sparkles size={16} /><span>Explainable checks<br /><b>Built for student scams in India</b></span></div>
        </section>

        <section className="workspace" aria-label="Scam scan workspace">
          <div className="workspace-head">
            <div><span className="eyebrow">New analysis</span><h2>What would you like to check?</h2></div>
            <span className="private-note"><ShieldCheck size={14} /> Files aren’t saved in scan history</span>
          </div>

          <ScanTabs active={active} onChange={chooseTab} />

          <div className="input-stage">
            {active === 'url' ? (
              <form className="url-form" onSubmit={(event) => { event.preventDefault(); runScan() }}>
                <label htmlFor="url-input">Suspicious web address</label>
                <div className="url-control">
                  <span><ArrowUpRight size={17} /></span>
                  <input id="url-input" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Paste a link from a message or offer" autoComplete="url" />
                </div>
                <p className="input-hint">Checks domain lookalikes, encryption, redirects, DNS, and registration history.</p>
                <div className="control-row">
                  <button className="scan-button" disabled={!isReady || loading} type="submit">
                    {loading ? <LoaderCircle className="spin" size={17} /> : <ShieldCheck size={17} />}
                    {loading ? 'Checking link' : 'Scan link'}
                  </button>
                  <button className="demo-button" disabled={loading} onClick={loadDemo} type="button"><Sparkles size={15} /> Load demo sample</button>
                </div>
              </form>
            ) : (
              <div className="upload-form" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
                <input
                  id="file-input"
                  className="visually-hidden"
                  type="file"
                  accept={allowedExt[active]}
                  onChange={(event) => { setFile(event.target.files?.[0] || null); setResult(null); setError('') }}
                />
                <div className="dropzone">
                  <span className="drop-icon">{active === 'document' ? <ShieldX size={21} /> : <Sparkles size={21} />}</span>
                  <div className="drop-copy"><strong>{file ? file.name : active === 'document' ? 'Drop an offer or screenshot here' : 'Drop a voice note here'}</strong><span>{active === 'document' ? 'PDF or image · up to 12 MB' : 'MP3, WAV, or OGG · up to 12 MB'}</span></div>
                  <label className="browse-button" htmlFor="file-input">Browse files</label>
                </div>
                <p className="input-hint">{active === 'document' ? 'Looks for advance fees, UPI pressure, personal recruiter emails, and urgency.' : 'Measures audio texture and recording anomalies. It cannot prove who is speaking.'}</p>
                <div className="control-row">
                  <button className="scan-button" disabled={!isReady || loading} onClick={() => runScan()} type="button">
                    {loading ? <LoaderCircle className="spin" size={17} /> : <ShieldCheck size={17} />}
                    {loading ? 'Analyzing file' : 'Scan file'}
                  </button>
                  <button className="demo-button" disabled={loading} onClick={loadDemo} type="button"><Sparkles size={15} /> Load demo sample</button>
                  {file && <button className="clear-file" type="button" onClick={() => setFile(null)}>Remove file</button>}
                </div>
              </div>
            )}
          </div>

          {error && <div className="error-banner" role="alert"><ShieldX size={17} /><span>{error}</span></div>}
          {loading && <div className="loading-line"><span /><span /><span /> <small>Inspecting signals and matching known patterns</small></div>}
        </section>

        {result ? (
          <section className="results" aria-live="polite">
            <div className="result-overview">
              <RiskGauge score={result.risk_score} verdict={result.verdict} />
              <div className="result-summary">
                <div className={`verdict-label verdict-${result.verdict.toLowerCase().replace(' ', '-')}`}><i /> {result.verdict}</div>
                <h2>Scan complete</h2>
                <p>{result.summary}</p>
                <span className="result-target">{result.metadata.target} <i /> {result.metadata.processing_ms} ms</span>
              </div>
              <div className="confidence"><span>Confidence</span><strong>{Math.round(result.confidence * 100)}<small>%</small></strong><div><i style={{ width: `${result.confidence * 100}%` }} /></div></div>
            </div>
            <div className="result-details">
              <section className="flags-section"><div className="section-heading"><div><span className="eyebrow">Signal review</span><h3>Red flags <small>{result.red_flags.length}</small></h3></div></div><FlagList flags={result.red_flags} /></section>
              <ActionCard result={result} />
            </div>
          </section>
        ) : !loading && (
          <section className="empty-result">
            <div className="empty-marker">01 <span /> 03</div>
            <p>One scan. Clear signals. A safer next step.</p>
            <span>Results include evidence from the submitted link, file, or clip.</span>
          </section>
        )}

        <footer className="page-footer"><span>SCAMSHIELD CAMPUS <i>·</i> AETHER '27</span><span>Automated screening is a starting point, not proof of safety or fraud.</span></footer>
      </main>

      {historyOpen && (
        <div className="drawer-backdrop" onClick={() => setHistoryOpen(false)}>
          <aside className="history-drawer" onClick={(event) => event.stopPropagation()} aria-label="Scan history">
            <div className="drawer-heading"><div><span className="eyebrow">On this device</span><h2>Recent scans</h2></div><button className="icon-button" type="button" aria-label="Close history" onClick={() => setHistoryOpen(false)}><X size={19} /></button></div>
            <p className="drawer-caption">History stores scan type, score, summary, and flag codes. Submitted content is not retained.</p>
            <div className="history-list">
              {history.length ? history.map((item) => (
                <article className="history-item" key={item.id}>
                  <div><span className={`history-score score-${item.verdict.toLowerCase().replace(' ', '-')}`}>{item.risk_score}</span><div><strong>{item.verdict}</strong><span>{item.scan_type} scan · {new Date(item.created_at).toLocaleString()}</span></div></div>
                  <p>{item.summary}</p>
                </article>
              )) : <div className="history-empty"><Clock3 size={20} /><span>No scans yet</span></div>}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}

export default LegacyApp