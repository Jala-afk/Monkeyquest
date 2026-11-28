// Friends: find players, friend requests, friend list, and challenges (same questions, higher score wins)
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, Search, Swords, UserMinus, UserPlus, X } from 'lucide-react'
import ConfirmDialog from '../components/ConfirmDialog'
import GameButton from '../components/GameButton'
import MonkeyAvatar from '../components/MonkeyAvatar'
import { ErrorBox, PageTitle, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'
import api, { errorMessage } from '../services/api'
import { toast } from '../services/toast'
import { gameBus } from '../events/eventBus'
import { GAME_EVENTS } from '../events/gameEvents'

function PlayerRow({ player, children }) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-wrap items-center gap-3 rounded-2xl bg-black/20 px-4 py-3"
    >
      <MonkeyAvatar profile={player} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{player.display_name}</p>
        <p className="text-sm text-white/55">
          @{player.username} · Lv {player.level} · {player.xp.toLocaleString()} XP
        </p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </motion.li>
  )
}

function ChallengeRow({ c, onPlay, onDecline, busy }) {
  const badge = {
    won: 'bg-leaf-500 text-jungle-950',
    lost: 'bg-red-500 text-white',
    draw: 'bg-white/20',
  }
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl bg-black/20 px-4 py-3">
      <span className="text-3xl">{c.opponent.avatar}</span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          {c.i_am_challenger ? 'You challenged' : 'Challenge from'} {c.opponent.display_name}
        </p>
        <p className="text-sm text-white/55">
          {c.questions} questions ·{' '}
          {c.status === 'declined'
            ? 'declined'
            : c.my_score == null
              ? `${c.opponent.display_name} scored ${c.their_score ?? '?'} - can you beat it?`
              : `you ${c.my_score} vs ${c.their_score ?? '?'}`}
        </p>
      </div>
      {c.result && (
        <span className={`rounded-full px-3 py-1 text-sm font-bold uppercase ${badge[c.result]}`}>{c.result}</span>
      )}
      {c.status === 'pending' && !c.can_play && (
        <span className="rounded-full bg-white/10 px-3 py-1 text-sm">Waiting for {c.opponent.display_name}…</span>
      )}
      {c.can_play && (
        <div className="flex gap-2">
          <GameButton size="sm" disabled={busy} onClick={() => onPlay(c)}>
            <Swords className="h-4 w-4" /> Play
          </GameButton>
          {!c.i_am_challenger && (
            <GameButton size="sm" variant="ghost" disabled={busy} onClick={() => onDecline(c)}>
              Decline
            </GameButton>
          )}
        </div>
      )}
    </li>
  )
}

