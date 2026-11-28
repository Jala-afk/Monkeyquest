// Shared in-app confirmation modal (replaces native browser window.confirm dialogs)
import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import GameButton from './GameButton'

export default function ConfirmDialog({
  open,
  emoji = '🙈',
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onCancel?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, busy, onCancel])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4"
          onClick={() => !busy && onCancel?.()}
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            className="glass-strong w-full max-w-md rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
          >
            <div className="mb-2 text-5xl">{emoji}</div>
            <h2 id="confirm-dialog-title" className="text-2xl font-bold text-banana-300">
              {title}
            </h2>
            {message && <p className="mt-2 text-white/80">{message}</p>}
            <div className="mt-6 flex gap-3">
              <GameButton variant="ghost" className="flex-1" disabled={busy} onClick={onCancel}>
                {cancelLabel}
              </GameButton>
              <GameButton variant={variant} className="flex-1" disabled={busy} onClick={onConfirm}>
                {busy ? 'Please wait…' : confirmLabel}
              </GameButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
