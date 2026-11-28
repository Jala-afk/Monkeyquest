// Chunky "3D" game button with a pressed-down effect
import { Link } from 'react-router-dom'
import { sounds } from '../audio/soundManager'

const VARIANTS = {
  banana: 'bg-banana-400 text-jungle-950 shadow-[0_6px_0_var(--color-banana-700)] hover:bg-banana-300',
  leaf: 'bg-leaf-500 text-jungle-950 shadow-[0_6px_0_var(--color-jungle-600)] hover:bg-leaf-400',
  ghost: 'bg-white/10 text-white shadow-[0_6px_0_rgba(0,0,0,0.3)] hover:bg-white/20',
  danger: 'bg-red-500 text-white shadow-[0_6px_0_#991b1b] hover:bg-red-400',
  sky: 'bg-sky-400 text-jungle-950 shadow-[0_6px_0_#0369a1] hover:bg-sky-300',
}

const SIZES = {
  sm: 'px-4 py-2 text-sm rounded-xl',
  md: 'px-6 py-3 text-base rounded-2xl',
  lg: 'px-8 py-4 text-xl rounded-2xl',
}

export default function GameButton({
  variant = 'banana',
  size = 'md',
  to,
  className = '',
  children,
  onClick,
  ...props
}) {
  const handleClick = (e) => {
    sounds.click()
    onClick?.(e)
  }
  const classes = `inline-flex cursor-pointer select-none items-center justify-center gap-2 font-bold transition
    active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50
    disabled:active:translate-y-0 ${VARIANTS[variant]} ${SIZES[size]} ${className}`
  if (to) {
    return (
      <Link to={to} className={classes} onClick={handleClick} {...props}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" className={classes} onClick={handleClick} {...props}>
      {children}
    </button>
  )
}
