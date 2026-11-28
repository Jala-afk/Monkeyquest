// A monkey that reacts to game events: jumps on ANSWER_CORRECT, shakes on ANSWER_WRONG / TIME_UP
import { useState } from 'react'
import { motion } from 'framer-motion'
import { useGameEvent } from '../events/useGameEvent'
import { GAME_EVENTS } from '../events/gameEvents'
import { ACCESSORIES } from '../services/game'

const ANIMATIONS = {
  idle: { y: [0, -6, 0], rotate: 0, transition: { repeat: Infinity, duration: 2 } },
  happy: { y: [0, -60, 0, -30, 0], rotate: [0, -15, 15, 0], transition: { duration: 0.9 } },
  sad: { x: [0, -12, 12, -12, 12, 0], rotate: [0, -8, 8, 0], transition: { duration: 0.6 } },
  streak: { scale: [1, 1.4, 1], rotate: [0, 360], transition: { duration: 0.8 } },
}

const FACES = { idle: '🐒', happy: '🙌', sad: '🙈', streak: '🐵' }

export default function ReactiveMonkey({ profile }) {
  const [mood, setMood] = useState('idle')
  const [say, setSay] = useState('')

  const react = (nextMood, text) => {
    setMood(nextMood)
    setSay(text)
    setTimeout(() => {
      setMood('idle')
      setSay('')
    }, 1400)
  }

  useGameEvent(GAME_EVENTS.ANSWER_CORRECT, ({ points }) => react('happy', `+${points}!`))
  useGameEvent(GAME_EVENTS.ANSWER_WRONG, () => react('sad', 'Oh no!'))
  useGameEvent(GAME_EVENTS.TIME_UP, () => react('sad', "Time's up!"))
  useGameEvent(GAME_EVENTS.STREAK_BONUS, ({ streak }) => react('streak', `${streak} in a row! 🔥`))

  const accessory = profile?.equipped_accessory && ACCESSORIES[profile.equipped_accessory]

  return (
    <div className="relative flex flex-col items-center">
      <div className="h-8">
        {say && (
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-full bg-white px-3 py-1 text-sm font-bold text-jungle-950"
          >
            {say}
          </motion.span>
        )}
      </div>
      <motion.div key={mood} animate={ANIMATIONS[mood]} className="relative text-7xl">
        {accessory && <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-4xl">{accessory}</span>}
        {FACES[mood]}
      </motion.div>
    </div>
  )
}
