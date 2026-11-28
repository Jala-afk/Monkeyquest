// Monkey Quest - colour themes. The actual colours live in index.css ([data-theme="..."]);
// this file lists them for the picker and gives the 3D scene matching colours.
export const THEMES = [
  {
    id: 'jungle',
    name: 'Jungle',
    emoji: '🌴',
    swatch: ['#105228', '#22c55e', '#facc15'],
    ground: '#166534',
    trees: ['#15803d', '#16a34a', '#22c55e'],
  },
  {
    id: 'ocean',
    name: 'Ocean',
    emoji: '🌊',
    swatch: ['#0b3d6b', '#22d3ee', '#facc15'],
    ground: '#0e4f8a',
    trees: ['#0891b2', '#06b6d4', '#22d3ee'],
  },
  {
    id: 'volcano',
    name: 'Volcano',
    emoji: '🌋',
    swatch: ['#5c1010', '#fb923c', '#fde047'],
    ground: '#3f0d0d',
    trees: ['#7c2d12', '#c2410c', '#ea580c'],
  },
  {
    id: 'night',
    name: 'Night',
    emoji: '🌙',
    swatch: ['#221a57', '#a78bfa', '#fde047'],
    ground: '#1e1b4b',
    trees: ['#4c1d95', '#5b21b6', '#6d28d9'],
  },
  {
    id: 'candy',
    name: 'Candy',
    emoji: '🍭',
    swatch: ['#6b1559', '#f472b6', '#fde047'],
    ground: '#831843',
    trees: ['#db2777', '#ec4899', '#f472b6'],
  },
]

const KEY = 'mq_theme'

export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0]

/** Applies a theme to the whole page by setting <html data-theme="...">. */
export function applyTheme(id) {
  const theme = themeById(id)
  document.documentElement.dataset.theme = theme.id
  try {
    localStorage.setItem(KEY, theme.id) // remembered for the landing page before login
  } catch {
    /* storage may be unavailable */
  }
  return theme
}

export function savedTheme() {
  try {
    return localStorage.getItem(KEY) || 'jungle'
  } catch {
    return 'jungle'
  }
}
