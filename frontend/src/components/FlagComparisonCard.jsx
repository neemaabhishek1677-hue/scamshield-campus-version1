import { ArrowRight, BadgeCheck, CircleAlert } from 'lucide-react'

export default function FlagComparisonCard({ flags = [] }) {
  if (!flags.length) {
    return <div className="comparison-empty"><BadgeCheck size={17} /><span>No known risk patterns matched this submission.</span></div>
  }

  return (
    <div className="comparison-list">
      {flags.map((flag, index) => (
        <article className="comparison-row" key={`${flag.code}-${index}`}>
          <div className="comparison-side risk-side">
            <div className="comparison-heading"><CircleAlert size={15} /><span>RED FLAG</span><b className={`severity-chip severity-${flag.severity.toLowerCase()}`}>{flag.severity}</b></div>
            <h4>{flag.title}</h4>
            <blockquote>{flag.evidence}</blockquote>
            <p>{flag.explanation}</p>
          </div>
          <div className="comparison-divider"><ArrowRight size={15} /></div>
          <div className="comparison-side legit-side">
            <div className="comparison-heading"><BadgeCheck size={15} /><span>LEGITIMATE PRACTICE</span></div>
            <p>{flag.legit_contrast || 'Verify the organization through its official website and independently listed contacts.'}</p>
          </div>
        </article>
      ))}
    </div>
  )
}