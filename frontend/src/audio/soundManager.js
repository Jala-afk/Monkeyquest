// Monkey Quest - sound effects and background music, generated live with the Web Audio API
// (no audio files are downloaded, so there are no licensing issues).
//
// EVENT-DRIVEN: the sound manager is just another listener on the game event bus.
// It never needs to know which screen emitted ANSWER_CORRECT - it simply reacts.
//
// Audio graph:   sources -> sfxGain ----\
//                sources -> musicGain ---+-> masterGain -> speakers
//
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
import { gameBus } from '../events/eventBus'
import { GAME_EVENTS } from '../events/gameEvents'

let ctx = null
let masterGain, sfxGain, musicGain, noiseBuffer

const settings = { sfxEnabled: true, sfxVolume: 0.7, musicEnabled: true, musicVolume: 0.4 }

function audio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()
    masterGain = ctx.createGain()
    masterGain.gain.value = 0.9
    masterGain.connect(ctx.destination)
    sfxGain = ctx.createGain()
    sfxGain.connect(masterGain)
    musicGain = ctx.createGain()
    musicGain.connect(masterGain)
    // one second of white noise, reused for shakers and whooshes
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    applyVolumes()
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function applyVolumes() {
  if (!ctx) return
  const now = ctx.currentTime
  sfxGain.gain.setTargetAtTime(settings.sfxEnabled ? settings.sfxVolume : 0, now, 0.05)
  musicGain.gain.setTargetAtTime(settings.musicEnabled ? settings.musicVolume * 0.5 : 0, now, 0.3)
}

// ---------------------------------------------------------------- building blocks

/** A single tone with a quick attack and exponential decay. */
function tone(freq, start, dur, { type = 'sine', vol = 0.2, dest = sfxGain, glideTo = null } = {}) {
  const ac = ctx
  const t = ac.currentTime + start
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + dur)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(dest)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

/** Filtered noise burst - used for shakers, whooshes and drums. */
function noise(start, dur, { vol = 0.15, filter = 'highpass', freq = 6000, sweepTo = null, dest = sfxGain } = {}) {
  const t = ctx.currentTime + start
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer
  const f = ctx.createBiquadFilter()
  f.type = filter
  f.frequency.setValueAtTime(freq, t)
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(vol, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(gain).connect(dest)
  src.start(t)
  src.stop(t + dur + 0.05)
}

/** Marimba-like note: sine + soft octave overtone with fast decay. */
function marimba(freq, start, vol, dest) {
  tone(freq, start, 0.45, { type: 'sine', vol, dest })
  tone(freq * 4, start, 0.12, { type: 'sine', vol: vol * 0.25, dest })
}

// ---------------------------------------------------------------- sound effects

function sfx(fn) {
  return (...args) => {
    if (!settings.sfxEnabled || !audio()) return
    try {
      fn(...args)
    } catch {
      /* ignore audio errors */
    }
  }
}

export const sounds = {
  click: sfx(() => tone(700, 0, 0.05, { type: 'triangle', vol: 0.12 })),
  select: sfx(() => tone(520, 0, 0.08, { type: 'triangle', vol: 0.15, glideTo: 780 })),
  whoosh: sfx(() => noise(0, 0.35, { vol: 0.12, filter: 'bandpass', freq: 400, sweepTo: 3000 })),
  correct: sfx(() => {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.07, 0.3, { type: 'triangle', vol: 0.18 }))
    noise(0.05, 0.25, { vol: 0.05, freq: 8000 })
  }),
  wrong: sfx(() => {
    tone(311, 0, 0.22, { type: 'square', vol: 0.08, glideTo: 220 })
    tone(233, 0.18, 0.35, { type: 'square', vol: 0.08, glideTo: 155 })
  }),
  coin: sfx(() => {
    tone(987.77, 0, 0.08, { type: 'square', vol: 0.07 })
    tone(1318.5, 0.07, 0.25, { type: 'square', vol: 0.07 })
  }),
  streak: sfx(() => [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.05, 0.18, { type: 'sawtooth', vol: 0.06 }))),
  tick: sfx(() => tone(1200, 0, 0.04, { type: 'square', vol: 0.05 })),
  heartbeat: sfx(() => {
    tone(70, 0, 0.15, { type: 'sine', vol: 0.5 })
    tone(60, 0.18, 0.15, { type: 'sine', vol: 0.35 })
  }),
  lifeline: sfx(() => {
    tone(880, 0, 0.12, { type: 'sine', vol: 0.12, glideTo: 1760 })
    noise(0, 0.2, { vol: 0.05, filter: 'bandpass', freq: 2000, sweepTo: 6000 })
  }),
  fanfare: sfx(() => {
    const chords = [
      [523.25, 659.25, 783.99],
      [587.33, 739.99, 880],
      [659.25, 830.61, 987.77],
      [1046.5, 1318.5, 1568],
    ]
    chords.forEach((chord, i) =>
      chord.forEach((f) => tone(f, i * 0.16, i === 3 ? 0.9 : 0.2, { type: 'triangle', vol: 0.09 })),
    )
    noise(0.48, 0.6, { vol: 0.06, freq: 7000 })
  }),
  sad: sfx(() =>
    [392, 349.23, 311.13, 261.63].forEach((f, i) => tone(f, i * 0.22, 0.4, { type: 'triangle', vol: 0.12 })),
  ),
  sparkle: sfx(() => [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, i * 0.06, 0.3, { type: 'sine', vol: 0.08 }))),
  pause: sfx(() => tone(440, 0, 0.15, { type: 'sine', vol: 0.12, glideTo: 220 })),
  resume: sfx(() => tone(220, 0, 0.15, { type: 'sine', vol: 0.12, glideTo: 440 })),
}

