import { Check, Clipboard, FileWarning, MessageCircle, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'

const tabs = [
  { id: 'cybercrime_draft', label: '1930 / Cybercrime', icon: FileWarning },
  { id: 'whatsapp_alert', label: 'Class alert', icon: MessageCircle },
  { id: 'safe_reply', label: 'Safe reply', icon: ShieldCheck },
]

export default function ActionKitModal({ reportKit, onClose }) {
  const [active, setActive] = useState(tabs[0].id)
  const [copied, setCopied] = useState(false)
  const content = reportKit?.[active] || ''

  async function copyText() {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="action-modal" role="dialog" aria-modal="true" aria-labelledby="action-kit-title">
        <header className="modal-header">
          <div><span className="eyebrow">NEXT STEPS</span><h2 id="action-kit-title">Official action kit</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close action kit"><X size={18} /></button>
        </header>
        <div className="kit-tabs" role="tablist" aria-label="Report templates">
          {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={active === id} className={active === id ? 'kit-tab selected' : 'kit-tab'} onClick={() => { setActive(id); setCopied(false) }}><Icon size={15} /><span>{label}</span></button>)}
        </div>
        <div className="kit-copy" role="tabpanel"><p>{content}</p></div>
        <footer className="modal-footer"><span>Review and remove personal information before sending.</span><button className="button button-primary" type="button" onClick={copyText}>{copied ? <Check size={16} /> : <Clipboard size={16} />}{copied ? 'Copied' : 'Copy template'}</button></footer>
      </section>
    </div>
  )
}