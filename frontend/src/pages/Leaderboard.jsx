// Global leaderboard with a "compare with me" view
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { ErrorBox, PageTitle, Spinner } from '../components/ui'
import MonkeyAvatar from '../components/MonkeyAvatar'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'

const TABS = [
  { key: 'xp', label: '✨ Overall XP' },
  { key: 'friends', label: '👥 Friends' },
  { key: 'adventure', label: '🗺️ Adventure' },
  { key: 'time_attack', label: '⏱️ Time Attack' },
  { key: 'survival', label: '🛡️ Survival' },
  { key: 'daily', label: '📅 Daily' },
  { key: 'banana', label: '🍌 Banana' },
]
const MEDALS = ['🥇', '🥈', '🥉']

function CompareModal({ username, onClose }) {
  const { user } = useAuth()
  const { data: other, error, loading } = useApi(`/api/players/${username}`)
  const me = user.profile
  const myAccuracy = me.total_answers ? Math.round((100 * me.correct_answers) / me.total_answers) : 0
  const rows = other
    ? [
        ['Level', me.level, other.level],
        ['XP', me.xp, other.xp],
        ['Bananas collected', me.total_bananas, other.total_bananas],
        ['Best streak', me.best_streak, other.best_streak],
        ['Games played', me.games_played, other.games_played],
        ['Accuracy', `${myAccuracy}%`, `${other.accuracy}%`],
      ]
    : []
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        className="glass-strong w-full max-w-lg rounded-3xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Compare scores</h2>
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg p-1 hover:bg-white/10">
            <X />
          </button>
        </div>
        {loading && <Spinner />}
        <ErrorBox message={error} />
        {other && (
          <>
            <div className="mb-4 grid grid-cols-3 items-center text-center">
              <div>
                <MonkeyAvatar profile={me} />
                <p className="font-bold">You</p>
              </div>
              <span className="text-3xl font-bold text-banana-300">VS</span>
              <div>
                <MonkeyAvatar profile={other} />
                <p className="font-bold">{other.display_name}</p>
              </div>
            </div>
            <table className="w-full text-center">
              <tbody>
                {rows.map(([label, a, b]) => (
                  <tr key={label} className="border-t border-white/10">
                    <td className={`py-2 font-bold ${parseFloat(a) > parseFloat(b) ? 'text-leaf-300' : ''}`}>{a}</td>
                    <td className="py-2 text-sm text-white/60">{label}</td>
                    <td className={`py-2 font-bold ${parseFloat(b) > parseFloat(a) ? 'text-leaf-300' : ''}`}>{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}

export default function Leaderboard() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const [tab, setTab] = useState(params.get('tab') || 'xp')
  const [compare, setCompare] = useState(null)
  const { data, error, loading, reload } = useApi(`/api/leaderboard?mode=${tab}`)
  const entries = data?.mode === tab ? data.entries : []

  return (
    <div>
      <PageTitle emoji="🏆" title="Leaderboard" subtitle="Top monkeys in the jungle. Click a player to compare." />
      {user.is_guest && (
        <p className="glass mb-4 rounded-2xl px-4 py-2 text-white/80">
          Guests are not ranked - create an account to join the leaderboard.
        </p>
      )}
      {data?.me_hidden && (
        <p className="glass mb-4 rounded-2xl px-4 py-2 text-white/80">
          🙈 You are hidden from leaderboards. Change this in Settings → Privacy centre.
        </p>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`cursor-pointer rounded-full px-4 py-2 font-semibold transition ${
              tab === t.key ? 'bg-banana-400 text-jungle-950' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <ErrorBox message={error} onRetry={reload} />
      {loading && !entries.length ? (
        <Spinner />
      ) : entries.length === 0 ? (
        <p className="glass rounded-2xl p-8 text-center text-white/70">No scores yet - be the first! 🐒</p>
      ) : (
        <ol className="space-y-2">
          {entries.map((e, i) => (
            <motion.li
              key={e.username}
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <button
                type="button"
                disabled={e.is_me}
                onClick={() => setCompare(e.username)}
                className={`glass flex w-full cursor-pointer items-center gap-4 rounded-2xl px-5 py-3 text-left transition hover:bg-white/15 disabled:cursor-default ${
                  e.is_me ? 'ring-2 ring-banana-400' : ''
                }`}
              >
                <span className="w-10 text-center text-2xl font-bold">{MEDALS[e.rank - 1] || `#${e.rank}`}</span>
                <span className="text-3xl">{e.avatar}</span>
                <span className="flex-1 font-bold">
                  {e.display_name} {e.is_me && <span className="text-banana-300">(you)</span>}
                  <span className="block text-sm font-normal text-white/50">@{e.username}</span>
                </span>
                <span className="text-xl font-bold text-banana-300">
                  {e.value.toLocaleString()} {tab === 'xp' || tab === 'friends' ? 'XP' : 'pts'}
                </span>
              </button>
            </motion.li>
          ))}
        </ol>
      )}
      <AnimatePresence>
        {compare && <CompareModal username={compare} onClose={() => setCompare(null)} />}
      </AnimatePresence>
    </div>
  )
}
