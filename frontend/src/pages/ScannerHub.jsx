import { useState } from 'react'
import { ArrowDownToLine, ArrowRight, BadgeCheck, ClipboardList, FileText, Link2, LoaderCircle, MessageSquareText, Mic2, ScanLine, ShieldAlert, ShieldCheck, Sparkles, UploadCloud } from 'lucide-react'
import ActionKitModal from '../components/ActionKitModal.jsx'
import EvidenceHighlighter from '../components/EvidenceHighlighter.jsx'
import FlagComparisonCard from '../components/FlagComparisonCard.jsx'
import LoadingScanOverlay from '../components/LoadingScanOverlay.jsx'
import RiskGauge from '../components/RiskGauge.jsx'
import { fetchDemoFile, generateReport, scanChat, scanUpi, scanUpiQr, scanUpload, scanUrl } from '../lib/api.js'

const tabs = [
  { id: 'url', label: 'URL inspector', short: 'Link', icon: Link2, hint: 'Inspect a link before opening it.' },
  { id: 'document', label: 'Offer letter', short: 'Document', icon: FileText, hint: 'Inspect an offer PDF or screenshot.' },
  { id: 'chat', label: 'Chat thread', short: 'Chat', icon: MessageSquareText, hint: 'Inspect a recruiter or task-job conversation.' },
  { id: 'upi', label: 'UPI / QR', short: 'UPI', icon: ScanLine, hint: 'Inspect a UPI ID, payment request, or QR image.' },
  { id: 'audio', label: 'Voice note', short: 'Audio', icon: Mic2, hint: 'Inspect audio texture and recording signals.' },
]

const demoValues = {
  url: 'http://internshalaa-campus.xyz/offer?registration=1499',
  chat: 'Recruiter: We found your profile on LinkedIn. Move to Telegram for onboarding.\nEarn ₹2,000/day by liking short videos.\nPay a refundable ₹499 task deposit today to unlock your first withdrawal. Offer expires in 30 minutes.',
  upi: 'upi://pay?pa=refund-desk@ybl&pn=Campus%20Refund%20Desk&am=1499&cu=INR&tn=Internship%20verification',
}

const uploadRules = {
  document: { accept: '.pdf,.png,.jpg,.jpeg,.webp,.bmp', label: 'PDF or image · up to 12 MB', title: 'Drop an offer letter or screenshot' },
  upi: { accept: '.png,.jpg,.jpeg,.webp,.bmp', label: 'QR screenshot · PNG, JPG, WEBP', title: 'Drop a UPI QR screenshot' },
  audio: { accept: '.mp3,.wav,.ogg', label: 'MP3, WAV, or OGG · up to 12 MB', title: 'Drop a voice note' },
}

function VerdictTag({ verdict }) {
  const tone = verdict === 'HIGH RISK' ? 'rose' : verdict === 'SUSPICIOUS' ? 'amber' : 'emerald'
  return <span className={`verdict-tag tone-${tone}`}><i />{verdict}</span>
}

