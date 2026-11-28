// Small shared UI pieces
import { motion } from 'framer-motion'
import { Star } from 'lucide-react'

export function PageTitle({ emoji, title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-outline text-4xl font-bold text-banana-300">
          {emoji} {title}
        </h1>
        {subtitle && <p className="text-white/70">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

export function Stars({ count, max = 3, size = 'h-5 w-5' }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${count} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <Star key={i} className={`${size} ${i < count ? 'fill-banana-400 text-banana-400' : 'text-white/25'}`} />
      ))}
    </span>
  )
}

export function ProgressBar({ value, max, color = 'bg-banana-400' }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-black/30">
      <motion.div
        className={`h-full rounded-full ${color}`}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </div>
  )
}

export function ErrorBox({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="glass mb-4 flex items-center justify-between gap-3 rounded-2xl border-red-400/40 px-4 py-3 text-red-200">
      <span>⚠️ {message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="cursor-pointer font-bold underline">
          Retry
        </button>
      )}
    </div>
  )
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-white/70">
      <motion.span
        className="text-3xl"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }}
      >
        🍌
      </motion.span>
      {label}
    </div>
  )
}
