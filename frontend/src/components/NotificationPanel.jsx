// Interactive notification panel in the top bar (friend requests, challenges, achievements)
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, Check, CheckCheck, Swords, Trash2, X } from 'lucide-react'
import api, { errorMessage } from '../services/api'
import { toast } from '../services/toast'
import { gameBus } from '../events/eventBus'
import { GAME_EVENTS } from '../events/gameEvents'

export default function NotificationPanel({ notifications }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const refreshAll = (notifyFriends = false) => {
    window.dispatchEvent(new Event('mq:notifications'))
    if (notifyFriends) window.dispatchEvent(new Event('mq:friends-changed'))
  }

  const runAction = async (id, fn, successMessage, notifyFriends = false) => {
    setBusyId(id)
    try {
      const result = await fn()
      if (successMessage) toast(successMessage)
      refreshAll(notifyFriends)
      return result
    } catch (err) {
      toast(errorMessage(err), 'error')
      return null
    } finally {
      setBusyId(null)
    }
  }

  const handleOpenItem = async (item) => {
    if (item.notification_id && !item.is_read) {
      api.post(`/api/notifications/${item.notification_id}/read`).then(refreshAll).catch(() => {})
    }
    if (item.link) {
      setOpen(false)
      navigate(item.link)
    }
  }

  const handlePlayChallenge = async (item) => {
    const data = await runAction(item.id, async () => {
      const res = await api.post(`/api/challenges/${item.challenge_id}/accept`)
      return res.data
    })
    if (data?.session_id) {
      setOpen(false)
      gameBus.emit(GAME_EVENTS.GAME_STARTED, { mode: 'challenge', sessionId: data.session_id })
      navigate(`/play/${data.session_id}`)
    }
  }

  const items = notifications.items || []
  const hasAlerts = items.some((i) => i.notification_id)

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative cursor-pointer rounded-xl p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
        aria-label="Notifications"
        aria-expanded={open}
        title="Notifications"
      >
        <Bell className="h-5 w-5" />
        {notifications.total > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {notifications.total > 99 ? '99+' : notifications.total}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="glass-strong fixed left-3 right-3 top-16 z-50 rounded-3xl p-4 shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
            role="dialog"
            aria-label="Notification panel"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-lg">🔔</span>
                <h2 className="font-bold text-banana-300">Notifications</h2>
                {notifications.total > 0 && (
                  <span className="rounded-full bg-red-500/80 px-2 py-0.5 text-xs font-bold text-white">
                    {notifications.total}
                  </span>
                )}
              </div>
              {hasAlerts && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={busyId === 'read-all'}
                    onClick={() => runAction('read-all', () => api.post('/api/notifications/read-all'))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-white/75 hover:bg-white/10 hover:text-white"
                    title="Mark all as read"
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> Read all
                  </button>
                  <button
                    type="button"
                    disabled={busyId === 'clear-all'}
                    onClick={() => runAction('clear-all', () => api.delete('/api/notifications'))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-white/75 hover:bg-white/10 hover:text-red-300"
                    title="Clear alerts"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Clear
                  </button>
                </div>
              )}
            </div>

            {items.length === 0 ? (
              <div className="py-8 text-center text-white/65">
                <div className="mb-1 text-4xl">🐒</div>
                <p className="font-semibold">All caught up!</p>
                <p className="text-xs text-white/50">
                  Friend requests, challenges, and achievements will appear here.
                </p>
              </div>
            ) : (
              <ul className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
                {items.map((item) => {
                  const isBusy = busyId === item.id
                  return (
                    <li
                      key={item.id}
                      className={`rounded-2xl p-3 transition ${
                        !item.is_read ? 'bg-white/12 ring-1 ring-banana-400/40' : 'bg-black/20'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 text-2xl leading-none">{item.icon || '🔔'}</span>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => handleOpenItem(item)}
                            className="w-full cursor-pointer text-left"
                          >
                            <p className="flex items-center gap-1.5 text-sm font-bold text-white">
                              <span className="truncate">{item.title}</span>
                              {!item.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-banana-300" />}
                            </p>
                            <p className="mt-0.5 text-xs text-white/75">{item.message}</p>
                          </button>

                          {item.kind === 'friend_request' && (
                            <div className="mt-2 flex gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    item.id,
                                    () => api.post(`/api/friends/requests/${item.request_id}/accept`),
                                    'Friend request accepted!',
                                    true,
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-leaf-500 px-3 py-1 text-xs font-bold text-jungle-950 hover:bg-leaf-400 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" /> Accept
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    item.id,
                                    () => api.delete(`/api/friends/requests/${item.request_id}`),
                                    'Request declined',
                                    true,
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white/10 px-3 py-1 text-xs font-semibold hover:bg-white/20 disabled:opacity-50"
                              >
                                Decline
                              </button>
                            </div>
                          )}

                          {item.kind === 'challenge' && (
                            <div className="mt-2 flex gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handlePlayChallenge(item)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-banana-400 px-3 py-1 text-xs font-bold text-jungle-950 hover:bg-banana-300 disabled:opacity-50"
                              >
                                <Swords className="h-3.5 w-3.5" /> Play
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    item.id,
                                    () => api.post(`/api/challenges/${item.challenge_id}/decline`),
                                    'Challenge declined',
                                    true,
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white/10 px-3 py-1 text-xs font-semibold hover:bg-white/20 disabled:opacity-50"
                              >
                                Decline
                              </button>
                            </div>
                          )}
                        </div>

                        {item.notification_id && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runAction(item.id, () => api.delete(`/api/notifications/${item.notification_id}`))
                            }
                            className="cursor-pointer rounded-lg p-1 text-white/40 hover:bg-white/10 hover:text-white"
                            aria-label="Dismiss notification"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
