import { AlertTriangle, CheckCircle2 } from 'lucide-react'

export default function FlagList({ flags = [] }) {
  if (!flags.length) {
    return (
      <div className="no-flags">
        <CheckCircle2 size={18} />
        <span>No known red flags matched this scan.</span>
      </div>
    )
  }

  return (
    <div className="flag-list">
      {flags.map((flag, index) => (
        <article className="flag-item" key={`${flag.code}-${index}`}>
          <div className="flag-topline">
            <AlertTriangle size={15} aria-hidden="true" />
            <h4>{flag.title}</h4>
            <span className={`severity severity-${flag.severity.toLowerCase()}`}>{flag.severity}</span>
          </div>
          <blockquote>{flag.evidence}</blockquote>
          <p>{flag.explanation}</p>
        </article>
      ))}
    </div>
  )
}