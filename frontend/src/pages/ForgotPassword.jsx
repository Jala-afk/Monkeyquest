// Forgot password: 1) enter username/email  2) answer security question + new password
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, KeyRound, ShieldQuestion } from 'lucide-react'
import { AuthCard, Field } from '../components/AuthCard'
import GameButton from '../components/GameButton'
import PasswordStrength from '../components/PasswordStrength'
import { useAuth } from '../context/AuthContext'
import api, { errorMessage } from '../services/api'
import { passwordProblem } from '../services/validation'

export default function ForgotPassword() {
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [login, setLogin] = useState('')
  const [question, setQuestion] = useState('')
  const [form, setForm] = useState({ answer: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const findAccount = async (e) => {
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

  const reset = async (e) => {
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

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle={step === 1 ? 'No problem - let’s find your account' : 'Answer your security question'}
      backFallback="/login"
      footer={
        <Link to="/login" className="inline-flex items-center gap-1 font-bold text-banana-300 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to log in
        </Link>
      }
    >
      {step === 1 ? (
        <form onSubmit={findAccount} noValidate>
          <Field
            label="Username or email"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            autoComplete="username"
            autoFocus
          />
          {error && <p className="mb-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{error}</p>}
          <GameButton type="submit" size="lg" className="w-full" disabled={busy || login.trim().length < 3}>
            <ShieldQuestion /> {busy ? 'Looking…' : 'Continue'}
          </GameButton>
        </form>
      ) : (
        <form onSubmit={reset} noValidate>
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
