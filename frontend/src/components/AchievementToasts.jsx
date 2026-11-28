// Pops up a toast whenever an ACHIEVEMENT_UNLOCKED event is emitted anywhere in the app
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGameEvent } from '../events/useGameEvent'
import { GAME_EVENTS } from '../events/gameEvents'

export default function AchievementToasts() {
  const [toasts, setToasts] = useState([])

  useGameEvent(GAME_EVENTS.ACHIEVEMENT_UNLOCKED, (achievement, event) => {
    setToasts((t) => [...t, { ...achievement, key: event.id }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.key !== event.id)), 4500)
  })

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      <AnimatePresence>
        {toasts.map((a) => (
          <motion.div
            key={a.key}
            initial={{ x: 120, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 120, opacity: 0 }}
            className="glass-strong flex items-center gap-3 rounded-2xl px-4 py-3 shadow-2xl"
          >
            <span className="text-3xl">{a.icon}</span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-banana-300">Achievement unlocked</p>
              <p className="font-bold">{a.name}</p>
              <p className="text-sm text-white/70">+{a.reward_bananas} 🍌</p>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
