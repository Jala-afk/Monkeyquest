// Results screen after a game
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, CircleCheck, CircleX, Home, RotateCcw, SkipForward, Swords, Timer } from 'lucide-react'
import GameButton from '../components/GameButton'
import { ErrorBox, Spinner, Stars } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'
import { errorMessage } from '../services/api'
import { MODES, startGame } from '../services/game'

export default function Results() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const { data: s, error, loading } = useApi(`/api/game/${sessionId}/summary`)
  const [busy, setBusy] = useState(false)
  const [startError, setStartError] = useState('')

  useEffect(() => {
    refreshUser().catch(() => {})
  }, [refreshUser])

  if (loading && !s) return <Spinner label="Counting bananas…" />
  if (!s) return <ErrorBox message={error} />

  const mode = MODES[s.mode]
  const won = s.passed === true
  const lost = s.passed === false
  const c = s.challenge
  const challengeTitles = { won: 'You won the challenge!', lost: 'Challenge lost', draw: "It's a draw!" }
  const title = c
    ? challengeTitles[c.result] || 'Score sent!'
    : s.mode === 'adventure'
      ? won
        ? 'Level complete!'
        : 'Level failed'
      : s.status === 'failed'
        ? 'Game over!'
        : 'Well played!'

  const play = async (levelId) => {
    setBusy(true)
    setStartError('')
    try {
      const id = await startGame(s.mode, levelId)
      navigate(`/play/${id}`)
    } catch (err) {
      setStartError(errorMessage(err))
      setBusy(false)
    }
  }

  const stat = (label, value) => (
    <div className="rounded-2xl bg-black/20 px-4 py-3 text-center">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-white/60">{label}</div>
    </div>
  )

  return (
    <div className="mx-auto max-w-3xl">
      <ErrorBox message={startError} />
      <motion.section
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 120 }}
        className="glass rounded-3xl p-8 text-center"
      >
        <motion.div
          className="text-8xl"
          animate={won || c?.result === 'won' ? { y: [0, -30, 0], rotate: [0, -10, 10, 0] } : { rotate: [0, -8, 8, 0] }}
          transition={{ repeat: won || c?.result === 'won' ? 3 : 1, duration: 0.8 }}
        >
          {won || c?.result === 'won' ? '🏆' : lost || c?.result === 'lost' ? '🙈' : mode.emoji}
        </motion.div>
        <h1 className="text-outline mt-2 text-5xl font-bold text-banana-300">{title}</h1>
        {s.level && (
          <p className="mt-1 text-lg text-white/75">
            {s.level.world_emoji} {s.level.world_name} · Level {s.level.level_number}: {s.level.level_name}
          </p>
        )}
        {s.passed !== null && (
          <div className="mt-4 flex justify-center">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.4 + i * 0.25, type: 'spring' }}
              >
                <Stars count={i < s.stars ? 1 : 0} max={1} size="h-14 w-14" />
              </motion.span>
            ))}
          </div>
        )}
        {lost && s.level && <p className="mt-2 text-white/70">You need {s.level.pass_percent}% correct to pass.</p>}
        {c && (
          <div className="mx-auto mt-4 flex max-w-md items-center justify-around rounded-2xl bg-black/25 p-4">
            <div>
              <p className="text-sm text-white/60">You</p>
              <p className="text-3xl font-bold text-banana-300">{c.my_score ?? s.score}</p>
            </div>
            <Swords className="h-8 w-8 text-white/50" />
            <div>
              <p className="text-sm text-white/60">
                {c.opponent.avatar} {c.opponent.display_name}
              </p>
              <p className="text-3xl font-bold">{c.their_score ?? '?'}</p>
            </div>
          </div>
        )}
        {c && c.status === 'pending' && (
          <p className="mt-2 text-white/70">
            Waiting for {c.opponent.display_name} to play the same questions. Check the Friends page later!
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {stat('Score', s.score)}
          {stat('Correct', `${s.correct_count}/${s.mode === 'time_attack' ? s.answered_count : s.total}`)}
          {stat('Best streak', `🔥 ${s.best_streak}`)}
          {stat('XP', `+${s.xp_earned}`)}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          className="mt-4 rounded-2xl bg-banana-400/20 p-4 text-2xl font-bold text-banana-300"
        >
          +{s.bananas_earned} 🍌 collected
          {Object.entries(s.bonus).map(([k, v]) => (
            <span key={k} className="block text-sm font-semibold text-banana-200">
              includes {k === 'daily_bonus' ? 'daily challenge bonus' : 'level completion bonus'} +{v}
            </span>
          ))}
        </motion.div>

        {s.achievements.length > 0 && (
          <div className="mt-4">
            <h2 className="mb-2 font-bold">New achievements!</h2>
            <div className="flex flex-wrap justify-center gap-2">
              {s.achievements.map((a) => (
                <span key={a.code} className="rounded-2xl bg-white/15 px-4 py-2 font-semibold">
                  {a.icon} {a.name} <span className="text-banana-300">+{a.reward_bananas}🍌</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {c && (
            <GameButton size="lg" variant="leaf" to="/friends">
              <Swords /> Friends
            </GameButton>
          )}
          {won && s.level?.next_level_id && (
            <GameButton size="lg" variant="leaf" disabled={busy} onClick={() => play(s.level.next_level_id)}>
              Next level <ArrowRight />
            </GameButton>
          )}
          {!c && (
            <GameButton size="lg" disabled={busy} onClick={() => play(s.level?.level_id ?? null)}>
              <RotateCcw /> Play again
            </GameButton>
          )}
          <GameButton size="lg" variant="ghost" to="/dashboard">
            <Home /> Dashboard
          </GameButton>
        </div>
      </motion.section>

      <section className="glass mt-6 rounded-3xl p-6">
        <h2 className="mb-3 text-xl font-bold">Your answers</h2>
        <ol className="space-y-2">
          {s.answers.map((a, i) => (
            <li key={i} className="flex items-center gap-3 rounded-xl bg-black/20 px-4 py-2">
              {a.skipped ? (
                <SkipForward className="h-5 w-5 shrink-0 text-white/50" />
              ) : a.timed_out ? (
                <Timer className="h-5 w-5 shrink-0 text-orange-300" />
              ) : a.correct ? (
                <CircleCheck className="h-5 w-5 shrink-0 text-leaf-400" />
              ) : (
                <CircleX className="h-5 w-5 shrink-0 text-red-400" />
              )}
              <span className="flex-1 truncate">
                {a.kind === 'banana' ? '🍌 ' : ''}
                {a.text}
              </span>
              <span className="text-sm text-white/50">{(a.time_ms / 1000).toFixed(1)}s</span>
              <span className="w-14 text-right font-bold text-banana-300">+{a.points}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
