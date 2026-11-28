// Monkey Quest - HTTP client for the FastAPI backend (INTEROPERABILITY: REST + JSON over HTTP)
// Every request automatically carries the JWT so the server knows who the player is.
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
import axios from 'axios'

const TOKEN_KEY = 'mq_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// Request interceptor: attach "Authorization: Bearer <token>"
api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Response interceptor: if the token is expired/revoked, log the player out everywhere
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ''
    if (error.response?.status === 401 && !url.includes('/api/auth/login') && !url.includes('/api/auth/logout')) {
      clearToken()
      window.dispatchEvent(new Event('mq:unauthorized'))
    }
    return Promise.reject(error)
  },
)

/** Turns any API error into a friendly message for the UI. */
export function errorMessage(error) {
  if (!error.response) return 'Cannot reach the game server. Is the backend running?'
  const detail = error.response.data?.detail
  if (Array.isArray(detail)) {
    // FastAPI/Pydantic validation errors (HTTP 422)
    return detail.map((d) => d.msg.replace(/^Value error, /, '')).join('. ')
  }
  return detail || `Something went wrong (HTTP ${error.response.status})`
}

export default api
