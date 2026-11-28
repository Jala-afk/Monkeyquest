// Shared layout + input for the login and registration screens
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Eye, EyeOff } from 'lucide-react'
import BackButton from './BackButton'

export function AuthCard({ title, subtitle, children, footer, backFallback = '/' }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <div className="vines" />
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 140 }}
        className="glass relative z-10 w-full max-w-md rounded-3xl p-8"
      >
        <div className="mb-2">
          <BackButton fallback={backFallback} />
        </div>
        <Link to="/" className="mb-2 block text-center text-6xl">
          🐒
        </Link>
        <h1 className="text-center text-3xl font-bold text-banana-300">{title}</h1>
        <p className="mb-6 text-center text-white/70">{subtitle}</p>
        {children}
        {footer && <div className="mt-6 text-center text-white/70">{footer}</div>}
      </motion.div>
    </div>
  )
}

export function Field({ label, type = 'text', error, ...props }) {
  const [show, setShow] = useState(false)
  const isPassword = type === 'password'
  return (
    <label className="mb-4 block">
      <span className="mb-1 block font-semibold text-white/90">{label}</span>
      <div className="relative">
        <input
          type={isPassword && show ? 'text' : type}
          className={`w-full rounded-2xl border-2 bg-white/10 px-4 py-3 text-white placeholder-white/40 outline-none transition focus:bg-white/15 ${
            error ? 'border-red-400' : 'border-white/15 focus:border-banana-300'
          }`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-white/60 hover:text-white"
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        )}
      </div>
      {error && <span className="mt-1 block text-sm text-red-300">{error}</span>}
    </label>
  )
}

export function SelectField({ label, error, options, placeholder = 'Choose…', ...props }) {
  return (
    <label className="mb-4 block">
      <span className="mb-1 block font-semibold text-white/90">{label}</span>
      <select
        className={`w-full cursor-pointer rounded-2xl border-2 bg-jungle-900 px-4 py-3 text-white outline-none transition ${
          error ? 'border-red-400' : 'border-white/15 focus:border-banana-300'
        }`}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      {error && <span className="mt-1 block text-sm text-red-300">{error}</span>}
    </label>
  )
}
