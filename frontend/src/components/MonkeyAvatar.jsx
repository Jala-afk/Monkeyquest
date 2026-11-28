// The player's monkey: avatar emoji in a coloured bubble, wearing their equipped accessory
import { ACCESSORIES } from '../services/game'

const SIZES = {
  sm: { box: 'h-10 w-10 text-2xl', acc: 'text-base -top-2' },
  md: { box: 'h-16 w-16 text-4xl', acc: 'text-2xl -top-3' },
  lg: { box: 'h-28 w-28 text-7xl', acc: 'text-4xl -top-5' },
}

export default function MonkeyAvatar({ profile, size = 'md', className = '' }) {
  const s = SIZES[size]
  const accessory = profile?.equipped_accessory ? ACCESSORIES[profile.equipped_accessory] : null
  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border-4 border-white/30 ${s.box} ${className}`}
      style={{ background: `radial-gradient(circle at 35% 30%, ${profile?.monkey_color || '#8b5a2b'}, #2b1a0b)` }}
    >
      <span aria-hidden>{profile?.avatar || '🐒'}</span>
      {accessory && (
        <span className={`absolute left-1/2 -translate-x-1/2 ${s.acc}`} aria-hidden>
          {accessory}
        </span>
      )}
    </div>
  )
}
