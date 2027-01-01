import { LoaderCircle, ScanSearch } from 'lucide-react'

export default function LoadingScanOverlay({ label = 'Analyzing submission' }) {
  return (
    <div className="scan-loading" role="status" aria-live="polite">
      <div className="scan-loading-icon"><ScanSearch size={22} /><LoaderCircle className="loading-spin" size={14} /></div>
      <div><strong>{label}</strong><span>Checking indicators and assembling evidence</span></div>
      <div className="loading-meter"><i /></div>
    </div>
  )
}