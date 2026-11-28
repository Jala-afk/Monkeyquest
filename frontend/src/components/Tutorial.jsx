// First-time tutorial: 6 short slides explaining how to play
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import GameButton from './GameButton'

const STEPS = [
  {
    emoji: '🐒',
    title: 'Welcome to Monkey Quest!',
    text: 'Help your monkey collect bananas by answering questions. Explore 5 worlds, each with 3 levels.',
  },
  {
    emoji: '⏱️',
    title: 'Beat the clock',
    text: 'Every question has a timer. Answer fast for a speed bonus. Get 3 right in a row for a streak bonus 🔥. Wrong answers cost a life ❤️.',
  },
  {
    emoji: '⌨️',
    title: 'Keyboard shortcuts',
    text: 'Press 1–4 (or T / F) to answer, H for a hint, X for 50:50, S to skip, Enter for the next question and Esc to pause.',
  },
  {
    emoji: '🍌',
    title: 'Banana puzzles',
    text: 'Every level ends with a picture puzzle from the University of Bedfordshire Banana API. Find the hidden number to win extra bananas!',
  },
  {
    emoji: '🏆',
    title: 'Rewards',
    text: 'Earn XP to level up, unlock achievements, and spend bananas in the shop on hats, shades and crowns for your monkey.',
  },
  {
    emoji: '🤝',
    title: 'Play with friends',
    text: 'Add friends and challenge them: you both answer the same questions and the higher score wins. Change your theme and music in Settings.',
  },
]

export default function Tutorial({ onClose }) {
  const [step, setStep] = useState(0)
  const last = step === STEPS.length - 1
  const s = STEPS[step]

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') setStep((x) => Math.min(x + 1, STEPS.length - 1))
      if (e.key === 'ArrowLeft') setStep((x) => Math.max(x - 1, 0))
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
    >
      <motion.div
        initial={{ scale: 0.9, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        className="glass-strong w-full max-w-md overflow-hidden rounded-3xl p-8 text-center"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.2 }}
          >
            <div className="text-8xl">{s.emoji}</div>
            <h2 id="tutorial-title" className="mt-3 text-3xl font-bold text-banana-300">
              {s.title}
            </h2>
            <p className="mt-2 min-h-24 text-lg text-white/80">{s.text}</p>
          </motion.div>
        </AnimatePresence>

        <div className="my-5 flex justify-center gap-2" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setStep(i)}
              aria-label={`Go to step ${i + 1}`}
              className={`h-2.5 cursor-pointer rounded-full transition-all ${i === step ? 'w-8 bg-banana-400' : 'w-2.5 bg-white/25'}`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-3">
          {step > 0 ? (
            <GameButton variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </GameButton>
          ) : (
            <button type="button" onClick={onClose} className="cursor-pointer text-sm text-white/60 hover:text-white">
              Skip tutorial
            </button>
          )}
          {last ? (
            <GameButton variant="leaf" onClick={onClose}>
              <Check className="h-5 w-5" /> Let&apos;s play!
            </GameButton>
          ) : (
            <GameButton onClick={() => setStep(step + 1)}>
              Next <ArrowRight className="h-5 w-5" />
            </GameButton>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
