// Monkey Quest - game API helpers and shared constants
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
import api from './api'
import { gameBus } from '../events/eventBus'
import { GAME_EVENTS } from '../events/gameEvents'

export const MODES = {
  adventure: { name: 'Adventure', emoji: '🗺️', color: '#22c55e', blurb: 'Explore 5 worlds and unlock new levels.' },
  time_attack: { name: 'Time Attack', emoji: '⏱️', color: '#f97316', blurb: '90 seconds. Answer as many as you can!' },
  survival: {
    name: 'Survival',
    emoji: '🛡️',
    color: '#ef4444',
    blurb: '3 lives. Questions get harder. How long can you last?',
  },
  daily: {
    name: 'Daily Challenge',
    emoji: '📅',
    color: '#0ea5e9',
    blurb: "Today's 8 questions + a Banana puzzle. Bonus bananas!",
  },
  banana: { name: 'Banana Puzzle', emoji: '🍌', color: '#eab308', blurb: '8 picture puzzles from the UoB Banana API.' },
  // started from the Friends page, so it is not shown with the other mode cards
  challenge: {
    name: 'Friend Challenge',
    emoji: '⚔️',
    color: '#a855f7',
    blurb: 'Same questions as your friend.',
    hidden: true,
  },
}

export const PLAYABLE_MODES = Object.entries(MODES).filter(([, m]) => !m.hidden)

export const ACCESSORIES = {
  flower: '🌺',
  cap: '🧢',
  shades: '🕶️',
  headphones: '🎧',
  tophat: '🎩',
  crown: '👑',
}

/** Starts a game on the server and returns the new session id. */
export async function startGame(mode, levelId = null) {
  const { data } = await api.post('/api/game/start', { mode, level_id: levelId })
  gameBus.emit(GAME_EVENTS.GAME_STARTED, { mode, levelId, sessionId: data.session_id, total: data.total })
  return data.session_id
}