export default function ScannerHub() {
  const [activeTab, setActiveTab] = useState('url')
  const [url, setUrl] = useState('')
  const [chatText, setChatText] = useState('')
  const [upiText, setUpiText] = useState('')
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showEvidence, setShowEvidence] = useState(true)
  const [actionKit, setActionKit] = useState(null)
  const [kitLoading, setKitLoading] = useState(false)

  const currentTab = tabs.find((tab) => tab.id === activeTab) || tabs[0]
  const uploadRule = uploadRules[activeTab]

  function changeTab(nextTab) {
    setActiveTab(nextTab)
    setFile(null)
    setResult(null)
    setError('')
    setActionKit(null)
  }

  function selectFile(nextFile) {
    if (!nextFile) return
    setFile(nextFile)
    setResult(null)
    setError('')
  }

  async function performScan(tabId = activeTab, override = {}) {
    setLoading(true)
    setError('')
    setResult(null)
    try {
      let response
      if (tabId === 'url') response = await scanUrl(override.url ?? url)
      if (tabId === 'document') response = await scanUpload('document', override.file ?? file)
      if (tabId === 'chat') response = await scanChat(override.text ?? chatText)
      if (tabId === 'upi') {
        const selected = override.file ?? file
        response = selected ? await scanUpiQr(selected) : await scanUpi(override.upi ?? upiText)
      }
      if (tabId === 'audio') response = await scanUpload('audio', override.file ?? file)
      setResult(response)
      setShowEvidence(true)
    } catch (scanError) {
      setError(scanError.message || 'The scan could not be completed. Check the submission and try again.')
    } finally {
      setLoading(false)
    }
  }

  async function loadDemo() {
    setError('')
    setActionKit(null)
    if (activeTab === 'url') {
      setUrl(demoValues.url)
      await performScan('url', { url: demoValues.url })
      return
    }
    if (activeTab === 'chat') {
      setChatText(demoValues.chat)
      await performScan('chat', { text: demoValues.chat })
      return
    }
    if (activeTab === 'upi') {
      setFile(null)
      setUpiText(demoValues.upi)
      await performScan('upi', { upi: demoValues.upi })
      return
    }
    setLoading(true)
    setResult(null)
    try {
      const demoFile = await fetchDemoFile(activeTab)
      setFile(demoFile)
      const response = await scanUpload(activeTab, demoFile)
      setResult(response)
      setShowEvidence(true)
    } catch (sampleError) {
      setError(sampleError.message || `The ${activeTab} demo could not be scanned.`)
    } finally {
      setLoading(false)
    }
  }

  async function openActionKit() {
    setKitLoading(true)
    setError('')
    try {
      setActionKit(await generateReport(result))
    } catch (kitError) {
      setError(kitError.message || 'The action kit could not be generated.')
    } finally {
      setKitLoading(false)
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    selectFile(event.dataTransfer.files?.[0])
  }

  function validForScan() {
    if (activeTab === 'url') return Boolean(url.trim())
    if (activeTab === 'chat') return Boolean(chatText.trim())
    if (activeTab === 'upi') return Boolean(upiText.trim() || file)
    return Boolean(file)
  }

  const resultTone = result?.verdict === 'HIGH RISK' ? 'rose' : result?.verdict === 'SUSPICIOUS' ? 'amber' : 'emerald'

  return (
    <div className="scanner-page page-enter">
      <header className="page-heading scanner-heading">
        <div><div className="eyebrow-line"><span className="live-dot" /> STUDENT THREAT INSPECTION</div><h1>Scanner Hub</h1><p>Inspect a link, offer, conversation, payment request, or voice note.</p></div>
        <div className="privacy-indicator"><ShieldCheck size={15} /><span>Scan content is not retained in history</span></div>
      </header>

      <section className="scanner-workspace panel">
        <div className="scanner-tabs" role="tablist" aria-label="Scanner type">
          {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`scanner-tab ${activeTab === id ? 'selected' : ''}`} role="tab" aria-selected={activeTab === id} onClick={() => changeTab(id)}><Icon size={16} /><span>{label}</span></button>)}
        </div>
        <div className="scanner-form-wrap">
          <div className="scanner-form-header"><div><span className="section-index">01 / {String(tabs.findIndex((tab) => tab.id === activeTab) + 1).padStart(2, '0')}</span><h2>{currentTab.hint}</h2></div><button className="button button-quiet demo-button" type="button" onClick={loadDemo} disabled={loading}><Sparkles size={15} /><span>Load Realistic Demo</span></button></div>

          {activeTab === 'url' && <form className="scan-form" onSubmit={(event) => { event.preventDefault(); performScan() }}><label className="field-label" htmlFor="scan-url">Link to inspect</label><div className="input-with-icon"><Link2 size={17} /><input id="scan-url" type="text" inputMode="url" autoComplete="url" placeholder="https://company.example/internship" value={url} onChange={(event) => setUrl(event.target.value)} /></div><div className="field-footer"><span>URL, redirect, TLS, domain age, and lookalike checks</span><button className="button button-primary" type="submit" disabled={!validForScan() || loading}>{loading ? <LoaderCircle className="loading-spin" size={16} /> : <ScanLine size={16} />}{loading ? 'Inspecting' : 'Inspect link'}</button></div></form>}

          {activeTab === 'chat' && <div className="scan-form"><label className="field-label" htmlFor="chat-text">Recruiter or part-time job conversation</label><textarea id="chat-text" className="text-input chat-input" rows="5" placeholder="Paste the conversation text…" value={chatText} onChange={(event) => setChatText(event.target.value)} /><div className="field-footer"><span>Up to 30,000 characters · content is not stored</span><button className="button button-primary" type="button" onClick={() => performScan()} disabled={!validForScan() || loading}>{loading ? <LoaderCircle className="loading-spin" size={16} /> : <ScanLine size={16} />}{loading ? 'Inspecting' : 'Inspect chat'}</button></div></div>}

          {activeTab === 'upi' && <div className="scan-form"><label className="field-label" htmlFor="upi-text">UPI ID or payment URI</label><div className="input-with-icon"><ScanLine size={17} /><input id="upi-text" type="text" placeholder="refund-desk@ybl or upi://pay?..." value={upiText} onChange={(event) => { setUpiText(event.target.value); setFile(null) }} /></div><div className={`dropzone compact-drop ${dragging ? 'is-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={handleDrop}><input id="upi-image" className="visually-hidden" type="file" accept={uploadRules.upi.accept} onChange={(event) => selectFile(event.target.files?.[0])} /><UploadCloud size={17} /><span>{file?.name || 'Or add a UPI QR image'}</span><label htmlFor="upi-image" className="file-picker">Browse</label></div><div className="field-footer"><span>QR decoding falls back to an unverified result when unavailable</span><button className="button button-primary" type="button" onClick={() => performScan()} disabled={!validForScan() || loading}>{loading ? <LoaderCircle className="loading-spin" size={16} /> : <ScanLine size={16} />}{loading ? 'Inspecting' : 'Inspect payment'}</button></div></div>}

          {uploadRule && activeTab !== 'upi' && <div className="scan-form"><label className="field-label">{activeTab === 'document' ? 'Offer letter or screenshot' : 'Voice note audio'}</label><div className={`dropzone ${dragging ? 'is-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={handleDrop}><input id={`scan-file-${activeTab}`} className="visually-hidden" type="file" accept={uploadRule.accept} onChange={(event) => selectFile(event.target.files?.[0])} /><span className="drop-icon"><UploadCloud size={20} /></span><span className="drop-copy"><strong>{file?.name || uploadRule.title}</strong><small>{file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : uploadRule.label}</small></span><label htmlFor={`scan-file-${activeTab}`} className="file-picker">Browse files</label></div><div className="field-footer"><span>{activeTab === 'document' ? 'PDF text extraction and screenshot OCR' : 'Acoustic measurements; not speaker identification'}</span><button className="button button-primary" type="button" onClick={() => performScan()} disabled={!validForScan() || loading}>{loading ? <LoaderCircle className="loading-spin" size={16} /> : <ScanLine size={16} />}{loading ? 'Inspecting' : `Inspect ${activeTab === 'document' ? 'document' : 'audio'}`}</button></div></div>}
        </div>
      </section>

      {error && <div className="inline-alert alert-error" role="alert"><ShieldAlert size={18} /><div><strong>Couldn’t complete that request</strong><span>{error}</span></div></div>}
      {loading && <LoadingScanOverlay label={`Inspecting ${currentTab.short.toLowerCase()}`} />}

      {!loading && !result && <section className="scanner-empty panel"><div className="empty-graphic"><ShieldCheck size={28} /><i /><i /><i /></div><div><span className="eyebrow">READY FOR REVIEW</span><h2>Start with the item you want to verify</h2><p>Scan results include a risk score, evidence, and practical next steps.</p></div><div className="empty-shortcuts">{tabs.map(({ id, short, icon: Icon }) => <button type="button" key={id} onClick={() => changeTab(id)} aria-label={`Choose ${short} scanner`}><Icon size={15} /><span>{short}</span></button>)}</div></section>}

      {!loading && result && <section className="scan-result page-enter" aria-live="polite">
        <div className={`result-hero panel result-${resultTone}`}>
          <RiskGauge score={result.risk_score} verdict={result.verdict} />
          <div className="result-hero-copy"><div className="result-badges"><VerdictTag verdict={result.verdict} /><span className="confidence-label">CONFIDENCE <b>{Math.round(result.confidence * 100)}%</b></span></div><h2>Assessment complete</h2><p>{result.summary}</p><div className="result-meta"><span>{result.scan_type.toUpperCase()} SCAN</span><i /> <span>{result.metadata.target}</span><i /> <span>{result.metadata.processing_ms} MS</span></div></div>
          <div className="result-actions"><button className="button button-primary" type="button" onClick={openActionKit} disabled={kitLoading}>{kitLoading ? <LoaderCircle className="loading-spin" size={16} /> : <ClipboardList size={16} />}{kitLoading ? 'Preparing' : 'Open action kit'}</button><span>Scan ID {result.scan_id.slice(0, 8)}</span></div>
        </div>

        <div className="result-grid">
          <section className="panel result-section"><div className="section-title-row"><div><span className="eyebrow">SIGNAL REVIEW</span><h3>Red flags <b className="count-pill">{result.red_flags.length}</b></h3></div><span className="small-mono">{result.red_flags.length ? 'EVIDENCE ATTACHED' : 'NO MATCHES'}</span></div><FlagComparisonCard flags={result.red_flags} /></section>
          <section className="panel result-section evidence-section"><div className="section-title-row"><div><span className="eyebrow">SUBMITTED MATERIAL</span><h3>Highlighted evidence</h3></div><button className="text-button" type="button" onClick={() => setShowEvidence((value) => !value)}>{showEvidence ? 'Collapse' : 'Expand'}</button></div>{showEvidence && <EvidenceHighlighter text={result.highlighted_text} />}</section>
        </div>

        <section className="panel next-steps"><div className="section-title-row"><div><span className="eyebrow">RECOMMENDED RESPONSE</span><h3>Next steps</h3></div><BadgeCheck size={19} className="next-steps-icon" /></div><ol>{result.recommended_actions.map((action, index) => <li key={`${index}-${action}`}><span>{String(index + 1).padStart(2, '0')}</span><p>{action}</p><ArrowRight size={14} /></li>)}</ol></section>

        {Object.keys(result.metadata.metrics || {}).length > 0 && <section className="panel metric-panel"><div className="section-title-row"><div><span className="eyebrow">ACOUSTIC MEASUREMENTS</span><h3>Voice note metrics</h3></div><span className="metric-note">Signals only · not proof of speaker identity</span></div><div className="metric-grid">{Object.entries(result.metadata.metrics).map(([name, value]) => { const percent = name === 'spectral_flatness' ? Math.min(100, Math.max(2, value * 10000)) : name === 'silence_ratio' ? value * 100 : Math.min(100, Math.max(2, value)); return <div className="metric-item" key={name}><span>{name.replaceAll('_', ' ')}</span><b>{Number(value).toFixed(5)}</b><div className="metric-track"><i style={{ width: `${percent}%` }} /></div></div> })}</div></section>}
      </section>}

      <footer className="workspace-footer"><span>SCAMSHIELD CAMPUS · AETHER '27</span><span>Automated screening is a starting point, not proof of safety or fraud.</span></footer>
      {actionKit && <ActionKitModal reportKit={actionKit} onClose={() => setActionKit(null)} />}
    </div>
  )
}