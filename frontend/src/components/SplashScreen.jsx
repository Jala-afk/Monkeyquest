// Short animated splash screen shown once per browser session (click or any key skips it)
import { useEffect } from 'react'
import { motion } from 'framer-motion'

export default function SplashScreen({ onDone }) {
  useEffect(() => {
    const id = setTimeout(onDone, 1800)
    window.addEventListener('keydown', onDone, { once: true })
    return () => {
      clearTimeout(id)
      window.removeEventListener('keydown', onDone)
    }
  }, [onDone])

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex cursor-pointer flex-col items-center justify-center bg-jungle-950"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.08 }}
      transition={{ duration: 0.5 }}
      onClick={onDone}
    >
      <motion.div
        className="text-9xl"
        initial={{ y: -300, rotate: -30 }}
        animate={{ y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 120, damping: 9 }}
      >
        🐒
      </motion.div>
      <motion.h1
        className="text-outline mt-2 text-6xl font-bold text-banana-300"
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.4, type: 'spring' }}
      >
        Monkey <span className="text-leaf-400">Quest</span>
      </motion.h1>
      <div className="mt-6 h-2 w-56 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full bg-banana-400"
          initial={{ width: 0 }}
          animate={{ width: '100%' }}
          transition={{ duration: 1.5, ease: 'easeInOut' }}
        />
      </div>
      <motion.p
        className="mt-3 text-sm text-white/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
      >
        Peeling bananas…
      </motion.p>
    </motion.div>
  )
}
