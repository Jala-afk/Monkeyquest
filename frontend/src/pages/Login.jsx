// Login screen (VIRTUAL IDENTITY: password + optional email OTP verification -> JWT)
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react'
import { AuthCard, Field } from '../components/AuthCard'
import GameButton from '../components/GameButton'
import GoogleAuthButton from '../components/GoogleAuthButton'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../services/api'
import { toast } from '../services/toast'

export default function Login() {
  const { login, verifyLoginOtp, resendLoginOtp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ login: '', password: '' })
  const [mfa, setMfa] = useState(null) // { mfa_token, masked_email, dev_otp }
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const redirectTarget = location.state?.from || '/dashboard'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await login(form.login.trim(), form.password)
      if (res?.mfa_required) {
        setMfa({
          mfa_token: res.mfa_token,
          masked_email: res.masked_email,
          dev_otp: res.dev_otp || '',
        })
        setOtp('')
        return
      }
      navigate(redirectTarget, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await verifyLoginOtp(mfa.mfa_token, otp.trim())
      navigate(redirectTarget, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setBusy(true)
    try {
      const res = await resendLoginOtp(mfa.mfa_token)
      setMfa({
        mfa_token: res.mfa_token,
        masked_email: res.masked_email,
        dev_otp: res.dev_otp || '',
      })
      toast('A new verification code was sent to your email')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      title={mfa ? 'Verify your login' : 'Welcome back!'}
      subtitle={mfa ? `Enter the 6-digit code sent to ${mfa.masked_email}` : 'Log in to continue your quest'}
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-bold text-banana-300 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {mfa ? (
        <form onSubmit={handleVerifyOtp} noValidate>
          <div className="mb-4 flex items-center gap-3 rounded-2xl bg-leaf-500/15 px-4 py-3 text-sm text-leaf-200">
            <MailCheck className="h-5 w-5 shrink-0 text-leaf-300" />
            <span>
              Email MFA is enabled on your account. Enter the 6-digit OTP sent to <b>{mfa.masked_email}</b>.
            </span>
          </div>
          {mfa.dev_otp && (
            <p className="mb-4 rounded-xl bg-banana-400/15 px-4 py-2 text-sm text-banana-200">
              Email preview (SMTP not configured): your OTP is <b className="tracking-widest">{mfa.dev_otp}</b>
            </p>
          )}
          <Field
            label="6-digit OTP code"
            name="otp"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            autoComplete="one-time-code"
            autoFocus
            required
          />
          {error && <p className="mb-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
          <GameButton type="submit" size="lg" variant="leaf" className="w-full" disabled={busy || otp.length < 6}>
            <ShieldCheck /> {busy ? 'Verifying…' : 'Verify & log in'}
          </GameButton>
          <div className="mt-4 flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={busy}
              onClick={handleResend}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-banana-300 hover:underline disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Resend OTP
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMfa(null)
                setOtp('')
                setError('')
              }}
              className="cursor-pointer text-white/70 hover:text-white hover:underline"
            >
              Back to password
            </button>
          </div>
        </form>
      ) : (
        <>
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
            onSuccess={() => navigate(redirectTarget, { replace: true })}
            onError={setError}
          />
        </>
      )}
    </AuthCard>
  )
}
