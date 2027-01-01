const FLAG_PATTERN = /(\[\[FLAG\]\][\s\S]*?\[\[\/FLAG\]\])/g

export default function EvidenceHighlighter({ text = '' }) {
  if (!text) return <p className="evidence-empty">No source text was available for highlighting.</p>

  const parts = text.split(FLAG_PATTERN)
  return (
    <div className="evidence-viewer" aria-label="Highlighted evidence">
      {parts.map((part, index) => {
        const flagged = part.startsWith('[[FLAG]]') && part.endsWith('[[/FLAG]]')
        const content = flagged ? part.slice(8, -9) : part
        return flagged
          ? <mark className="evidence-mark" key={`flag-${index}`}>{content}</mark>
          : <span className="evidence-text" key={`text-${index}`}>{content}</span>
      })}
    </div>
  )
}