// Player profile: edit your monkey, view stats and recent games
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Save } from 'lucide-react'
import GameButton from '../components/GameButton'
import MonkeyAvatar from '../components/MonkeyAvatar'
import { ErrorBox, PageTitle, Spinner, Stars } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'
import api, { errorMessage } from '../services/api'
import { MODES } from '../services/game'

const AVATARS = ['🐒', '🐵', '🦍', '🦧', '🐯', '🦜', '🐸', '🐼']
const COLORS = ['#8b5a2b', '#5c3a1a', '#c2410c', '#a16207', '#4b5563', '#7c3aed', '#be185d', '#0f766e']

export default function Profile() {
  const { user, setProfile } = useAuth()
  const { data, error, loading } = useApi('/api/profile/me')
  const { data: history } = useApi('/api/game/history')
  const p = user.profile
  const [form, setForm] = useState({ display_name: p.display_name, avatar: p.avatar, monkey_color: p.monkey_color })
  const [message, setMessage] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm({ display_name: p.display_name, avatar: p.avatar, monkey_color: p.monkey_color })
  }, [p.display_name, p.avatar, p.monkey_color])

  const save = async () => {
    setSaving(true)
    setSaveError('')
    setMessage('')
    try {
      const res = await api.patch('/api/profile/me', form)
      setProfile(res.data)
      setMessage('Saved!')
    } catch (err) {
      setSaveError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading && !data) return <Spinner />
  const accuracy = p.total_answers ? Math.round((100 * p.correct_answers) / p.total_answers) : 0
  const preview = { ...p, ...form }

  return (
    <div>
      <PageTitle emoji="👤" title="Your profile" subtitle={`@${user.username}${user.is_guest ? ' · guest' : ''}`} />
      <ErrorBox message={error} />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="glass rounded-3xl p-6">
          <div className="mb-4 flex justify-center">
            <MonkeyAvatar profile={preview} size="lg" />
          </div>
          <label className="mb-4 block">
            <span className="mb-1 block font-semibold">Display name</span>
            <input
              value={form.display_name}
              maxLength={30}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              className="w-full rounded-2xl border-2 border-white/15 bg-white/10 px-4 py-3 outline-none focus:border-banana-300"
            />
          </label>
          <p className="mb-1 font-semibold">Character</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {AVATARS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setForm({ ...form, avatar: a })}
                className={`cursor-pointer rounded-2xl p-2 text-3xl transition ${form.avatar === a ? 'bg-banana-400/40 ring-2 ring-banana-300' : 'bg-white/10 hover:bg-white/20'}`}
              >
                {a}
              </button>
            ))}
          </div>
          <p className="mb-1 font-semibold">Fur colour (also used in 3D)</p>
          <div className="mb-5 flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Colour ${c}`}
                onClick={() => setForm({ ...form, monkey_color: c })}
                className={`h-10 w-10 cursor-pointer rounded-full border-4 ${form.monkey_color === c ? 'border-white' : 'border-transparent'}`}
                style={{ background: c }}
              />
            ))}
          </div>
          {saveError && <p className="mb-3 text-red-300">{saveError}</p>}
          <div className="flex items-center gap-3">
            <GameButton onClick={save} disabled={saving}>
              <Save className="h-5 w-5" /> {saving ? 'Saving…' : 'Save changes'}
            </GameButton>
            {message && <span className="font-semibold text-leaf-300">{message}</span>}
            <Link to="/shop" className="ml-auto font-semibold text-banana-300 hover:underline">
              Get accessories →
            </Link>
          </div>
        </section>

        <section className="space-y-6">
          <div className="glass grid grid-cols-2 gap-3 rounded-3xl p-6 sm:grid-cols-3">
            {[
              ['⭐', 'Level', p.level],
              ['✨', 'XP', p.xp],
              ['🏆', 'Rank', data?.rank ? `#${data.rank}` : '—'],
              ['🍌', 'Bananas collected', p.total_bananas],
              ['🎮', 'Games played', p.games_played],
              ['🎯', 'Accuracy', `${accuracy}%`],
              ['🔥', 'Best streak', p.best_streak],
              ['🧠', 'Banana puzzles', data?.stats?.banana_puzzles_solved ?? 0],
              ['🏅', 'Achievements', `${data?.achievements?.unlocked ?? 0}/${data?.achievements?.total ?? 0}`],
            ].map(([emoji, label, value]) => (
              <div key={label} className="rounded-2xl bg-black/20 p-3 text-center">
                <div className="text-xl">{emoji}</div>
                <div className="text-xl font-bold">{value}</div>
                <div className="text-xs text-white/60">{label}</div>
              </div>
            ))}
          </div>

          <div className="glass rounded-3xl p-6">
            <h2 className="mb-3 text-xl font-bold">Recent games</h2>
            {!history?.length ? (
              <p className="text-white/60">No finished games yet.</p>
            ) : (
              <ul className="space-y-2">
                {history.map((g) => (
                  <li key={g.session_id}>
                    <Link
                      to={`/results/${g.session_id}`}
                      className="flex items-center gap-3 rounded-xl bg-black/20 px-4 py-2 hover:bg-black/30"
                    >
                      <span className="text-2xl">{MODES[g.mode].emoji}</span>
                      <span className="flex-1 font-semibold">{MODES[g.mode].name}</span>
                      {g.passed !== null && <Stars count={g.stars} size="h-4 w-4" />}
                      <span className="text-sm text-white/60">
                        {g.correct}/{g.total}
                      </span>
                      <span className="w-16 text-right font-bold text-banana-300">{g.score}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
