// Main game dashboard: monkey, bananas, level, XP, daily challenge, achievements, modes
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Play, Trophy } from 'lucide-react'
import GameButton from '../components/GameButton'
import Tutorial from '../components/Tutorial'
import MonkeyAvatar from '../components/MonkeyAvatar'
import { ErrorBox, ProgressBar, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'
import api, { errorMessage } from '../services/api'
import { PLAYABLE_MODES, startGame } from '../services/game'
import { toast } from '../services/toast'

const JungleScene = lazy(() => import('../three/JungleScene'))

function Stat({ emoji, label, value }) {
  return (
    <div className="glass rounded-2xl px-4 py-3 text-center">
      <div className="text-2xl">{emoji}</div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-white/60">{label}</div>
    </div>
  )
}

export default function Dashboard() {
  const { user, setProfile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { data, error, loading, reload } = useApi('/api/dashboard')
  const [starting, setStarting] = useState('')
  const [startError, setStartError] = useState('')
  const p = user.profile
  const [params, setParams] = useSearchParams()
  const showTutorial = !p.onboarded || params.get('tutorial') === '1'

  const closeTutorial = async () => {
    if (params.get('tutorial')) setParams({}, { replace: true })
    if (!p.onboarded) {
      setProfile({ ...p, onboarded: true })
      api.patch('/api/profile/me', { onboarded: true }).catch(() => {})
    }
  }

  // show a message passed from another page (e.g. after a password reset) once
  const shownToast = useRef(false)
  useEffect(() => {
    if (location.state?.toast && !shownToast.current) {
      shownToast.current = true
      toast(location.state.toast)
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location, navigate])

  // keep the top bar in sync with the latest profile from the server
  useEffect(() => {
    if (data?.user?.profile) setProfile(data.user.profile)
  }, [data, setProfile])

  const play = async (mode, levelId = null) => {
    if (mode === 'adventure' && !levelId) return navigate('/worlds')
    setStarting(mode)
    setStartError('')
    try {
      const sessionId = await startGame(mode, levelId)
      navigate(`/play/${sessionId}`)
    } catch (err) {
      setStartError(errorMessage(err))
      setStarting('')
    }
  }

  if (loading && !data) return <Spinner label="Loading your jungle…" />

  const cont = data?.continue_level

  return (
    <div className="space-y-6">
      <AnimatePresence>{showTutorial && <Tutorial onClose={closeTutorial} />}</AnimatePresence>
      <ErrorBox message={error || startError} onRetry={error ? reload : undefined} />

      {user.is_guest && (
        <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border-banana-400/40 px-5 py-3">
          <span>
            🐵 You are playing as a <b>guest</b>. Create an account to keep your bananas and appear on the leaderboard.
          </span>
          <GameButton size="sm" to="/register">
            Save my progress
          </GameButton>
        </div>
      )}

      {/* Hero */}
      <section className="glass grid items-center gap-4 overflow-hidden rounded-3xl p-6 md:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="flex items-center gap-4">
            <MonkeyAvatar profile={p} size="lg" />
            <div>
              <p className="text-white/70">{p.games_played ? 'Welcome back,' : 'Welcome,'}</p>
              <h1 className="text-outline text-4xl font-bold text-banana-300">{p.display_name}</h1>
              <p className="font-semibold text-leaf-300">
                Level {p.level} explorer {data?.rank ? `· Rank #${data.rank}` : ''}
              </p>
            </div>
          </div>
          <div className="mt-5">
            <div className="mb-1 flex justify-between text-sm text-white/70">
              <span>XP to level {p.level + 1}</span>
              <span>
                {p.xp_into_level} / {p.xp_per_level}
              </span>
            </div>
            <ProgressBar value={p.xp_into_level} max={p.xp_per_level} color="bg-leaf-400" />
          </div>
          {cont && (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <GameButton size="lg" onClick={() => play('adventure', cont.id)} disabled={!!starting}>
                <Play className="fill-current" /> {starting === 'adventure' ? 'Starting…' : 'Continue adventure'}
              </GameButton>
              <span className="text-white/70">
                {cont.world_emoji} {cont.world_name} · Level {cont.number}: {cont.name}
              </span>
            </div>
          )}
        </div>
        <Suspense fallback={<div className="h-64" />}>
          <JungleScene
            className="h-64 md:h-72"
            monkeyColor={p.monkey_color}
            theme={p.theme}
            bananas={Math.min(8, 3 + p.level)}
          />
        </Suspense>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat emoji="🍌" label="Bananas" value={p.bananas} />
        <Stat emoji="✨" label="Total XP" value={p.xp} />
        <Stat emoji="⭐" label="Stars" value={`${data?.stars ?? 0}/${data?.max_stars ?? 45}`} />
        <Stat emoji="🗺️" label="Worlds open" value={`${data?.worlds_unlocked ?? 1}/${data?.worlds_total ?? 5}`} />
      </section>

      {/* Game modes */}
      <section>
        <h2 className="mb-3 text-2xl font-bold">Choose a game mode</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PLAYABLE_MODES.map(([key, m], i) => {
            const dailyDone = key === 'daily' && data?.daily?.completed
            return (
              <motion.button
                key={key}
                type="button"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                whileHover={{ y: -6 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => play(key)}
                disabled={!!starting}
                className="glass relative cursor-pointer overflow-hidden rounded-3xl p-5 text-left disabled:opacity-60"
                style={{ boxShadow: `inset 0 -6px 0 ${m.color}` }}
              >
                <div className="text-5xl">{m.emoji}</div>
                <h3 className="mt-2 text-xl font-bold">{starting === key ? 'Starting…' : m.name}</h3>
                <p className="text-sm text-white/70">{m.blurb}</p>
                {key === 'daily' && (
                  <span
                    className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-bold ${
                      dailyDone ? 'bg-leaf-500 text-jungle-950' : 'bg-sky-400 text-jungle-950'
                    }`}
                  >
                    {dailyDone ? '✓ Done today' : `+${data?.daily?.bonus_bananas ?? 15} 🍌 bonus`}
                  </span>
                )}
              </motion.button>
            )
          })}
        </div>
      </section>

      {/* Recent achievements */}
      <section className="glass rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Recent achievements</h2>
          <Link to="/achievements" className="flex items-center font-semibold text-banana-300 hover:underline">
            See all <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {data?.recent_achievements?.length ? (
          <div className="flex flex-wrap gap-3">
            {data.recent_achievements.map((a) => (
              <span key={a.code} className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2 font-semibold">
                <span className="text-2xl">{a.icon}</span> {a.name}
              </span>
            ))}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-white/60">
            <Trophy className="h-5 w-5" /> No achievements yet - finish a game to earn your first!
          </p>
        )}
      </section>
    </div>
  )
}
