// Login screen (VIRTUAL IDENTITY: prove who you are -> receive a JWT)
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { AuthCard, Field } from '../components/AuthCard'
import GameButton from '../components/GameButton'
import GoogleAuthButton from '../components/GoogleAuthButton'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../services/api'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ login: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(form.login.trim(), form.password)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      title="Welcome back!"
      subtitle="Log in to continue your quest"
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-bold text-banana-300 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        <Field
          label="Username or email"
          name="login"
          value={form.login}
          onChange={update}
          autoComplete="username"
          required
        />
        <Field
          label="Password"
          name="password"
          type="password"
          value={form.password}
          onChange={update}
          autoComplete="current-password"
          required
        />
        <div className="-mt-2 mb-4 text-right">
          <Link to="/forgot-password" className="text-sm font-semibold text-banana-300 hover:underline">
            Forgot password?
          </Link>
        </div>
        {error && <p className="mb-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
        <GameButton type="submit" size="lg" className="w-full" disabled={busy || !form.login || !form.password}>
          <LogIn /> {busy ? 'Logging in…' : 'Log in'}
        </GameButton>
      </form>
      <div className="my-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-white/45">
        <span className="h-px flex-1 bg-white/15" />
        or
        <span className="h-px flex-1 bg-white/15" />
      </div>
      <GoogleAuthButton
        onSuccess={() => navigate(location.state?.from || '/dashboard', { replace: true })}
        onError={setError}
      />
    </AuthCard>
  )
}
