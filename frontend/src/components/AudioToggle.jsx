// Quick music on/off button for the top bar
import { Music, Music2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

export default function AudioToggle({ className = '' }) {
  const { user, setProfile } = useAuth()
  const on = user.profile.music_enabled

  const toggle = async () => {
    const before = user.profile
    setProfile({ ...before, music_enabled: !on })
    try {
      const res = await api.patch('/api/profile/me', { music_enabled: !on })
      setProfile(res.data)
    } catch {
      setProfile(before)
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={on ? 'Turn music off' : 'Turn music on'}
      aria-pressed={on}
      className={`cursor-pointer rounded-xl p-2 text-white/80 hover:bg-white/10 ${className}`}
    >
      {on ? <Music className="h-5 w-5" /> : <Music2 className="h-5 w-5 opacity-50" />}
    </button>
  )
}
