// Shows short notifications sent with toast() from services/toast.js
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'

const STYLES = {
  success: { icon: CircleCheck, color: 'text-leaf-300' },
  error: { icon: CircleAlert, color: 'text-red-300' },
  info: { icon: Info, color: 'text-sky-300' },
}

let nextId = 0

export default function Toaster() {
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    const onToast = (e) => {
      const id = ++nextId
      setToasts((t) => [...t, { id, ...e.detail }])
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
    }
    window.addEventListener('mq:toast', onToast)
    return () => window.removeEventListener('mq:toast', onToast)
  }, [])

  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      <AnimatePresence>
        {toasts.map((t) => {
          const { icon: Icon, color } = STYLES[t.type] || STYLES.info
          return (
            <motion.div
              key={t.id}
              role="status"
              initial={{ y: -30, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="glass-strong flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold shadow-2xl"
            >
              <Icon className={`h-5 w-5 ${color}`} /> {t.message}
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
