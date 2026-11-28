// Live list of game events - handy for showing event-driven programming in the video
import { useState } from 'react'
import { Activity, X } from 'lucide-react'
import { gameBus } from '../events/eventBus'
import { useGameEvent } from '../events/useGameEvent'

const COLORS = {
  ANSWER_CORRECT: 'text-leaf-300',
  ANSWER_WRONG: 'text-red-300',
  TIME_UP: 'text-red-300',
  LIFE_LOST: 'text-red-300',
  REWARD_COLLECTED: 'text-banana-300',
  STREAK_BONUS: 'text-orange-300',
  LEVEL_COMPLETED: 'text-leaf-300',
  ACHIEVEMENT_UNLOCKED: 'text-banana-300',
}

function summarise(payload) {
  const text = JSON.stringify(payload)
  return text === '{}' ? '' : text.length > 70 ? `${text.slice(0, 70)}…` : text
}

export default function EventLog({ defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const [events, setEvents] = useState(() => gameBus.history)

  // Listen to every event ('*'); timer ticks are left out to keep it readable.
  useGameEvent('*', (_payload, event) => {
    if (event.type !== 'TIMER_TICK') setEvents([...gameBus.history])
  })

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="glass fixed bottom-4 left-4 z-40 flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
      >
        <Activity className="h-4 w-4 text-banana-300" /> Event log
      </button>
    )
  }

  return (
    <aside className="glass-strong fixed bottom-4 left-4 z-40 flex max-h-[45vh] w-[min(92vw,380px)] flex-col rounded-2xl">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="flex items-center gap-2 font-bold">
          <Activity className="h-4 w-4 text-banana-300" /> Game events
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="cursor-pointer rounded-lg p-1 hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="overflow-y-auto px-4 py-2 font-mono text-xs">
        {events.length === 0 && <li className="text-white/50">No events yet - start playing!</li>}
        {events.map((e) => (
          <li key={e.id} className="border-b border-white/5 py-1">
            <span className="text-white/40">{e.time.toLocaleTimeString()} </span>
            <span className={`font-bold ${COLORS[e.type] || 'text-sky-300'}`}>{e.type}</span>
            <span className="block truncate text-white/60">{summarise(e.payload)}</span>
          </li>
        ))}
      </ol>
    </aside>
  )
}
