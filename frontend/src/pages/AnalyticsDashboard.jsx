import { useEffect, useState } from 'react'
import { Activity, AlertTriangle, LoaderCircle, ShieldCheck, ScanSearch } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getAnalytics } from '../lib/api.js'

const riskColors = { SAFE: '#10b981', SUSPICIOUS: '#f59e0b', 'HIGH RISK': '#f43f5e' }
const categoryColors = ['#10b981', '#60a5fa', '#f59e0b', '#a78bfa', '#fb7185']

function EmptyChart({ label }) {
  return <div className="chart-empty"><Activity size={19} /><span>{label}</span></div>
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getAnalytics().then((result) => { if (active) setData(result) }).catch((loadError) => { if (active) setError(loadError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const risk = data?.risk_distribution || []
  const highRisk = risk.find((item) => item.name === 'HIGH RISK')?.count || 0
  const suspicious = risk.find((item) => item.name === 'SUSPICIOUS')?.count || 0
  const safe = risk.find((item) => item.name === 'SAFE')?.count || 0
  const ratio = data?.total_scans ? Math.round((highRisk / data.total_scans) * 100) : 0

  return (
    <div className="page-enter">
      <header className="page-heading"><div><div className="eyebrow-line"><span className="live-dot" /> LOCAL THREAT SIGNALS</div><h1>Analytics Dashboard</h1><p>Aggregated scan activity from this device. Submitted content is not retained.</p></div><button className="button button-secondary" type="button" onClick={() => { setLoading(true); setError(''); getAnalytics().then(setData).catch((loadError) => setError(loadError.message)).finally(() => setLoading(false)) }} disabled={loading}><Activity size={15} /> Refresh data</button></header>
      {error && <div className="inline-alert alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Analytics unavailable</strong><span>{error}</span></div></div>}
      {loading && <div className="page-loading"><LoaderCircle className="loading-spin" size={20} /> Loading local analytics</div>}
      {!loading && data && <>
        <section className="kpi-grid">
          <article className="kpi-card panel"><span className="kpi-icon kpi-emerald"><ScanSearch size={17} /></span><span className="kpi-label">TOTAL SCANS</span><strong>{data.total_scans}</strong><small>Recorded locally</small></article>
          <article className="kpi-card panel"><span className="kpi-icon kpi-rose"><AlertTriangle size={17} /></span><span className="kpi-label">HIGH RISK</span><strong>{highRisk}</strong><small>{ratio}% of recorded scans</small></article>
          <article className="kpi-card panel"><span className="kpi-icon kpi-amber"><Activity size={17} /></span><span className="kpi-label">NEEDS REVIEW</span><strong>{suspicious}</strong><small>Suspicious verdicts</small></article>
          <article className="kpi-card panel"><span className="kpi-icon kpi-emerald"><ShieldCheck size={17} /></span><span className="kpi-label">NO KNOWN FLAGS</span><strong>{safe}</strong><small>Not a safety guarantee</small></article>
        </section>

        <section className="chart-grid">
          <article className="panel chart-panel"><div className="section-title-row"><div><span className="eyebrow">SCAN MIX</span><h3>Scans by category</h3></div><span className="chart-unit">COUNT</span></div>{data.categories?.length ? <div className="chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.categories} margin={{ top: 10, right: 12, bottom: 4, left: -18 }}><CartesianGrid stroke="#253343" strokeDasharray="3 4" vertical={false} /><XAxis dataKey="name" tick={{ fill: '#8fa0b0', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fill: '#708196', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: '#1e293b' }} contentStyle={{ background: '#111827', border: '1px solid #334155', borderRadius: 4, color: '#e5e7eb' }} /><Bar dataKey="count" name="Scans" radius={[3, 3, 0, 0]}>{data.categories.map((item, index) => <Cell key={item.name} fill={categoryColors[index % categoryColors.length]} />)}</Bar></BarChart></ResponsiveContainer></div> : <EmptyChart label="Category counts appear after the first scan." />}</article>
          <article className="panel chart-panel"><div className="section-title-row"><div><span className="eyebrow">VERDICT MIX</span><h3>Risk distribution</h3></div><span className="chart-unit">SCANS</span></div>{risk.length ? <div className="risk-chart-layout"><div className="risk-pie"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={risk} dataKey="count" nameKey="name" innerRadius="63%" outerRadius="88%" paddingAngle={4} stroke="none">{risk.map((entry) => <Cell key={entry.name} fill={riskColors[entry.name] || '#64748b'} />)}</Pie><Tooltip contentStyle={{ background: '#111827', border: '1px solid #334155', borderRadius: 4, color: '#e5e7eb' }} /></PieChart></ResponsiveContainer><div className="pie-total"><strong>{data.total_scans}</strong><span>SCANS</span></div></div><div className="risk-legend">{['HIGH RISK', 'SUSPICIOUS', 'SAFE'].map((name) => <div key={name}><i style={{ background: riskColors[name] }} /><span>{name}</span><b>{risk.find((entry) => entry.name === name)?.count || 0}</b></div>)}</div></div> : <EmptyChart label="Risk distribution appears after the first scan." />}</article>
        </section>
        <section className="panel trend-panel"><div className="section-title-row"><div><span className="eyebrow">RECENT ACTIVITY</span><h3>Daily scan volume</h3></div><span className="chart-unit">LAST 14 DAYS</span></div>{data.daily_trend?.length ? <div className="chart-box trend-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.daily_trend} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}><CartesianGrid stroke="#253343" strokeDasharray="3 4" vertical={false} /><XAxis dataKey="date" tickFormatter={(value) => value.slice(5)} tick={{ fill: '#8fa0b0', fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fill: '#708196', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: '#111827', border: '1px solid #334155', borderRadius: 4, color: '#e5e7eb' }} /><Bar dataKey="count" name="Scans" fill="#10b981" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyChart label="Daily activity will appear here as scans are recorded." />}</section>
      </>}
    </div>
  )
}