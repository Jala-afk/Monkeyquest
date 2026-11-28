// Small strength meter shown under new-password fields
import { passwordStrength } from '../services/validation'

const LABELS = ['Too weak', 'Weak', 'Okay', 'Strong', 'Very strong']
const COLORS = ['bg-red-500', 'bg-orange-400', 'bg-banana-400', 'bg-leaf-400', 'bg-leaf-500']

export default function PasswordStrength({ password }) {
  if (!password) return null
  const score = passwordStrength(password)
  return (
    <div className="-mt-2 mb-4" aria-live="polite">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < score ? COLORS[score] : 'bg-white/15'}`} />
        ))}
      </div>
      <span className="text-xs text-white/60">Password strength: {LABELS[score]}</span>
    </div>
  )
}
