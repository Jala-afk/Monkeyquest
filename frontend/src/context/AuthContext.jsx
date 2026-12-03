// Monkey Quest - who is logged in? (VIRTUAL IDENTITY on the client)
// Stores the JWT, loads the player on start-up and exposes login/register/guest/logout.
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { clearToken, getToken, setToken } from '../services/api'
import { gameBus } from '../events/eventBus'
import { GAME_EVENTS } from '../events/gameEvents'
import { configureAudio } from '../audio/soundManager'
import { applyTheme } from '../services/themes'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getToken()))

  // On page load: if we have a saved token, ask the server who it belongs to.
  useEffect(() => {
    if (!getToken()) return
    api
      .get('/api/auth/me')
      .then((res) => setUser(res.data))
      .catch(() => clearToken())
      .finally(() => setLoading(false))
  }, [])

  // The API client fires this when the server rejects our token.
  useEffect(() => {
    const onUnauthorized = () => setUser(null)
    window.addEventListener('mq:unauthorized', onUnauthorized)
    return () => window.removeEventListener('mq:unauthorized', onUnauthorized)
  }, [])

  // Apply the player's audio settings and colour theme whenever they change
  const p = user?.profile
  useEffect(() => {
    if (!p) return
    configureAudio({
      sfxEnabled: p.sound_enabled,
      sfxVolume: p.sfx_volume,
      musicEnabled: p.music_enabled,
      musicVolume: p.music_volume,
    })
  }, [p?.sound_enabled, p?.sfx_volume, p?.music_enabled, p?.music_volume]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (p?.theme) applyTheme(p.theme)
  }, [p?.theme])

  const handleAuth = useCallback((data) => {
    setToken(data.access_token)
    setUser(data.user)
    gameBus.emit(GAME_EVENTS.USER_LOGGED_IN, { username: data.user.username, guest: data.user.is_guest })
    return data.user
  }, [])

  const login = useCallback(
    async (loginName, password) => {
      const { data } = await api.post('/api/auth/login', { login: loginName, password })
      if (!data.mfa_required) {
        handleAuth(data)
      }
      return data
    },
    [handleAuth],
  )

  const verifyLoginOtp = useCallback(
    async (mfaToken, otp) => handleAuth((await api.post('/api/auth/login/verify-otp', { mfa_token: mfaToken, otp })).data),
    [handleAuth],
  )

  const resendLoginOtp = useCallback(
    async (mfaToken) => (await api.post('/api/auth/login/resend-otp', { mfa_token: mfaToken })).data,
    [],
  )

  const loginWithGoogle = useCallback(
    async (credential) => handleAuth((await api.post('/api/auth/google', { credential })).data),
    [handleAuth],
  )

  // details = { username, email, password, security_question, security_answer }
  const register = useCallback(
    async (details) => handleAuth((await api.post('/api/auth/register', details)).data),
    [handleAuth],
  )

  const upgradeGuest = useCallback(
    async (details) => handleAuth((await api.post('/api/auth/upgrade', details)).data),
    [handleAuth],
  )

  // Forgot password: answer the security question -> new password -> logged in
  const resetPassword = useCallback(
    async (details) => handleAuth((await api.post('/api/auth/reset-password', details)).data),
    [handleAuth],
  )

  // Forgot password via email OTP or reset link
  const resetPasswordByEmail = useCallback(
    async (details) => handleAuth((await api.post('/api/auth/reset-password/email', details)).data),
    [handleAuth],
  )

  const toggleMfa = useCallback(async (enabled) => {
    const { data } = await api.patch('/api/auth/mfa', { enabled })
    setUser(data)
    return data
  }, [])

  // Changing the password logs out other devices; this device receives a fresh token
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const { data } = await api.post('/api/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    })
    setToken(data.access_token)
    setUser(data.user)
  }, [])

  const playAsGuest = useCallback(async () => handleAuth((await api.post('/api/auth/guest')).data), [handleAuth])

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout') // server revokes every token for this user
    } catch {
      /* already logged out on the server */
    }
    clearToken()
    window.google?.accounts?.id?.disableAutoSelect?.()
    // Navigate to the homepage before clearing user so ProtectedRoute does not redirect to /login.
    navigate('/', { replace: true })
    setUser(null)
    gameBus.emit(GAME_EVENTS.USER_LOGGED_OUT)
  }, [navigate])

  const refreshUser = useCallback(async () => {
    const res = await api.get('/api/auth/me')
    setUser(res.data)
    return res.data
  }, [])

  const setProfile = useCallback((profile) => setUser((u) => (u ? { ...u, profile } : u)), [])

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      verifyLoginOtp,
      resendLoginOtp,
      loginWithGoogle,
      register,
      upgradeGuest,
      playAsGuest,
      logout,
      refreshUser,
      setProfile,
      setUser,
      resetPassword,
      resetPasswordByEmail,
      changePassword,
      toggleMfa,
    }),
    [
      user,
      loading,
      login,
      verifyLoginOtp,
      resendLoginOtp,
      loginWithGoogle,
      register,
      upgradeGuest,
      playAsGuest,
      logout,
      refreshUser,
      setProfile,
      resetPassword,
      resetPasswordByEmail,
      changePassword,
      toggleMfa,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