// ---------------------------------------------------------------- background music

// Two looping tracks in a major pentatonic scale (always sounds happy, never clashes).
const TRACKS = {
  menu: {
    bpm: 92,
    root: 261.63, // C4
    melody: [
      0,
      null,
      2,
      null,
      4,
      null,
      2,
      0,
      5,
      null,
      4,
      null,
      2,
      null,
      null,
      null,
      0,
      null,
      2,
      null,
      4,
      null,
      7,
      null,
      5,
      null,
      4,
      2,
      0,
      null,
      null,
      null,
    ],
    bass: [0, 0, 5, 5, 3, 3, 4, 4],
    shaker: 0.025,
  },
  game: {
    bpm: 128,
    root: 293.66, // D4
    melody: [
      0,
      2,
      4,
      null,
      4,
      2,
      5,
      null,
      7,
      5,
      4,
      2,
      4,
      null,
      2,
      null,
      0,
      2,
      4,
      5,
      7,
      null,
      5,
      4,
      2,
      4,
      2,
      0,
      2,
      null,
      null,
      null,
    ],
    bass: [0, 0, 3, 3, 4, 4, 0, 4],
    shaker: 0.04,
  },
}
const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2] // scale degrees 0..7

let currentTrack = 'menu'
let step = 0
let nextNoteTime = 0
let schedulerId = null

function scheduleStep(track, time) {
  const t = time - ctx.currentTime
  const deg = track.melody[step % track.melody.length]
  if (deg !== null && deg !== undefined) marimba(track.root * PENTATONIC[deg], t, 0.16, musicGain)
  if (step % 4 === 0) {
    const bassDeg = track.bass[Math.floor(step / 4) % track.bass.length]
    tone((track.root / 2) * PENTATONIC[bassDeg], t, 0.4, { type: 'triangle', vol: 0.18, dest: musicGain })
  }
  if (step % 2 === 1) noise(t, 0.05, { vol: track.shaker, freq: 7000, dest: musicGain })
  if (step % 8 === 4) noise(t, 0.12, { vol: track.shaker * 1.5, filter: 'bandpass', freq: 1200, dest: musicGain })
}

function scheduler() {
  const track = TRACKS[currentTrack]
  const sixteenth = 60 / track.bpm / 4
  while (nextNoteTime < ctx.currentTime + 0.12) {
    scheduleStep(track, nextNoteTime)
    nextNoteTime += sixteenth
    step++
  }
}

export function startMusic() {
  if (!settings.musicEnabled || schedulerId !== null || !audio()) return
  nextNoteTime = ctx.currentTime + 0.1
  step = 0
  schedulerId = setInterval(scheduler, 30)
}

export function stopMusic() {
  if (schedulerId !== null) clearInterval(schedulerId)
  schedulerId = null
}

/** Switch between the calm menu tune and the faster in-game tune. */
export function setTrack(name) {
  if (!TRACKS[name] || name === currentTrack) return
  currentTrack = name
  step = 0
}

// ---------------------------------------------------------------- settings

/** Called whenever the player's profile settings change. Volumes are 0-100. */
export function configureAudio({ sfxEnabled, sfxVolume, musicEnabled, musicVolume }) {
  if (sfxEnabled !== undefined) settings.sfxEnabled = sfxEnabled
  if (sfxVolume !== undefined) settings.sfxVolume = sfxVolume / 100
  if (musicEnabled !== undefined) settings.musicEnabled = musicEnabled
  if (musicVolume !== undefined) settings.musicVolume = musicVolume / 100
  applyVolumes()
  if (settings.musicEnabled && ctx) startMusic()
  if (!settings.musicEnabled) stopMusic()
}

// kept for older code paths
export const setSoundEnabled = (value) => configureAudio({ sfxEnabled: value })

// ---------------------------------------------------------------- event listeners

let initialised = false

/** Registers the sound listeners once when the app starts. */
export function initSoundManager() {
  if (initialised) return
  initialised = true

  // Browsers only allow audio after the player interacts with the page.
  const unlock = () => {
    audio()
    startMusic()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)

  gameBus.on(GAME_EVENTS.QUESTION_STARTED, sounds.whoosh)
  gameBus.on(GAME_EVENTS.ANSWER_SELECTED, sounds.select)
  gameBus.on(GAME_EVENTS.ANSWER_CORRECT, sounds.correct)
  gameBus.on(GAME_EVENTS.ANSWER_WRONG, sounds.wrong)
  gameBus.on(GAME_EVENTS.TIME_UP, sounds.wrong)
  gameBus.on(GAME_EVENTS.STREAK_BONUS, sounds.streak)
  gameBus.on(GAME_EVENTS.REWARD_COLLECTED, sounds.coin)
  gameBus.on(GAME_EVENTS.ITEM_PURCHASED, sounds.coin)
  gameBus.on(GAME_EVENTS.LIFELINE_USED, sounds.lifeline)
  gameBus.on(GAME_EVENTS.LEVEL_COMPLETED, sounds.fanfare)
  gameBus.on(GAME_EVENTS.LEVEL_FAILED, sounds.sad)
  gameBus.on(GAME_EVENTS.GAME_OVER, sounds.sad)
  gameBus.on(GAME_EVENTS.ACHIEVEMENT_UNLOCKED, sounds.sparkle)
  gameBus.on(GAME_EVENTS.GAME_PAUSED, sounds.pause)
  gameBus.on(GAME_EVENTS.GAME_RESUMED, sounds.resume)
  gameBus.on(GAME_EVENTS.TIMER_TICK, ({ secondsLeft }) => {
    if (secondsLeft <= 3 && secondsLeft > 0) sounds.heartbeat()
    else if (secondsLeft <= 5 && secondsLeft > 0) sounds.tick()
  })
}
