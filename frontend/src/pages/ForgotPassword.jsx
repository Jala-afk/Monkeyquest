// Forgot password: Email Reset OTP + Reset Link, or Security Question recovery
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, KeyRound, Mail, RefreshCw, ShieldQuestion } from 'lucide-react'
import { AuthCard, Field } from '../components/AuthCard'
import GameButton from '../components/GameButton'
import PasswordStrength from '../components/PasswordStrength'
import { useAuth } from '../context/AuthContext'
import api, { errorMessage } from '../services/api'
import { toast } from '../services/toast'
import { passwordProblem } from '../services/validation'

export default function ForgotPassword() {
  const { resetPassword, resetPasswordByEmail } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const linkToken = params.get('token') || ''

  const [method, setMethod] = useState('email') // 'email' | 'question'
  const [step, setStep] = useState(1)
  const [login, setLogin] = useState('')
  const [question, setQuestion] = useState('')
  const [emailInfo, setEmailInfo] = useState(null) // { masked_email, dev_otp, dev_reset_link }
  const [form, setForm] = useState({ otp: '', answer: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const switchMethod = (next) => {
    setMethod(next)
    setStep(1)
    setError('')
    setErrors({})
  }

  const sendResetEmail = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data } = await api.post('/api/auth/forgot-password/email', { login: login.trim() })
      setEmailInfo({
        masked_email: data.masked_email || 'your email',
        dev_otp: data.dev_otp || '',
        dev_reset_link: data.dev_reset_link || '',
      })
      setStep(2)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const findAccountQuestion = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data } = await api.post('/api/auth/forgot-password', { login: login.trim() })
      setQuestion(data.question)
      setStep(2)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const resetViaLink = async (e) => {
    e.preventDefault()
    const found = {}
    const pw = passwordProblem(form.password)
    if (pw) found.password = pw
    if (form.confirm !== form.password) found.confirm = 'Passwords do not match'
    setErrors(found)
    setError('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await resetPasswordByEmail({ token: linkToken, new_password: form.password })
      navigate('/dashboard', { replace: true, state: { toast: 'Password reset - welcome back!' } })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const resetViaOtp = async (e) => {
    e.preventDefault()
    const found = {}
    if (form.otp.trim().length < 6) found.otp = 'Enter the 6-digit reset OTP'
    const pw = passwordProblem(form.password)
    if (pw) found.password = pw
    if (form.confirm !== form.password) found.confirm = 'Passwords do not match'
    setErrors(found)
    setError('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await resetPasswordByEmail({
        login: login.trim(),
        otp: form.otp.trim(),
        new_password: form.password,
      })
      navigate('/dashboard', { replace: true, state: { toast: 'Password reset - welcome back!' } })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const resetViaQuestion = async (e) => {
    e.preventDefault()
    const found = {}
    if (!form.answer.trim()) found.answer = 'Type your answer'
    const pw = passwordProblem(form.password)
    if (pw) found.password = pw
    if (form.confirm !== form.password) found.confirm = 'Passwords do not match'
    setErrors(found)
    setError('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await resetPassword({ login: login.trim(), answer: form.answer, new_password: form.password })
      navigate('/dashboard', { replace: true, state: { toast: 'Password reset - welcome back!' } })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (linkToken) {
    return (
      <AuthCard
        title="Set new password"
        subtitle="Reset link verified — choose a new password"
        backFallback="/login"
        footer={
          <Link to="/login" className="inline-flex items-center gap-1 font-bold text-banana-300 hover:underline">
            <ArrowLeft className="h-4 w-4" /> Back to log in
          </Link>
        }
      >
        <form onSubmit={resetViaLink} noValidate>
          <Field
            label="New password"
            name="password"
            type="password"
            value={form.password}
            onChange={update}
            error={errors.password}
            autoComplete="new-password"
            autoFocus
          />
          <PasswordStrength password={form.password} />
          <Field
            label="Confirm new password"
            name="confirm"
            type="password"
            value={form.confirm}
            onChange={update}
            error={errors.confirm}
            autoComplete="new-password"
          />
          {error && <p className="mb-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
          <GameButton type="submit" size="lg" variant="leaf" className="w-full" disabled={busy}>
            <KeyRound /> {busy ? 'Resetting…' : 'Reset password'}
          </GameButton>
        </form>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle={
        step === 1
          ? 'Get a reset OTP & link by email, or use your security question'
          : method === 'email'
            ? `Enter the 6-digit OTP sent to ${emailInfo?.masked_email || 'your email'}`
            : 'Answer your security question'
      }
      backFallback="/login"
      footer={
        <Link to="/login" className="inline-flex items-center gap-1 font-bold text-banana-300 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to log in
        </Link>
      }
    >
      {step === 1 && (
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-black/25 p-1">
          <button
            type="button"
            onClick={() => switchMethod('email')}
            className={`cursor-pointer rounded-xl px-3 py-2 text-sm font-bold transition ${
              method === 'email' ? 'bg-banana-400 text-jungle-950' : 'text-white/75 hover:text-white'
            }`}
          >
            Email OTP & Link
          </button>
          <button
            type="button"
            onClick={() => switchMethod('question')}
            className={`cursor-pointer rounded-xl px-3 py-2 text-sm font-bold transition ${
              method === 'question' ? 'bg-banana-400 text-jungle-950' : 'text-white/75 hover:text-white'
            }`}
          >
            Security question
          </button>
        </div>
      )}

      {step === 1 ? (
        <form onSubmit={method === 'email' ? sendResetEmail : findAccountQuestion} noValidate>
          <Field
            label="Email or username"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            autoComplete="username"
            autoFocus
          />
          {error && <p className="mb-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
          <GameButton type="submit" size="lg" className="w-full" disabled={busy || login.trim().length < 3}>
            {method === 'email' ? <Mail /> : <ShieldQuestion />}
            {busy ? 'Sending…' : method === 'email' ? 'Send reset OTP & link' : 'Continue'}
          </GameButton>
        </form>
      ) : method === 'email' ? (
        <form onSubmit={resetViaOtp} noValidate>
          <div className="mb-4 rounded-2xl bg-leaf-500/15 px-4 py-3 text-sm text-leaf-200">
            We sent both a <b>6-digit Reset OTP</b> and a <b>Reset Link</b> to your email. Enter the OTP below or
            click the link in your inbox.
          </div>
          {emailInfo?.dev_otp && (
            <div className="mb-4 space-y-1 rounded-xl bg-banana-400/15 px-4 py-2.5 text-xs text-banana-200">
              <p>
                Email preview (SMTP not configured): Reset OTP is{' '}
                <b className="text-sm tracking-widest">{emailInfo.dev_otp}</b>
              </p>
              {emailInfo.dev_reset_link && (
                <p className="truncate">
                  Reset link:{' '}
                  <Link
                    to={emailInfo.dev_reset_link.replace(/^https?:\/\/[^/]+/, '')}
                    className="font-bold underline"
                  >
                    Open reset link
                  </Link>
                </p>
              )}
            </div>
          )}
          <Field
            label="6-digit Reset OTP"
            name="otp"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={form.otp}
            onChange={(e) => setForm({ ...form, otp: e.target.value.replace(/\D/g, '').slice(0, 6) })}
            error={errors.otp}
            autoComplete="one-time-code"
            autoFocus
          />
          <Field
            label="New password"
            name="password"
            type="password"
            value={form.password}
            onChange={update}
            error={errors.password}
            autoComplete="new-password"
          />
          <PasswordStrength password={form.password} />
          <Field
            label="Confirm new password"
            name="confirm"
            type="password"
            value={form.confirm}
            onChange={update}
            error={errors.confirm}
            autoComplete="new-password"
          />
          {error && <p className="mb-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
          <GameButton type="submit" size="lg" variant="leaf" className="w-full" disabled={busy}>
            <KeyRound /> {busy ? 'Resetting…' : 'Reset password'}
          </GameButton>
          <div className="mt-3 flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setError('')
                setBusy(true)
                try {
                  const { data } = await api.post('/api/auth/forgot-password/email', { login: login.trim() })
                  setEmailInfo({
                    masked_email: data.masked_email || 'your email',
                    dev_otp: data.dev_otp || '',
                    dev_reset_link: data.dev_reset_link || '',
                  })
                  toast('Reset OTP & link sent again')
                } catch (err) {
                  setError(errorMessage(err))
                } finally {
                  setBusy(false)
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-banana-300 hover:underline disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Resend OTP & link
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="cursor-pointer text-white/60 hover:text-white hover:underline"
            >
              Change email
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={resetViaQuestion} noValidate>
          <div className="mb-4 rounded-2xl bg-banana-400/15 px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-wider text-banana-300">Security question</p>
            <p className="text-lg font-semibold">{question}</p>
          </div>
          <Field
            label="Your answer"
            name="answer"
            type="password"
            value={form.answer}
            onChange={update}
            error={errors.answer}
            autoFocus
            autoComplete="off"
          />
          <Field
            label="New password"
            name="password"
            type="password"
            value={form.password}
            onChange={update}
            error={errors.password}
            autoComplete="new-password"
          />
          <PasswordStrength password={form.password} />
          <Field
            label="Confirm new password"
            name="confirm"
            type="password"
            value={form.confirm}
            onChange={update}
            error={errors.confirm}
            autoComplete="new-password"
          />
          {error && <p className="mb-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
          <GameButton type="submit" size="lg" variant="leaf" className="w-full" disabled={busy}>
            <KeyRound /> {busy ? 'Resetting…' : 'Reset password'}
          </GameButton>
          <p className="mt-3 text-center text-xs text-white/50">
            Answers are not case-sensitive. After 5 wrong answers you must wait 15 minutes.
          </p>
        </form>
      )}
    </AuthCard>
  )
}