export default function Friends() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const friends = useApi('/api/friends')
  const challenges = useApi('/api/challenges')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [removeTarget, setRemoveTarget] = useState(null)

  const { reload: reloadFriends } = friends
  const { reload: reloadChallenges } = challenges
  useEffect(() => {
    const onChanged = () => {
      reloadFriends()
      reloadChallenges()
    }
    window.addEventListener('mq:friends-changed', onChanged)
    return () => window.removeEventListener('mq:friends-changed', onChanged)
  }, [reloadFriends, reloadChallenges])

  // search as you type (debounced so we do not send a request on every key press)
  useEffect(() => {
    if (query.trim().length < 2) return undefined
    const id = setTimeout(() => {
      api
        .get('/api/friends/search', { params: { q: query.trim() } })
        .then((res) => setResults(res.data))
        .catch(() => setResults([]))
    }, 300)
    return () => clearTimeout(id)
  }, [query])

  const visibleResults = query.trim().length < 2 ? [] : results

  const act = async (fn, message) => {
    setBusy(true)
    setError('')
    try {
      const result = await fn()
      if (message) toast(message)
      await Promise.all([friends.reload(), challenges.reload()])
      window.dispatchEvent(new Event('mq:notifications'))
      return result
    } catch (err) {
      setError(errorMessage(err))
      return null
    } finally {
      setBusy(false)
    }
  }

  const addFriend = (username) =>
    act(async () => {
      const { data } = await api.post('/api/friends/requests', { username })
      setResults((r) =>
        r.map((p) =>
          p.username === username ? { ...p, relationship: data.status === 'accepted' ? 'friend' : 'outgoing' } : p,
        ),
      )
    }, `Friend request sent to @${username}`)

  const startChallenge = async (username) => {
    const data = await act(async () => (await api.post('/api/challenges', { username })).data)
    if (data) {
      gameBus.emit(GAME_EVENTS.GAME_STARTED, { mode: 'challenge', sessionId: data.session_id, opponent: username })
      navigate(`/play/${data.session_id}`)
    }
  }

  const playChallenge = async (c) => {
    if (c.i_am_challenger) return // already started when created
    const data = await act(async () => (await api.post(`/api/challenges/${c.id}/accept`)).data)
    if (data) {
      gameBus.emit(GAME_EVENTS.GAME_STARTED, { mode: 'challenge', sessionId: data.session_id })
      navigate(`/play/${data.session_id}`)
    }
  }

  if (user.is_guest) {
    return (
      <div>
        <PageTitle emoji="🤝" title="Friends" />
        <div className="glass rounded-3xl p-8 text-center">
          <div className="text-6xl">🐵</div>
          <p className="mt-2 text-lg">Create an account to add friends and challenge them.</p>
          <GameButton className="mt-4" to="/register">
            Create account
          </GameButton>
        </div>
      </div>
    )
  }

  if (friends.loading && !friends.data) return <Spinner />
  const f = friends.data || { friends: [], incoming: [], outgoing: [] }
  const ch = challenges.data || { to_play: [], waiting: [], finished: [] }

  return (
    <div className="space-y-6">
      <PageTitle
        emoji="🤝"
        title="Friends"
        subtitle="Add friends, compare progress and challenge them on the same questions."
      />
      <ErrorBox message={error || friends.error || challenges.error} />

      {ch.to_play.length > 0 && (
        <section className="glass rounded-3xl p-5 ring-2 ring-banana-400">
          <h2 className="mb-3 text-xl font-bold">⚔️ Challenges waiting for you</h2>
          <ul className="space-y-2">
            {ch.to_play.map((c) => (
              <ChallengeRow
                key={c.id}
                c={c}
                busy={busy}
                onPlay={playChallenge}
                onDecline={(x) => act(() => api.post(`/api/challenges/${x.id}/decline`), 'Challenge declined')}
              />
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 text-xl font-bold">Find players</h2>
          <label className="relative block">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/50" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by username…"
              aria-label="Search players"
              className="w-full rounded-2xl border-2 border-white/15 bg-white/10 py-3 pl-12 pr-4 outline-none focus:border-banana-300"
            />
          </label>
          <ul className="mt-3 space-y-2">
            {query.trim().length >= 2 && visibleResults.length === 0 && (
              <li className="text-white/55">No players found.</li>
            )}
            {visibleResults.map((p) => (
              <PlayerRow key={p.username} player={p}>
                {p.relationship === 'friend' && <span className="text-sm font-semibold text-leaf-300">Friends ✓</span>}
                {p.relationship === 'outgoing' && <span className="text-sm text-white/60">Request sent</span>}
                {p.relationship === 'incoming' && <span className="text-sm text-banana-300">Wants to be friends</span>}
                {!p.relationship && (
                  <GameButton size="sm" variant="leaf" disabled={busy} onClick={() => addFriend(p.username)}>
                    <UserPlus className="h-4 w-4" /> Add
                  </GameButton>
                )}
              </PlayerRow>
            ))}
          </ul>

          {(f.incoming.length > 0 || f.outgoing.length > 0) && (
            <>
              <h3 className="mb-2 mt-6 font-bold">Friend requests</h3>
              <ul className="space-y-2">
                {f.incoming.map((r) => (
                  <PlayerRow key={r.request_id} player={r}>
                    <GameButton
                      size="sm"
                      variant="leaf"
                      disabled={busy}
                      onClick={() =>
                        act(
                          () => api.post(`/api/friends/requests/${r.request_id}/accept`),
                          `You and @${r.username} are now friends!`,
                        )
                      }
                    >
                      <Check className="h-4 w-4" /> Accept
                    </GameButton>
                    <GameButton
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => act(() => api.delete(`/api/friends/requests/${r.request_id}`), 'Request declined')}
                    >
                      <X className="h-4 w-4" />
                    </GameButton>
                  </PlayerRow>
                ))}
                {f.outgoing.map((r) => (
                  <PlayerRow key={r.request_id} player={r}>
                    <span className="text-sm text-white/60">Pending</span>
                    <GameButton
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() =>
                        act(() => api.delete(`/api/friends/requests/${r.request_id}`), 'Request cancelled')
                      }
                    >
                      Cancel
                    </GameButton>
                  </PlayerRow>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 text-xl font-bold">Your friends ({f.friends.length})</h2>
          {f.friends.length === 0 ? (
            <p className="text-white/60">No friends yet - search for a player to add them. 🐒</p>
          ) : (
            <ul className="space-y-2">
              {f.friends.map((p) => (
                <PlayerRow key={p.username} player={p}>
                  <GameButton size="sm" disabled={busy} onClick={() => startChallenge(p.username)}>
                    <Swords className="h-4 w-4" /> Challenge
                  </GameButton>
                  <GameButton
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    title="Remove friend"
                    onClick={() => setRemoveTarget(p)}
                  >
                    <UserMinus className="h-4 w-4" />
                  </GameButton>
                </PlayerRow>
              ))}
            </ul>
          )}
          <Link
            to="/leaderboard?tab=friends"
            className="mt-4 inline-block font-semibold text-banana-300 hover:underline"
          >
            See the friends leaderboard →
          </Link>
        </section>
      </div>

      {(ch.waiting.length > 0 || ch.finished.length > 0) && (
        <section className="glass rounded-3xl p-5">
          <h2 className="mb-3 text-xl font-bold">Challenge history</h2>
          <ul className="space-y-2">
            {[...ch.waiting, ...ch.finished].map((c) => (
              <ChallengeRow key={c.id} c={c} busy={busy} onPlay={playChallenge} onDecline={() => {}} />
            ))}
          </ul>
        </section>
      )}
      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={`Remove @${removeTarget?.username ?? ''}?`}
        message="They will be removed from your friends list. You can send a new request anytime."
        confirmLabel="Remove friend"
        variant="danger"
        busy={busy}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={async () => {
          const target = removeTarget
          setRemoveTarget(null)
          if (target) await act(() => api.delete(`/api/friends/${target.username}`), 'Friend removed')
        }}
      />
    </div>
  )
}
