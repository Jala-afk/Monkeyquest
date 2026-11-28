// Registration screen - also used to turn a guest into a full account (keeping progress)
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { AuthCard, Field, SelectField } from '../components/AuthCard'
import GameButton from '../components/GameButton'
import GoogleAuthButton from '../components/GoogleAuthButton'
import PasswordStrength from '../components/PasswordStrength'
import { useAuth } from '../context/AuthContext'
import api, { errorMessage } from '../services/api'
import { answerProblem, emailProblem, passwordProblem, usernameProblem } from '../services/validation'

// Same rules as the server (the server checks again - never trust the browser alone)
function validate(form) {
  const errors = {
    username: usernameProblem(form.username),
    email: emailProblem(form.email),
    password: passwordProblem(form.password),
    confirm: form.confirm !== form.password ? 'Passwords do not match' : '',
    security_question: form.security_question ? '' : 'Choose a question',
    security_answer: answerProblem(form.security_answer),
  }
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v))
}

export default function Register() {
  const { user, register, upgradeGuest } = useAuth()
  const navigate = useNavigate()
  const isUpgrade = Boolean(user?.is_guest)
  const [questions, setQuestions] = useState([])
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirm: '',
    security_question: '',
    security_answer: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api
      .get('/api/auth/security-questions')
      .then((res) => setQuestions(res.data))
      .catch((err) => setServerError(errorMessage(err)))
  }, [])

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    setServerError('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const action = isUpgrade ? upgradeGuest : register
      await action({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        security_question: form.security_question,
        security_answer: form.security_answer.trim(),
      })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setServerError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      title={isUpgrade ? 'Save your progress' : 'Join the quest!'}
      subtitle={isUpgrade ? 'Turn your guest monkey into a real account' : 'Create your monkey explorer account'}
      backFallback={isUpgrade ? '/dashboard' : '/'}
      footer={
        isUpgrade ? (
          <Link to="/dashboard" className="font-bold text-banana-300 hover:underline">
            Back to the game
          </Link>
        ) : (
          <>
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-banana-300 hover:underline">
              Log in
            </Link>
          </>
        )
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        <Field
          label="Username"
          name="username"
          value={form.username}
          onChange={update}
          error={errors.username}
          autoComplete="username"
        />
        <Field
          label="Email"
          name="email"
          type="email"
          value={form.email}
          onChange={update}
          error={errors.email}
          autoComplete="email"
        />
        <Field
          label="Password"
          name="password"
          type="password"
          value={form.password}
          onChange={update}
          error={errors.password}
          autoComplete="new-password"
        />
        <PasswordStrength password={form.password} />
        <Field
          label="Confirm password"
          name="confirm"
          type="password"
          value={form.confirm}
          onChange={update}
          error={errors.confirm}
          autoComplete="new-password"
        />

        <div className="mb-4 rounded-2xl bg-black/20 p-4">
          <p className="mb-3 text-sm text-white/70">
            🔐 Pick a security question. You will need the answer if you ever forget your password.
          </p>
          <SelectField
            label="Security question"
            name="security_question"
            value={form.security_question}
            onChange={update}
            options={questions}
            error={errors.security_question}
          />
          <Field
            label="Your answer"
            name="security_answer"
            type="password"
            value={form.security_answer}
            onChange={update}
            error={errors.security_answer}
            autoComplete="off"
          />
        </div>

        <p className="mb-4 text-center text-xs text-white/55">
          By creating an account you agree to our{' '}
          <Link to="/privacy" className="font-semibold text-banana-300 underline">
            privacy policy
          </Link>
          . We only store what the game needs.
        </p>
        {serverError && <p className="mb-4 rounded-xl bg-red-500/20 px-4 py-2 text-red-200">{serverError}</p>}
        <GameButton type="submit" size="lg" variant="leaf" className="w-full" disabled={busy}>
          <UserPlus /> {busy ? 'Creating…' : isUpgrade ? 'Save my monkey' : 'Create account'}
        </GameButton>
      </form>
      <div className="my-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-white/45">
        <span className="h-px flex-1 bg-white/15" />
        or
        <span className="h-px flex-1 bg-white/15" />
      </div>
      <GoogleAuthButton
        label={isUpgrade ? 'Save progress with Google' : 'Continue with Google'}
        onSuccess={() => navigate('/dashboard', { replace: true })}
        onError={setServerError}
      />
    </AuthCard>
  )
}
