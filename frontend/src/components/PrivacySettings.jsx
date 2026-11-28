// Privacy centre: visibility choices, download my data, delete my account
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, Eye, EyeOff, FileText, Trash2, Trophy } from 'lucide-react'
import GameButton from './GameButton'
import { Field } from './AuthCard'
import { useAuth } from '../context/AuthContext'
import api, { clearToken, errorMessage } from '../services/api'
import { toast } from '../services/toast'

export function Toggle({ checked, onChange, label, description, icon: Icon }) {
  return (
    <label className="flex cursor-pointer items-center gap-4 rounded-2xl bg-black/20 px-5 py-4">
      <Icon className="h-6 w-6 shrink-0 text-banana-300" />
      <span className="flex-1">
        <span className="block font-bold">{label}</span>
        <span className="text-sm text-white/60">{description}</span>
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-8 w-14 shrink-0 rounded-full bg-white/20 transition peer-checked:bg-leaf-500 after:absolute after:left-1 after:top-1 after:h-6 after:w-6 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-6 peer-focus-visible:ring-2 peer-focus-visible:ring-banana-300" />
    </label>
  )
}

function DeleteAccountDialog({ onClose }) {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await api.post('/api/privacy/delete-account', {
        confirm,
        password: user.is_guest || user.auth_provider === 'google' ? null : password,
      })
      clearToken()
      navigate('/', { replace: true })
      setUser(null)
      toast('Your account and all its data were deleted', 'info')
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="glass-strong w-full max-w-md rounded-3xl p-6"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
      >
        <div className="mb-2 text-5xl">🙈</div>
        <h2 id="delete-title" className="text-2xl font-bold text-red-300">
          Delete your account?
        </h2>
        <p className="mb-4 text-white/75">
          This permanently removes your profile, progress, games, achievements, bananas and friends. It cannot be
          undone.
        </p>
        <Field
          label="Type DELETE to confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="off"
        />
        {!user.is_guest && user.auth_provider !== 'google' && (
          <Field
            label="Your password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        )}
        {error && <p className="mb-3 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
        <div className="flex gap-3">
          <GameButton variant="ghost" className="flex-1" onClick={onClose}>
            Keep my account
          </GameButton>
          <GameButton
            variant="danger"
            className="flex-1"
            disabled={busy || confirm !== 'DELETE' || (!user.is_guest && user.auth_provider !== 'google' && !password)}
            onClick={remove}
          >
            <Trash2 className="h-5 w-5" /> {busy ? 'Deleting…' : 'Delete forever'}
          </GameButton>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function PrivacySettings({ update }) {
  const { user } = useAuth()
  const [deleting, setDeleting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const p = user.profile

  const download = async () => {
    setDownloading(true)
    try {
      const res = await api.get('/api/privacy/export', { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `monkey-quest-data-${user.username}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast('Your data was downloaded')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-3">
      <Toggle
        icon={Trophy}
        label="Show me on leaderboards"
        description="When off, other players will not see your name or scores in the rankings"
        checked={p.show_on_leaderboard}
        onChange={(v) => update({ show_on_leaderboard: v })}
      />
      <Toggle
        icon={p.public_profile ? Eye : EyeOff}
        label="Public profile"
        description="When off, other players cannot open your profile or compare stats with you"
        checked={p.public_profile}
        onChange={(v) => update({ public_profile: v })}
      />
      <div className="flex flex-wrap gap-3 pt-2">
        <GameButton variant="sky" size="sm" onClick={download} disabled={downloading}>
          <Download className="h-4 w-4" /> {downloading ? 'Preparing…' : 'Download my data'}
        </GameButton>
        <GameButton variant="ghost" size="sm" to="/privacy">
          <FileText className="h-4 w-4" /> Privacy policy
        </GameButton>
        <GameButton variant="danger" size="sm" onClick={() => setDeleting(true)}>
          <Trash2 className="h-4 w-4" /> Delete my account
        </GameButton>
      </div>
      <p className="text-xs text-white/50">
        We never sell or share your data. See the{' '}
        <Link to="/privacy" className="underline">
          privacy policy
        </Link>{' '}
        for what we store and why.
      </p>
      <AnimatePresence>{deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}</AnimatePresence>
    </div>
  )
}
