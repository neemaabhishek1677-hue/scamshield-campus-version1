import { Check, ClipboardCopy, ShieldAlert } from 'lucide-react'
import { useState } from 'react'

function reportText(result) {
  const flags = result.red_flags.length
    ? result.red_flags.map((flag) => `- ${flag.severity}: ${flag.title}\n  Evidence: ${flag.evidence}`).join('\n')
    : '- No known red flags matched.'
  return [
    'SCAMSHIELD CAMPUS SCAN SUMMARY',
    `Type: ${result.scan_type}`,
    `Risk score: ${result.risk_score}/100 (${result.verdict})`,
    `Summary: ${result.summary}`,
    'Red flags:', flags,
    'Recommended actions:', ...result.recommended_actions.map((action) => `- ${action}`),
    `Reference: ${result.metadata.target}`,
    'This automated report is an aid to review, not a verified finding of fraud.',
  ].join('\n')
}

export default function ActionCard({ result }) {
  const [copied, setCopied] = useState(false)

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(reportText(result))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="actions-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">What to do next</span>
          <h3>Protect your next move</h3>
        </div>
        <button className="copy-button" type="button" onClick={copyReport}>
          {copied ? <Check size={16} /> : <ClipboardCopy size={16} />}
          <span>{copied ? 'Copied' : 'Copy report'}</span>
        </button>
      </div>
      <ol className="action-list">
        {result.recommended_actions.map((action, index) => (
          <li key={`${index}-${action}`}><span>{String(index + 1).padStart(2, '0')}</span>{action}</li>
        ))}
      </ol>
      <div className="report-note"><ShieldAlert size={15} /> Share with cybercrime.gov.in or your college placement cell.</div>
    </section>
  )
}