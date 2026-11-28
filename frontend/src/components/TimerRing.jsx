// Circular countdown timer
export default function TimerRing({ seconds, total, size = 76 }) {
  const r = (size - 10) / 2
  const circumference = 2 * Math.PI * r
  const ratio = total ? Math.max(0, seconds / total) : 0
  const color = ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#facc15' : '#ef4444'
  return (
    <div className="relative" style={{ width: size, height: size }} aria-label={`${Math.ceil(seconds)} seconds left`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(0,0,0,0.3)" strokeWidth="8" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth="8"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          style={{ transition: 'stroke-dashoffset 0.25s linear, stroke 0.3s' }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold" style={{ color }}>
        {Math.ceil(seconds)}
      </span>
    </div>
  )
}
