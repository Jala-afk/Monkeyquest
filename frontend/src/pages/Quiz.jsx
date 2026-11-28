// Monkey Quest - quiz gameplay screen (EVENT-DRIVEN PROGRAMMING)
//
// User actions (clicks, key presses) and the timer are *events*. Each handler emits a game
// event on the bus (ANSWER_SELECTED, TIME_UP, ANSWER_CORRECT, ...). Sound, animations, the
// reacting monkey and the event log all listen to the bus independently.
//
// The browser never knows the right answer: it sends the chosen option id to the server,
// and the server replies whether it was correct (INTEROPERABILITY + anti-cheating).
//
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Delete, Divide, Flame, Heart, Lightbulb, Pause, SkipForward } from 'lucide-react'
import BackButton from '../components/BackButton'
import ConfirmDialog from '../components/ConfirmDialog'
import PauseMenu from '../components/PauseMenu'
import BananaBurst from '../components/BananaBurst'
import EventLog from '../components/EventLog'
import GameButton from '../components/GameButton'
import LoadingScreen from '../components/LoadingScreen'
import ReactiveMonkey from '../components/ReactiveMonkey'
import AchievementToasts from '../components/AchievementToasts'
import TimerRing from '../components/TimerRing'
import { useAuth } from '../context/AuthContext'
import { gameBus } from '../events/eventBus'
import { GAME_EVENTS } from '../events/gameEvents'
import api, { errorMessage } from '../services/api'
import { MODES } from '../services/game'
import { setTrack } from '../audio/soundManager'

const KEY_LABELS = ['1', '2', '3', '4']

