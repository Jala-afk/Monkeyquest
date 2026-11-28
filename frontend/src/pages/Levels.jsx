// Level selection screen for one world
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Clock, Lock, Play } from 'lucide-react'
import GameButton from '../components/GameButton'
import { ErrorBox, PageTitle, Spinner, Stars } from '../components/ui'
import { useApi } from '../hooks/useApi'
import { errorMessage } from '../services/api'
import { startGame } from '../services/game'

export default function Levels() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data: worlds, error, loading, reload } = useApi('/api/worlds')
  const [starting, setStarting] = useState(null)
  const [startError, setStartError] = useState('')

  if (loading && !worlds) return <Spinner />
  const world = worlds?.find((w) => w.slug === slug)
  if (!world) {
    return (
      <div>
        <ErrorBox message={error || 'World not found'} onRetry={reload} />
        <GameButton to="/worlds" variant="ghost">
          <ArrowLeft /> Back to map
        </GameButton>
      </div>
    )
  }

  const play = async (level) => {
    setStarting(level.id)
    setStartError('')
    try {
      const sessionId = await startGame('adventure', level.id)
      navigate(`/play/${sessionId}`)
    } catch (err) {
      setStartError(errorMessage(err))
      setStarting(null)
    }
  }

  return (
    <div>
      <PageTitle emoji={world.emoji} title={world.name} subtitle={world.description} />
      <ErrorBox message={startError} />

      <div className="relative mx-auto flex max-w-2xl flex-col gap-6">
        {/* the dotted trail between levels */}
        <div className="absolute bottom-10 left-1/2 top-10 -z-0 w-1 -translate-x-1/2 border-l-4 border-dashed border-white/20" />
        {world.levels.map((level, i) => (
          <motion.div
            key={level.id}
            initial={{ opacity: 0, x: i % 2 ? 60 : -60 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.12, type: 'spring' }}
            className={`glass relative z-10 flex w-full items-center gap-4 rounded-3xl p-5 md:w-[85%] ${
              i % 2 ? 'self-end' : 'self-start'
            } ${!level.unlocked ? 'opacity-60' : ''}`}
            style={{ borderColor: level.completed ? world.theme_color : undefined }}
          >
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-3xl font-bold text-jungle-950"
              style={{ background: level.unlocked ? world.theme_color : '#555' }}
            >
              {level.unlocked ? level.number : <Lock />}
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold">{level.name}</h3>
              <div className="flex flex-wrap items-center gap-3 text-sm text-white/70">
                <Stars count={level.stars} />
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" /> {level.time_limit}s each
                </span>
                <span>{level.question_count} questions</span>
                <span>Pass: {level.pass_percent}%</span>
                {level.best_score > 0 && <span>Best: {level.best_score}</span>}
              </div>
            </div>
            {level.unlocked && (
              <GameButton onClick={() => play(level)} disabled={starting !== null} size="sm">
                <Play className="h-4 w-4 fill-current" />
                {starting === level.id ? '…' : level.completed ? 'Replay' : 'Play'}
              </GameButton>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  )
}
