// Bananas fly up whenever REWARD_COLLECTED is emitted (an independent event listener)
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGameEvent } from '../events/useGameEvent'
import { GAME_EVENTS } from '../events/gameEvents'

export default function BananaBurst() {
  const [bursts, setBursts] = useState([])

  useGameEvent(GAME_EVENTS.REWARD_COLLECTED, ({ bananas = 1 }, event) => {
    const pieces = Array.from({ length: Math.min(12, bananas * 3) }, (_, i) => ({
      id: `${event.id}-${i}`,
      x: (Math.random() - 0.5) * 360,
      rotate: (Math.random() - 0.5) * 540,
      delay: i * 0.04,
    }))
    setBursts((b) => [...b, ...pieces])
    setTimeout(() => setBursts((b) => b.filter((p) => !p.id.startsWith(`${event.id}-`))), 1600)
  })

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <AnimatePresence>
        {bursts.map((p) => (
          <motion.span
            key={p.id}
            className="absolute bottom-1/3 left-1/2 text-4xl"
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
            animate={{ x: p.x, y: -380, opacity: 0, scale: 1.3, rotate: p.rotate }}
            transition={{ duration: 1.3, delay: p.delay, ease: 'easeOut' }}
          >
            🍌
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}
