// Settings sections: colour theme picker + audio (music / sound effects with volume sliders)
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Music, Music2, Volume2, VolumeX } from 'lucide-react'
import { Toggle } from './PrivacySettings'
import { useAuth } from '../context/AuthContext'
import { configureAudio, sounds } from '../audio/soundManager'
import { gameBus } from '../events/eventBus'
import { GAME_EVENTS } from '../events/gameEvents'
import { applyTheme, THEMES } from '../services/themes'

export function ThemePicker({ update }) {
  const { user } = useAuth()
  const current = user.profile.theme

  const choose = (id) => {
    applyTheme(id) // instant preview
    gameBus.emit(GAME_EVENTS.THEME_CHANGED, { theme: id })
    update({ theme: id })
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {THEMES.map((t) => (
        <motion.button
          key={t.id}
          type="button"
          whileHover={{ y: -4 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => choose(t.id)}
          aria-pressed={current === t.id}
          className={`relative cursor-pointer overflow-hidden rounded-2xl p-3 text-left ring-2 transition ${
            current === t.id ? 'ring-banana-300' : 'ring-transparent hover:ring-white/30'
          }`}
          style={{ background: `linear-gradient(150deg, ${t.swatch[0]}, #000000aa)` }}
        >
          <div className="text-3xl">{t.emoji}</div>
          <div className="mt-1 font-bold">{t.name}</div>
          <div className="mt-2 flex gap-1">
            {t.swatch.map((c) => (
              <span key={c} className="h-4 w-4 rounded-full border border-white/30" style={{ background: c }} />
            ))}
          </div>
          {current === t.id && (
            <span className="absolute right-2 top-2 rounded-full bg-banana-400 p-1 text-jungle-950">
              <Check className="h-3 w-3" />
            </span>
          )}
        </motion.button>
      ))}
    </div>
  )
}

function VolumeSlider({ label, value, disabled, onPreview, onCommit }) {
  const [draft, setDraft] = useState(null)
  const local = draft ?? value
  return (
    <label className={`flex items-center gap-4 rounded-2xl bg-black/20 px-5 py-3 ${disabled ? 'opacity-50' : ''}`}>
      <span className="w-28 shrink-0 text-sm font-semibold">{label}</span>
      <input
        type="range"
        min="0"
        max="100"
        value={local}
        disabled={disabled}
        onChange={(e) => {
          const next = Number(e.target.value)
          setDraft(next)
          onPreview(next)
        }}
        onPointerUp={() => {
          onCommit(local)
          setDraft(null)
        }}
        onKeyUp={() => {
          onCommit(local)
          setDraft(null)
        }}
        className="h-2 flex-1 cursor-pointer accent-[var(--color-banana-400)]"
      />
      <span className="w-10 text-right font-bold">{local}%</span>
    </label>
  )
}

export function AudioSettings({ update }) {
  const { user } = useAuth()
  const p = user.profile
  return (
    <div className="space-y-3">
      <Toggle
        icon={p.music_enabled ? Music : Music2}
        label="Background music"
        description="A relaxed jungle tune in menus and a faster one while you play"
        checked={p.music_enabled}
        onChange={(v) => update({ music_enabled: v })}
      />
      <VolumeSlider
        label="Music volume"
        value={p.music_volume}
        disabled={!p.music_enabled}
        onPreview={(v) => configureAudio({ musicVolume: v })}
        onCommit={(v) => update({ music_volume: v })}
      />
      <Toggle
        icon={p.sound_enabled ? Volume2 : VolumeX}
        label="Sound effects"
        description="Chimes, coins, fanfares and the countdown heartbeat"
        checked={p.sound_enabled}
        onChange={(v) => update({ sound_enabled: v })}
      />
      <VolumeSlider
        label="Effects volume"
        value={p.sfx_volume}
        disabled={!p.sound_enabled}
        onPreview={(v) => configureAudio({ sfxVolume: v })}
        onCommit={(v) => {
          update({ sfx_volume: v })
          sounds.coin()
        }}
      />
    </div>
  )
}