export default function Quiz() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const { user, refreshUser } = useAuth()

  const [phase, setPhase] = useState('loading') // loading | question | submitting | feedback | error
  const [q, setQ] = useState(null) // current question payload from the server
  const [result, setResult] = useState(null) // last answer result
  const [selected, setSelected] = useState(null)
  const [numberInput, setNumberInput] = useState('')
  const [timeLeft, setTimeLeft] = useState(0)
  const [attackLeft, setAttackLeft] = useState(null)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState(null)
  const [imageFailed, setImageFailed] = useState(false)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const [quitting, setQuitting] = useState(false)

  const phaseRef = useRef(phase)
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  // ---------------------------------------------------------------- end of game
  const announceEnd = useCallback(
    (s) => {
      setSummary(s)
      if (s.mode === 'adventure') {
        gameBus.emit(s.passed ? GAME_EVENTS.LEVEL_COMPLETED : GAME_EVENTS.LEVEL_FAILED, {
          level: s.level?.level_name,
          stars: s.stars,
          score: s.score,
        })
      } else {
        gameBus.emit(GAME_EVENTS.GAME_OVER, { mode: s.mode, score: s.score })
      }
      for (const a of s.achievements) gameBus.emit(GAME_EVENTS.ACHIEVEMENT_UNLOCKED, a)
      refreshUser().catch(() => {})
    },
    [refreshUser],
  )

  // ---------------------------------------------------------------- load question
  const loadQuestion = useCallback(async () => {
    setPhase('loading')
    setSelected(null)
    setResult(null)
    setNumberInput('')
    setImageFailed(false)
    try {
      const { data } = await api.get(`/api/game/${sessionId}/question`)
      if (data.finished) {
        announceEnd(data.summary)
        navigate(`/results/${sessionId}`, { replace: true })
        return
      }
      setQ(data)
      setTimeLeft(data.time_remaining ?? 0)
      setAttackLeft(data.time_attack_seconds_left)
      if (data.paused) {
        setPhase('paused') // e.g. the page was refreshed while paused
        return
      }
      setPhase('question')
      gameBus.emit(GAME_EVENTS.QUESTION_STARTED, {
        index: data.index + 1,
        kind: data.question.kind,
        category: data.question.category?.name,
      })
    } catch (err) {
      setError(errorMessage(err))
      setPhase('error')
    }
  }, [sessionId, navigate, announceEnd])

  useEffect(() => {
    const id = setTimeout(() => {
      loadQuestion()
    }, 0)
    return () => clearTimeout(id)
  }, [loadQuestion])

  // faster background music while playing, calm music again when leaving
  useEffect(() => {
    setTrack('game')
    return () => setTrack('menu')
  }, [])

  // ---------------------------------------------------------------- submit answer
  const submit = useCallback(
    async (body) => {
      if (phaseRef.current !== 'question') return
      setPhase('submitting')
      try {
        const { data } = await api.post(`/api/game/${sessionId}/answer`, body)
        if (data.time_up) {
          announceEnd(data.summary)
          navigate(`/results/${sessionId}`, { replace: true })
          return
        }
        setResult(data)
        setQ((prev) => ({
          ...prev,
          lives: data.lives,
          score: data.score,
          streak: data.streak,
          bananas_earned: data.bananas_earned,
        }))
        setPhase('feedback')

        // Emit events - listeners decide what to do with them
        gameBus.emit(GAME_EVENTS.ANSWER_SUBMITTED, { correct: data.correct, points: data.points })
        if (data.correct) {
          gameBus.emit(GAME_EVENTS.ANSWER_CORRECT, { points: data.points, streak: data.streak })
          if (data.streak_bonus > 0)
            gameBus.emit(GAME_EVENTS.STREAK_BONUS, { streak: data.streak, bonus: data.streak_bonus })
          if (data.bananas > 0) gameBus.emit(GAME_EVENTS.REWARD_COLLECTED, { bananas: data.bananas })
        } else {
          gameBus.emit(GAME_EVENTS.ANSWER_WRONG, { timedOut: data.timed_out })
          if (data.max_lives > 0) gameBus.emit(GAME_EVENTS.LIFE_LOST, { livesLeft: data.lives })
        }
        if (data.finished) announceEnd(data.summary)
      } catch (err) {
        setError(errorMessage(err))
        setPhase('error')
      }
    },
    [sessionId, navigate, announceEnd],
  )

  const chooseOption = useCallback(
    (option) => {
      if (phaseRef.current !== 'question') return
      setSelected(option.id)
      gameBus.emit(GAME_EVENTS.ANSWER_SELECTED, { optionId: option.id, text: option.text })
      submit({ option_id: option.id })
    },
    [submit],
  )

  const submitNumber = useCallback(() => {
    if (numberInput === '') return
    gameBus.emit(GAME_EVENTS.ANSWER_SELECTED, { number: Number(numberInput) })
    submit({ number: Number(numberInput) })
  }, [numberInput, submit])

  const next = useCallback(() => {
    if (summary) navigate(`/results/${sessionId}`, { replace: true })
    else loadQuestion()
  }, [summary, navigate, sessionId, loadQuestion])

  // ---------------------------------------------------------------- per-question timer
  useEffect(() => {
    if (phase !== 'question' || !q?.time_limit) return undefined
    const deadline = Date.now() + (q.time_remaining ?? q.time_limit) * 1000
    let lastSecond = null
    const id = setInterval(() => {
      const left = Math.max(0, (deadline - Date.now()) / 1000)
      setTimeLeft(left)
      const second = Math.ceil(left)
      if (second !== lastSecond) {
        lastSecond = second
        gameBus.emit(GAME_EVENTS.TIMER_TICK, { secondsLeft: second })
      }
      if (left <= 0) {
        clearInterval(id)
        gameBus.emit(GAME_EVENTS.TIME_UP, { index: q.index + 1 })
        submit({}) // no answer -> the server records a timeout
      }
    }, 200)
    return () => clearInterval(id)
  }, [phase, q, submit])

  // ---------------------------------------------------------------- time-attack clock
  useEffect(() => {
    if (q?.mode !== 'time_attack' || q.time_attack_seconds_left == null || q.paused) return undefined
    const deadline = Date.now() + q.time_attack_seconds_left * 1000
    const id = setInterval(() => {
      const left = Math.max(0, (deadline - Date.now()) / 1000)
      setAttackLeft(left)
      if (left <= 0) {
        clearInterval(id)
        gameBus.emit(GAME_EVENTS.TIME_UP, { mode: 'time_attack' })
        if (phaseRef.current === 'question' || phaseRef.current === 'feedback') loadQuestion()
      }
    }, 250)
    return () => clearInterval(id)
  }, [q, loadQuestion])

  // In Time Attack there is no time to read explanations: auto-advance.
  useEffect(() => {
    if (phase === 'feedback' && q?.mode === 'time_attack' && !summary) {
      const id = setTimeout(next, 900)
      return () => clearTimeout(id)
    }
    return undefined
  }, [phase, q?.mode, summary, next])

  // ---------------------------------------------------------------- lifelines
  const activateLifeline = useCallback(
    async (type) => {
      if (phaseRef.current !== 'question') return
      try {
        const { data } = await api.post(`/api/game/${sessionId}/lifeline`, { type })
        gameBus.emit(GAME_EVENTS.LIFELINE_USED, { type })
        if (type === 'skip') {
          if (data.finished) {
            announceEnd(data.summary)
            navigate(`/results/${sessionId}`, { replace: true })
          } else loadQuestion()
          return
        }
        setQ((prev) => ({
          ...prev,
          lifelines: data.lifelines,
          hint_text: data.hint_text ?? prev.hint_text,
          question:
            type === 'fifty'
              ? {
                  ...prev.question,
                  options: prev.question.options.filter((o) => !data.removed_option_ids.includes(o.id)),
                }
              : prev.question,
        }))
      } catch (err) {
        setError(errorMessage(err))
        setTimeout(() => setError(''), 2500)
      }
    },
    [sessionId, announceEnd, navigate, loadQuestion],
  )

  const quit = () => setConfirmQuit(true)

  const confirmQuitGame = async () => {
    setQuitting(true)
    await api.post(`/api/game/${sessionId}/quit`).catch(() => {})
    navigate('/dashboard')
  }

  // ---------------------------------------------------------------- pause / resume
  const [pauseBusy, setPauseBusy] = useState(false)
  const canPause = q && q.mode !== 'challenge' && q.pauses_left > 0

  const pause = useCallback(
    async (reason = 'button') => {
      if (phaseRef.current !== 'question' || pauseBusy) return
      setPauseBusy(true)
      try {
        const { data } = await api.post(`/api/game/${sessionId}/pause`, { action: 'pause' })
        setQ((prev) => ({ ...prev, ...data, question: null })) // forget the question while paused
        setPhase('paused')
        gameBus.emit(GAME_EVENTS.GAME_PAUSED, { reason, pausesLeft: data.pauses_left })
      } catch (err) {
        setError(errorMessage(err))
        setTimeout(() => setError(''), 2500)
      } finally {
        setPauseBusy(false)
      }
    },
    [sessionId, pauseBusy],
  )

  const resume = useCallback(async () => {
    setPauseBusy(true)
    try {
      await api.post(`/api/game/${sessionId}/pause`, { action: 'resume' })
      gameBus.emit(GAME_EVENTS.GAME_RESUMED)
      await loadQuestion() // fetch the question again with the corrected time
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPauseBusy(false)
    }
  }, [sessionId, loadQuestion])

  // Switching to another tab or window pauses automatically (if pauses are left)
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && canPause && phaseRef.current === 'question') pause('tab hidden')
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [canPause, pause])

  // ---------------------------------------------------------------- keyboard events
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return
      const key = e.key.toLowerCase()
      if (key === 'escape' || key === 'p') {
        if (phaseRef.current === 'paused') resume()
        else if (canPause) pause('keyboard')
        return
      }
      if (phaseRef.current === 'feedback' && (key === 'enter' || key === ' ')) {
        e.preventDefault()
        next()
        return
      }
      if (phaseRef.current !== 'question' || !q) return
      if (key === 'h') activateLifeline('hint')
      else if (key === 'x') activateLifeline('fifty')
      else if (key === 's') activateLifeline('skip')
      else if (q.question.kind === 'banana') {
        if (/^[0-9]$/.test(key)) setNumberInput((n) => (n + key).slice(-2))
        else if (key === 'backspace') setNumberInput((n) => n.slice(0, -1))
        else if (key === 'enter') submitNumber()
      } else {
        const options = q.question.options
        const idx = KEY_LABELS.indexOf(key)
        if (idx >= 0 && options[idx]) chooseOption(options[idx])
        if (q.question.qtype === 'true_false') {
          if (key === 't') chooseOption(options.find((o) => o.text === 'True'))
          if (key === 'f') chooseOption(options.find((o) => o.text === 'False'))
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [q, next, activateLifeline, submitNumber, chooseOption, canPause, pause, resume])

  // ---------------------------------------------------------------- render
  const quitDialog = (
    <ConfirmDialog
      open={confirmQuit}
      title="Quit this game?"
      message="You will not keep the bananas from this round."
      confirmLabel="Quit game"
      cancelLabel="Keep playing"
      variant="danger"
      busy={quitting}
      onConfirm={confirmQuitGame}
      onCancel={() => setConfirmQuit(false)}
    />
  )

  if (phase === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-6xl">🙈</div>
        <p className="text-xl">{error}</p>
        <div className="flex gap-3">
          <BackButton fallback="/dashboard" />
          <GameButton onClick={loadQuestion}>Try again</GameButton>
          <GameButton variant="ghost" to="/dashboard">
            Dashboard
          </GameButton>
        </div>
      </div>
    )
  }
  if (!q) return <LoadingScreen message="Preparing your challenge…" />
  if (phase === 'paused') {
    return (
      <>
        <PauseMenu pausesLeft={q.pauses_left} onResume={resume} onQuit={quit} busy={pauseBusy} />
        {quitDialog}
      </>
    )
  }
  if (!q.question) return <LoadingScreen message="Preparing your challenge…" />

  const question = q.question
  const mode = MODES[q.mode]
  const correctId = result?.correct_answer?.option_id
  const isBanana = question.kind === 'banana'

  const optionStyle = (o) => {
    if (phase === 'feedback' || phase === 'submitting') {
      if (o.id === correctId) return 'bg-leaf-500 text-jungle-950 shadow-[0_6px_0_var(--color-jungle-600)]'
      if (o.id === selected) return 'bg-red-500 text-white shadow-[0_6px_0_#991b1b]'
      return 'bg-white/5 text-white/50'
    }
    return 'bg-white/12 hover:bg-white/20 text-white shadow-[0_6px_0_rgba(0,0,0,0.3)] hover:-translate-y-1'
  }

  return (
    <div className="relative min-h-screen pb-24">
      <div className="vines" />
      <BananaBurst />
      <AchievementToasts />
      <EventLog defaultOpen={user.profile.show_event_log} />
      {quitDialog}

      {/* ---- top HUD ---- */}
      <header className="glass-strong sticky top-0 z-30">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={quit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20"
            title="Back"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          {q.mode !== 'challenge' && (
            <button
              type="button"
              onClick={() => pause('button')}
              disabled={!canPause || phase !== 'question'}
              className="cursor-pointer rounded-xl p-2 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
              title={canPause ? `Pause (Esc) - ${q.pauses_left} left` : 'No pauses left'}
            >
              <Pause />
            </button>
          )}
          <span className="font-bold">
            {mode.emoji} {mode.name}
          </span>
          {q.mode !== 'time_attack' && (
            <span className="rounded-full bg-white/10 px-3 py-1 text-sm">
              {q.index + 1} / {q.total}
            </span>
          )}
          <div className="ml-auto flex items-center gap-3">
            {q.max_lives > 0 && (
              <span className="flex gap-0.5" aria-label={`${q.lives} lives`}>
                {Array.from({ length: q.max_lives }, (_, i) => (
                  <motion.span key={i} animate={i >= q.lives ? { scale: [1.4, 1] } : {}}>
                    <Heart className={`h-6 w-6 ${i < q.lives ? 'fill-red-500 text-red-500' : 'text-white/25'}`} />
                  </motion.span>
                ))}
              </span>
            )}
            {q.streak >= 2 && (
              <span className="flex items-center gap-1 rounded-full bg-orange-500/25 px-3 py-1 font-bold text-orange-300">
                <Flame className="h-4 w-4" /> {q.streak}
              </span>
            )}
            <span className="rounded-full bg-banana-400/20 px-3 py-1 font-bold text-banana-300">
              🍌 {q.bananas_earned}
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 font-bold">⭐ {q.score}</span>
          </div>
        </div>
        {q.mode === 'time_attack' && attackLeft != null && (
          <div className="h-2 bg-black/30">
            <div className="h-full bg-orange-400 transition-all" style={{ width: `${(attackLeft / 90) * 100}%` }} />
          </div>
        )}
      </header>

      <main className="relative z-10 mx-auto max-w-4xl px-4 pt-6">
        <div className="mb-4 flex items-end justify-between gap-4">
          <ReactiveMonkey profile={user.profile} />
          <div className="flex items-center gap-3">
            {q.mode === 'time_attack' && attackLeft != null && (
              <span className="text-4xl font-bold text-orange-300">{Math.ceil(attackLeft)}s</span>
            )}
            {q.time_limit > 0 && <TimerRing seconds={timeLeft} total={q.time_limit} />}
          </div>
        </div>

        <motion.section
          key={`${q.index}-${question.id}`}
          initial={{ opacity: 0, y: 40, rotateX: -15 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="glass rounded-3xl p-6 md:p-8"
        >
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            {isBanana ? (
              <span className="rounded-full bg-banana-400 px-3 py-1 font-bold text-jungle-950">
                🍌 Banana puzzle {question.source === 'banana_api' ? '· live from the Banana API' : '· offline puzzle'}
              </span>
            ) : (
              <>
                <span className="rounded-full bg-white/15 px-3 py-1 font-semibold">
                  {question.category.emoji} {question.category.name}
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1">{'🔥'.repeat(question.difficulty)}</span>
                {question.qtype === 'true_false' && (
                  <span className="rounded-full bg-sky-500/30 px-3 py-1">True or false</span>
                )}
              </>
            )}
          </div>

          {!isBanana && question.image_emoji && (
            <div className="mb-2 text-center text-7xl drop-shadow-lg">{question.image_emoji}</div>
          )}
          <h2 className="text-center text-2xl font-bold leading-snug md:text-3xl">{question.text}</h2>

          {isBanana && (
            <div className="mt-5 flex justify-center">
              {question.image_url && !imageFailed ? (
                <img
                  src={question.image_url}
                  alt="Banana API puzzle: a sum with one number hidden by bananas"
                  onError={() => setImageFailed(true)}
                  className="max-h-72 w-full max-w-xl rounded-2xl bg-white object-contain p-2"
                />
              ) : (
                <div className="rounded-2xl bg-white px-10 py-8 text-center text-5xl font-bold text-jungle-950">
                  {question.fallback_text || 'Image could not load - guess a number 0-9!'}
                </div>
              )}
            </div>
          )}

          {q.hint_text && (
            <p className="mt-4 rounded-2xl bg-banana-400/15 px-4 py-2 text-center text-banana-200">💡 {q.hint_text}</p>
          )}

          {/* ---- answers ---- */}
          {isBanana ? (
            <div className="mx-auto mt-6 max-w-sm">
              <div className="mb-3 flex h-16 items-center justify-center rounded-2xl bg-black/30 text-4xl font-bold tracking-widest">
                {phase === 'feedback' ? (
                  <span className={result.correct ? 'text-leaf-300' : 'text-red-300'}>
                    {numberInput || '–'} {result.correct ? '✓' : `✗ (${result.correct_answer.number})`}
                  </span>
                ) : (
                  numberInput || <span className="text-white/30">?</span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={phase !== 'question'}
                    onClick={() => setNumberInput((v) => (v + n).slice(-2))}
                    className="cursor-pointer rounded-xl bg-white/15 py-3 text-2xl font-bold shadow-[0_4px_0_rgba(0,0,0,0.3)] transition hover:bg-white/25 active:translate-y-1 active:shadow-none disabled:opacity-40"
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <GameButton
                  variant="ghost"
                  className="flex-1"
                  disabled={phase !== 'question'}
                  onClick={() => setNumberInput((v) => v.slice(0, -1))}
                >
                  <Delete className="h-5 w-5" />
                </GameButton>
                <GameButton
                  className="flex-[3]"
                  disabled={phase !== 'question' || numberInput === ''}
                  onClick={submitNumber}
                >
                  Submit answer
                </GameButton>
              </div>
            </div>
          ) : (
            <div className={`mt-6 grid gap-3 ${question.qtype === 'true_false' ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
              {question.options.map((o, i) => (
                <motion.button
                  key={o.id}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={phase !== 'question'}
                  onClick={() => chooseOption(o)}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl px-5 py-4 text-left text-lg font-semibold transition disabled:cursor-default ${optionStyle(o)}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/25 text-sm">
                    {question.qtype === 'true_false' ? o.text[0] : KEY_LABELS[i]}
                  </span>
                  {o.text}
                </motion.button>
              ))}
            </div>
          )}
        </motion.section>

        {/* ---- feedback ---- */}
        <AnimatePresence>
          {phase === 'feedback' && result && (
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              className={`mt-4 flex flex-wrap items-center gap-4 rounded-3xl p-5 ${
                result.correct ? 'bg-leaf-500/25 ring-2 ring-leaf-400' : 'bg-red-500/20 ring-2 ring-red-400'
              }`}
            >
              <div className="text-5xl">{result.correct ? '🎉' : result.timed_out ? '⏰' : '🙈'}</div>
              <div className="min-w-0 flex-1">
                <p className="text-2xl font-bold">
                  {result.correct ? `Correct! +${result.points}` : result.timed_out ? "Time's up!" : 'Not quite!'}
                </p>
                <p className="text-white/85">{result.explanation}</p>
                {result.correct && (
                  <p className="mt-1 font-semibold text-banana-300">
                    +{result.bananas} 🍌 {result.streak_bonus > 0 && `· Streak bonus +${result.streak_bonus} 🔥`}
                  </p>
                )}
              </div>
              {q.mode !== 'time_attack' || summary ? (
                <GameButton onClick={next} size="lg" autoFocus>
                  {summary ? 'See results' : 'Next'} <ArrowRight />
                </GameButton>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ---- lifelines ---- */}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <GameButton
            variant="ghost"
            size="sm"
            disabled={phase !== 'question' || !q.lifelines.hint || !!q.hint_text}
            onClick={() => activateLifeline('hint')}
          >
            <Lightbulb className="h-4 w-4" /> Hint ({q.lifelines.hint}) <kbd className="opacity-50">H</kbd>
          </GameButton>
          <GameButton
            variant="ghost"
            size="sm"
            disabled={
              phase !== 'question' ||
              !q.lifelines.fifty ||
              isBanana ||
              question.qtype !== 'multiple_choice' ||
              question.options.length < 4
            }
            onClick={() => activateLifeline('fifty')}
          >
            <Divide className="h-4 w-4" /> 50:50 ({q.lifelines.fifty}) <kbd className="opacity-50">X</kbd>
          </GameButton>
          <GameButton
            variant="ghost"
            size="sm"
            disabled={phase !== 'question' || !q.lifelines.skip}
            onClick={() => activateLifeline('skip')}
          >
            <SkipForward className="h-4 w-4" /> Skip ({q.lifelines.skip}) <kbd className="opacity-50">S</kbd>
          </GameButton>
        </div>
        {error && <p className="mt-3 text-center text-red-300">{error}</p>}
      </main>
    </div>
  )
}
