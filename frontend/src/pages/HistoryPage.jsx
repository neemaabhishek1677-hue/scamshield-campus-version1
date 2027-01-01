import { useEffect, useState } from 'react'
import { AlertTriangle, Download, LoaderCircle, Search, ShieldCheck } from 'lucide-react'
import { getHistory } from '../lib/api.js'

const verdictClass = (verdict) => verdict === 'HIGH RISK' ? 'tone-rose' : verdict === 'SUSPICIOUS' ? 'tone-amber' : 'tone-emerald'

export default function HistoryPage() {
  const [items, setItems] = useState([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getHistory(100).then((rows) => { if (active) setItems(rows) }).catch((loadError) => { if (active) setError(loadError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const visible = items.filter((item) => {
    const matchesType = filter === 'all' || item.scan_type === filter
    const haystack = `${item.scan_type} ${item.verdict} ${item.summary} ${(item.flag_codes || []).join(' ')}`.toLowerCase()
    return matchesType && haystack.includes(query.toLowerCase())
  })

  function exportJson() {
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), scans: visible }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'scamshield-scan-history.json'
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="page-enter">
      <header className="page-heading"><div><div className="eyebrow-line"><span className="live-dot" /> LOCAL DATABASE</div><h1>Scan History</h1><p>Search recent anonymized scan summaries recorded on this device.</p></div><button className="button button-secondary" type="button" onClick={exportJson} disabled={!visible.length}><Download size={15} /> Export JSON</button></header>
      {error && <div className="inline-alert alert-error" role="alert"><AlertTriangle size={18} /><div><strong>History unavailable</strong><span>{error}</span></div></div>}
      <section className="panel history-panel">
        <div className="history-toolbar"><div className="history-search"><Search size={16} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search summaries or indicators" aria-label="Search scan history" /></div><label className="select-wrap"><span>TYPE</span><select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter by scan type"><option value="all">All scans</option><option value="url">URL</option><option value="document">Document</option><option value="chat">Chat</option><option value="upi">UPI</option><option value="audio">Audio</option></select></label><span className="history-count">{visible.length} / {items.length} RECORDS</span></div>
        {loading ? <div className="page-loading"><LoaderCircle className="loading-spin" size={20} /> Loading scan history</div> : visible.length ? <div className="table-scroll"><table className="history-table"><thead><tr><th>VERDICT</th><th>TYPE</th><th>SUMMARY</th><th>INDICATORS</th><th>SCORE</th><th>TIME</th></tr></thead><tbody>{visible.map((item) => <tr key={item.scan_id || item.id}><td><span className={`table-verdict ${verdictClass(item.verdict)}`}>{item.verdict}</span></td><td><span className="type-label">{item.scan_type}</span></td><td className="history-summary">{item.summary}</td><td><div className="code-list">{(item.flag_codes || []).slice(0, 3).map((code) => <code key={code}>{code}</code>)}{item.flag_codes?.length > 3 && <small>+{item.flag_codes.length - 3}</small>}</div></td><td><b className={`score-cell ${verdictClass(item.verdict)}`}>{item.risk_score}</b></td><td className="date-cell">{new Date(item.created_at).toLocaleString()}</td></tr>)}</tbody></table></div> : <div className="history-empty-state"><span className="history-empty-icon">{items.length ? <Search size={19} /> : <ShieldCheck size={20} />}</span><strong>{items.length ? 'No matching scans' : 'No scans recorded yet'}</strong><p>{items.length ? 'Adjust the search or scan-type filter.' : 'Completed scans will appear here. Source content is not stored.'}</p></div>}
      </section>
      <div className="privacy-footnote"><ShieldCheck size={15} /><span>Only scan type, risk score, verdict, summary, and flag codes are kept in SQLite. Submitted URLs and files are excluded.</span></div>
    </div>
  )
}