// Landing page: 3D jungle hero, play as guest / log in / register
import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Gamepad2, LogIn, UserPlus } from 'lucide-react'
import GameButton from '../components/GameButton'
import GoogleAuthButton from '../components/GoogleAuthButton'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../services/api'
import { MODES } from '../services/game'
import { savedTheme } from '../services/themes'

const JungleScene = lazy(() => import('../three/JungleScene'))

const FEATURES = [
  { emoji: '🌍', title: '5 Worlds', text: 'Jungle, River, Volcano, Treasure and Mystery - 15 levels to unlock.' },
  {
    emoji: '🍌',
    title: 'Banana API puzzles',
    text: 'Live picture puzzles from the University of Bedfordshire Banana API.',
  },
  { emoji: '🏆', title: 'Compete', text: 'Leaderboards, achievements, streaks and a monkey accessory shop.' },
]

export default function Landing() {
  const { user, playAsGuest } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleGuest = async () => {
    setBusy(true)
    setError('')
    try {
      await playAsGuest()
      navigate('/dashboard')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="vines" />
      <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-6 px-4 pt-10 md:grid-cols-2 md:pt-16">
        <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring' }}>
          <p className="mb-2 inline-block rounded-full bg-banana-400/20 px-4 py-1 font-semibold text-banana-300">
            A jungle quiz adventure
          </p>
          <h1 className="text-outline text-6xl font-bold leading-none text-banana-300 md:text-7xl">
            Monkey <span className="text-leaf-400">Quest</span>
          </h1>
          <p className="mt-4 max-w-md text-lg text-white/80">
            Help your monkey collect bananas by answering questions, cracking Banana puzzles and unlocking magical
            worlds.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {user ? (
              <GameButton size="lg" to="/dashboard">
                <Gamepad2 /> Continue as {user.profile.display_name}
              </GameButton>
            ) : (
              <>
                <GameButton size="lg" onClick={handleGuest} disabled={busy}>
                  <Gamepad2 /> {busy ? 'Starting…' : 'Play as guest'}
                </GameButton>
                <GameButton size="lg" variant="leaf" to="/register">
                  <UserPlus /> Create account
                </GameButton>
                <GameButton size="lg" variant="ghost" to="/login">
                  <LogIn /> Log in
                </GameButton>
                <div className="w-full max-w-xs pt-1">
                  <GoogleAuthButton onSuccess={() => navigate('/dashboard')} onError={setError} />
                </div>
              </>
            )}
          </div>
          {error && <p className="mt-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
        </motion.div>

        <Suspense fallback={<div className="h-[380px] md:h-[480px]" />}>
          <JungleScene
            className="h-[380px] cursor-grab md:h-[480px]"
            bananas={6}
            theme={user?.profile?.theme || savedTheme()}
            monkeyColor={user?.profile?.monkey_color}
          />
        </Suspense>
      </div>

      <section className="relative z-10 mx-auto grid max-w-6xl gap-4 px-4 pb-6 md:grid-cols-3">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + i * 0.1 }}
            className="glass rounded-3xl p-5"
          >
            <div className="text-4xl">{f.emoji}</div>
            <h3 className="mt-2 text-xl font-bold text-banana-300">{f.title}</h3>
            <p className="text-white/75">{f.text}</p>
          </motion.div>
        ))}
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-4 pb-14">
        <div className="flex flex-wrap justify-center gap-2">
          {Object.values(MODES)
            .filter((m) => !m.hidden)
            .map((m) => (
              <span key={m.name} className="glass rounded-full px-4 py-2 font-semibold">
                {m.emoji} {m.name}
              </span>
            ))}
        </div>
        <p className="mt-8 text-center text-sm text-white/50">
          <Link to="/privacy" className="hover:underline">
            Privacy policy
          </Link>{' '}
          · Puzzles by the UoB Banana API · CIS046-3 project
        </p>
      </section>
    </div>
  )
}
