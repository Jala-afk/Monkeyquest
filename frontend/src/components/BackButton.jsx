// Consistent Back button for every screen
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { sounds } from '../audio/soundManager'

export default function BackButton({ fallback = '/', label = 'Back', onClick, className = '' }) {
  const navigate = useNavigate()
  const location = useLocation()

  const handleClick = () => {
    sounds.click()
    if (onClick) {
      onClick()
      return
    }
    if (location.key !== 'default') navigate(-1)
    else navigate(fallback)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-sm font-semibold text-white/85 transition hover:bg-white/20 hover:text-white ${className}`}
    >
      <ArrowLeft className="h-4 w-4" /> {label}
    </button>
  )
}
