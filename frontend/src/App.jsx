// Monkey Quest - all screens and which ones need a login
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
import { useCallback, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import SplashScreen from './components/SplashScreen'
import AppShell from './components/AppShell'
import ProtectedRoute from './components/ProtectedRoute'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import PrivacyPolicy from './pages/PrivacyPolicy'
import Dashboard from './pages/Dashboard'
import Worlds from './pages/Worlds'
import Levels from './pages/Levels'
import Quiz from './pages/Quiz'
import Results from './pages/Results'
import Profile from './pages/Profile'
import Leaderboard from './pages/Leaderboard'
import Achievements from './pages/Achievements'
import Shop from './pages/Shop'
import Friends from './pages/Friends'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'
import Toaster from './components/Toaster'

function shouldShowSplash() {
  try {
    if (sessionStorage.getItem('mq_splash')) return false
    sessionStorage.setItem('mq_splash', '1')
  } catch {
    /* storage unavailable - just show it */
  }
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function App() {
  const [splash, setSplash] = useState(shouldShowSplash)
  const hideSplash = useCallback(() => setSplash(false), [])
  return (
    <>
      <AnimatePresence>{splash && <SplashScreen onDone={hideSplash} />}</AnimatePresence>
      <Toaster />
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />

        {/* Protected pages: need a valid JWT */}
        <Route element={<ProtectedRoute />}>
          <Route path="/play/:sessionId" element={<Quiz />} />
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/worlds" element={<Worlds />} />
            <Route path="/worlds/:slug" element={<Levels />} />
            <Route path="/results/:sessionId" element={<Results />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/friends" element={<Friends />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}
