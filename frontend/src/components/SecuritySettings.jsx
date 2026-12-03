// Settings section: Email MFA toggle, change password, and security question (VIRTUAL IDENTITY)
import { useEffect, useState } from 'react'
import { KeyRound, MailCheck, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Field, SelectField } from './AuthCard'
import GameButton from './GameButton'
import PasswordStrength from './PasswordStrength'
import { Toggle } from './PrivacySettings'
import { useAuth } from '../context/AuthContext'
import api, { errorMessage } from '../services/api'
import { toast } from '../services/toast'
import { answerProblem, passwordProblem } from '../services/validation'

function ChangePasswordForm() {
  const { changePassword } = useAuth()
  const [form, setForm] = useState({ current: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (!form.current) found.current = 'Enter your current password'
    const pw = passwordProblem(form.password)
    if (pw) found.password = pw
    if (form.confirm !== form.password) found.confirm = 'Passwords do not match'
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await changePassword(form.current, form.password)
      setForm({ current: '', password: '', confirm: '' })
      toast('Password changed. Other devices were logged out.')
    } catch (err) {
      setErrors({ current: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl bg-black/20 p-5">
      <h3 className="mb-3 flex items-center gap-2 font-bold">
        <KeyRound className="h-5 w-5 text-banana-300" /> Change password
      </h3>
      <Field
        label="Current password"
        name="current"
        type="password"
        value={form.current}
        onChange={update}
        error={errors.current}
        autoComplete="current-password"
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
      <GameButton type="submit" size="sm" disabled={busy}>
        {busy ? 'Saving…' : 'Change password'}
      </GameButton>
    </form>
  )
}

function SecurityQuestionForm() {
  const { user, setUser } = useAuth()
  const [questions, setQuestions] = useState([])
  const [form, setForm] = useState({ question: user.security_question || '', answer: '', password: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  useEffect(() => {
    api
      .get('/api/auth/security-questions')
      .then((res) => setQuestions(res.data))
      .catch(() => {})
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (!form.question) found.question = 'Choose a question'
    const ans = answerProblem(form.answer)
    if (ans) found.answer = ans
    if (!form.password) found.password = 'Enter your password to confirm'
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const { data } = await api.put('/api/auth/security-question', {
        password: form.password,
        security_question: form.question,
        security_answer: form.answer.trim(),
      })
      setUser(data)
      setForm({ ...form, answer: '', password: '' })
      toast('Security question saved')
    } catch (err) {
      setErrors({ password: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl bg-black/20 p-5">
      <h3 className="mb-1 flex items-center gap-2 font-bold">
        {user.security_question ? (
          <ShieldCheck className="h-5 w-5 text-leaf-300" />
        ) : (
          <ShieldAlert className="h-5 w-5 text-orange-300" />
        )}
        Security question
      </h3>
      <p className="mb-3 text-sm text-white/60">
        {user.security_question
          ? 'Used to reset your password if you forget it.'
          : 'Not set yet - without it you cannot reset a forgotten password.'}
      </p>
      <SelectField
        label="Question"
        name="question"
        value={form.question}
        onChange={update}
        options={questions}
        error={errors.question}
      />
      <Field
        label="Answer"
        name="answer"
        type="password"
        value={form.answer}
        onChange={update}
        error={errors.answer}
        autoComplete="off"
      />
      <Field
        label="Your password (to confirm)"
        name="password"
        type="password"
        value={form.password}
        onChange={update}
        error={errors.password}
        autoComplete="current-password"
      />
      <GameButton type="submit" size="sm" disabled={busy}>
        {busy ? 'Saving…' : 'Save security question'}
      </GameButton>
    </form>
  )
}

export default function SecuritySettings() {
  const { user, toggleMfa } = useAuth()
  const [mfaBusy, setMfaBusy] = useState(false)
  if (user.is_guest) return null
  if (user.auth_provider === 'google') {
    return (
      <div className="rounded-2xl bg-black/20 p-4 text-sm text-white/75">
        <p className="font-bold text-white">Signed in with Google</p>
        <p className="mt-1">Your account uses Google Sign-In, so no separate Monkey Quest password is required.</p>
      </div>
    )
  }

  const handleMfaToggle = async (enabled) => {
    setMfaBusy(true)
    try {
      await toggleMfa(enabled)
      toast(enabled ? 'Email MFA turned ON for login' : 'Email MFA turned OFF')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setMfaBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className={mfaBusy ? 'pointer-events-none opacity-60' : ''}>
        <Toggle
          icon={MailCheck}
          label={`Email MFA (Two-Factor Login): ${user.mfa_enabled ? 'ON' : 'OFF'}`}
          description={
            user.email
              ? `When ON, logging in sends a 6-digit OTP code to ${user.email}`
              : 'Add an email address to enable Email MFA'
          }
          checked={Boolean(user.mfa_enabled)}
          onChange={handleMfaToggle}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ChangePasswordForm />
        <SecurityQuestionForm />
      </div>
    </div>
  )
}
