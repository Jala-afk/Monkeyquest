// Full-screen jungle loading screen with a swinging monkey
import { useState } from 'react'
import { motion } from 'framer-motion'

const TIPS = [
  'Tip: answer fast for a speed bonus!',
  'Tip: 3 correct in a row starts a streak bonus.',
  'Tip: Banana puzzles come from the UoB Banana API.',
  'Tip: press 1-4 on your keyboard to pick an answer.',
]

export default function LoadingScreen({ message = 'Loading the jungle…' }) {
  const [tip] = useState(() => TIPS[Math.floor(Date.now() / 4000) % TIPS.length])
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <motion.div
        className="origin-top text-7xl"
        animate={{ rotate: [-20, 20, -20] }}
        transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
      >
        <div className="mx-auto h-10 w-1 bg-leaf-500" />
        🐒
      </motion.div>
      <p className="text-2xl font-bold text-banana-300">{message}</p>
      <p className="text-white/60">{tip}</p>
    </div>
  )
}
