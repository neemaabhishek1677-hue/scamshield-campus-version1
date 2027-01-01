const colorByVerdict = {
  SAFE: '#10b981',
  SUSPICIOUS: '#f59e0b',
  'HIGH RISK': '#f43f5e',
}

export default function RiskGauge({ score = 0, verdict = 'SAFE', size = 176 }) {
  const radius = 72
  const circumference = Math.PI * radius * 2
  const normalizedScore = Math.max(0, Math.min(100, Number(score) || 0))
  const offset = circumference * (1 - normalizedScore / 100)
  const color = colorByVerdict[verdict] || colorByVerdict.SUSPICIOUS

  return (
    <div className="risk-gauge-block" style={{ width: size }} role="img" aria-label={`${verdict}, risk score ${normalizedScore} out of 100`}>
      <svg className="risk-gauge-svg" viewBox="0 0 180 180" aria-hidden="true">
        <circle className="risk-gauge-track" cx="90" cy="90" r={radius} />
        <circle className="risk-gauge-progress" cx="90" cy="90" r={radius} style={{ stroke: color, strokeDasharray: circumference, strokeDashoffset: offset }} />
        <circle className="risk-gauge-center" cx="90" cy="90" r="58" />
      </svg>
      <div className="risk-gauge-copy"><strong>{normalizedScore}</strong><span>RISK / 100</span></div>
      <span className="risk-gauge-caption">Campus Trust Score</span>
    </div>
  )
}