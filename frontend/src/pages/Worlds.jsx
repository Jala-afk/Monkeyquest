// World selection screen
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { ErrorBox, PageTitle, ProgressBar, Spinner } from '../components/ui'
import { useApi } from '../hooks/useApi'

export default function Worlds() {
  const navigate = useNavigate()
  const { data: worlds, error, loading, reload } = useApi('/api/worlds')

  if (loading && !worlds) return <Spinner label="Unrolling the map…" />

  return (
    <div>
      <PageTitle emoji="🗺️" title="World Map" subtitle="Finish every level in a world to unlock the next one." />
      <ErrorBox message={error} onRetry={reload} />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {worlds?.map((w, i) => (
          <motion.button
            key={w.id}
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.08 }}
            whileHover={w.unlocked ? { y: -8, rotate: -1 } : {}}
            onClick={() => w.unlocked && navigate(`/worlds/${w.slug}`)}
            disabled={!w.unlocked}
            className="relative cursor-pointer overflow-hidden rounded-3xl p-6 text-left disabled:cursor-not-allowed"
            style={{
              background: `linear-gradient(150deg, ${w.theme_color}cc, ${w.theme_color}33 60%, rgba(0,0,0,0.35))`,
              boxShadow: `0 10px 0 ${w.theme_color}55`,
            }}
          >
            <div className="flex items-start justify-between">
              <span className="text-6xl drop-shadow-lg">{w.emoji}</span>
              <span className="rounded-full bg-black/30 px-3 py-1 text-sm font-bold">World {i + 1}</span>
            </div>
            <h2 className="text-outline mt-3 text-3xl font-bold">{w.name}</h2>
            <p className="mt-1 min-h-12 text-white/85">{w.description}</p>
            <div className="mt-4 flex items-center justify-between text-sm font-semibold">
              <span>
                ⭐ {w.stars} / {w.max_stars}
              </span>
              <span>{'🔥'.repeat(w.difficulty)}</span>
            </div>
            <div className="mt-2">
              <ProgressBar value={w.stars} max={w.max_stars} />
            </div>
            {w.completed && (
              <span className="absolute right-4 top-16 rotate-12 rounded-lg bg-leaf-500 px-2 py-1 text-xs font-bold text-jungle-950">
                COMPLETE
              </span>
            )}
            {!w.unlocked && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 backdrop-blur-[2px]">
                <Lock className="h-12 w-12" />
                <span className="font-bold">Complete the previous world</span>
              </div>
            )}
          </motion.button>
        ))}
      </div>
    </div>
  )
}
