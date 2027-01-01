import { FileText, Link2, Mic2 } from 'lucide-react'

const tabs = [
  { id: 'url', label: 'Link scan', icon: Link2 },
  { id: 'document', label: 'Offer document', icon: FileText },
  { id: 'audio', label: 'Voice note', icon: Mic2 },
]

export default function ScanTabs({ active, onChange }) {
  return (
    <div className="scan-tabs" role="tablist" aria-label="Choose what to scan">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          className={`scan-tab ${active === id ? 'is-active' : ''}`}
          key={id}
          type="button"
          role="tab"
          aria-selected={active === id}
          onClick={() => onChange(id)}
        >
          <Icon size={17} strokeWidth={1.8} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}