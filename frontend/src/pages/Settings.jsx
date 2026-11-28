// Settings: appearance, audio, game, privacy centre, account security, system status, credits
import { useState } from 'react'
import { Activity, LogOut, UserPlus } from 'lucide-react'
import GameButton from '../components/GameButton'
import SecuritySettings from '../components/SecuritySettings'
import PrivacySettings, { Toggle } from '../components/PrivacySettings'
import { AudioSettings, ThemePicker } from '../components/AppearanceSettings'
import { ErrorBox, PageTitle } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'
import api, { errorMessage } from '../services/api'

function Section({ title, children }) {
  return (
    <section className="glass space-y-3 rounded-3xl p-6">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  )
}

export default function Settings() {
  const { user, setProfile, logout } = useAuth()
  const { data: health } = useApi('/api/health')
  const [error, setError] = useState('')
  const p = user.profile

  const update = async (changes) => {
    setError('')
    setProfile({ ...p, ...changes }) // optimistic: the UI reacts straight away
    try {
      const res = await api.patch('/api/profile/me', changes)
      setProfile(res.data)
    } catch (err) {
      setProfile(p) // undo
      setError(errorMessage(err))
    }
  }

  const handleLogout = async () => {
    await logout()
  }

  const status = (value) => (
    <span className={`font-bold ${value === 'connected' || value === 'ok' ? 'text-leaf-300' : 'text-red-300'}`}>
      {value === 'connected' || value === 'ok' ? '● Connected' : '● Unavailable'}
    </span>
  )

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageTitle emoji="⚙️" title="Settings" />
      <ErrorBox message={error} />

      <Section title="🎨 Theme">
        <ThemePicker update={update} />
      </Section>

      <Section title="🎵 Sound & music">
        <AudioSettings update={update} />
      </Section>

      <Section title="🎮 Game">
        <Toggle
          icon={Activity}
          label="Show event log during games"
          description="Displays every game event as it fires (great for demos)"
          checked={p.show_event_log}
          onChange={(v) => update({ show_event_log: v })}
        />
        <GameButton variant="ghost" size="sm" to="/dashboard?tutorial=1">
          🎓 Replay the tutorial
        </GameButton>
      </Section>

      <Section title="🔐 Privacy centre">
        <PrivacySettings update={update} />
      </Section>

      <Section title="👤 Account">
        <p className="text-white/70">
          Logged in as <b>@{user.username}</b> {user.email && `(${user.email})`}
        </p>
        <div className="flex flex-wrap gap-3">
          {user.is_guest && (
            <GameButton variant="leaf" to="/register">
              <UserPlus className="h-5 w-5" /> Create account & keep progress
            </GameButton>
          )}
          <GameButton variant="danger" onClick={handleLogout}>
            <LogOut className="h-5 w-5" /> Log out
          </GameButton>
        </div>
        <SecuritySettings />
      </Section>

      <Section title="📡 System status">
        <p className="flex justify-between">FastAPI backend {status(health?.status)}</p>
        <p className="flex justify-between">PostgreSQL database {status(health?.database)}</p>
        <p className="flex justify-between">UoB Banana API {status(health?.banana_api)}</p>
      </Section>

      <section className="glass rounded-3xl p-6 text-sm text-white/70">
        <h2 className="mb-2 text-xl font-bold text-white">Credits & references</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Banana API by Marc Conrad, University of Bedfordshire (marcconrad.com/uob/banana)</li>
          <li>React, Vite, Tailwind CSS, Framer Motion, Lucide icons, Three.js, React Three Fiber</li>
          <li>Python FastAPI, SQLAlchemy, Alembic, PostgreSQL, bcrypt, PyJWT</li>
          <li>Music and sound effects are generated live with the Web Audio API</li>
          <li>Parts of the code were written with help from Claude (Anthropic AI), as noted in each file</li>
        </ul>
        <p className="mt-3">CIS046-3 Software For Enterprise · Assignment 1</p>
      </section>
    </div>
  )
}
