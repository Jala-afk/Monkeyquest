// Pause menu shown while a game is paused. The server has stopped the clock and hidden the question.
import { motion } from 'framer-motion'
import { LogOut, Play } from 'lucide-react'
import BackButton from './BackButton'
import GameButton from './GameButton'
import { AudioSettings } from './AppearanceSettings'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

export default function PauseMenu({ pausesLeft, onResume, onQuit, busy }) {
  const { user, setProfile } = useAuth()

  const update = async (changes) => {
    const before = user.profile
    setProfile({ ...before, ...changes })
    try {
      const res = await api.patch('/api/profile/me', changes)
      setProfile(res.data)
    } catch {
      setProfile(before)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <div className="vines" />
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass relative z-10 w-full max-w-lg rounded-3xl p-8 text-center"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <div className="mb-2 text-left">
          <BackButton onClick={onQuit} label="Back" />
        </div>
        <motion.div
          className="text-7xl"
          animate={{ rotate: [0, -6, 6, 0] }}
          transition={{ repeat: Infinity, duration: 3 }}
        >
          🙈
        </motion.div>
        <h1 id="pause-title" className="text-outline text-5xl font-bold text-banana-300">
          Paused
        </h1>
        <p className="mt-1 text-white/70">
          The clock is stopped and the question is hidden. Pauses left in this game: <b>{pausesLeft}</b>
        </p>
        <div className="my-6 text-left">
          <AudioSettings update={update} />
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <GameButton size="lg" variant="leaf" onClick={onResume} disabled={busy} autoFocus>
            <Play className="fill-current" /> Resume <kbd className="text-sm opacity-60">Esc</kbd>
          </GameButton>
          <GameButton size="lg" variant="ghost" onClick={onQuit} disabled={busy}>
            <LogOut /> Quit game
          </GameButton>
        </div>
      </motion.div>
    </div>
  )
}
