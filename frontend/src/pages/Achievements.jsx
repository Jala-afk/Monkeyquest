// Achievements grid with progress bars
import { motion } from 'framer-motion'
import { ErrorBox, PageTitle, ProgressBar, Spinner } from '../components/ui'
import { useApi } from '../hooks/useApi'

export default function Achievements() {
  const { data, error, loading, reload } = useApi('/api/achievements')
  if (loading && !data) return <Spinner />
  const unlocked = data?.filter((a) => a.unlocked).length ?? 0

  return (
    <div>
      <PageTitle emoji="🏅" title="Achievements" subtitle={`${unlocked} of ${data?.length ?? 0} unlocked`} />
      <ErrorBox message={error} onRetry={reload} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((a, i) => (
          <motion.div
            key={a.code}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className={`glass rounded-3xl p-5 ${a.unlocked ? 'ring-2 ring-banana-400' : ''}`}
          >
            <div className="flex items-center gap-4">
              <span className={`text-5xl ${a.unlocked ? '' : 'opacity-40 grayscale'}`}>{a.icon}</span>
              <div className="flex-1">
                <h3 className="text-lg font-bold">{a.name}</h3>
                <p className="text-sm text-white/70">{a.description}</p>
              </div>
            </div>
            <div className="mt-4">
              <ProgressBar value={a.progress} max={a.threshold} color={a.unlocked ? 'bg-banana-400' : 'bg-leaf-400'} />
              <div className="mt-1 flex justify-between text-sm text-white/60">
                <span>
                  {a.progress.toLocaleString()} / {a.threshold.toLocaleString()}
                </span>
                <span className="font-semibold text-banana-300">
                  {a.unlocked
                    ? `✓ Unlocked ${new Date(a.unlocked_at).toLocaleDateString()}`
                    : `+${a.reward_bananas} 🍌`}
                </span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
