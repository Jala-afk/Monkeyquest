// Route guard: pages inside need a logged-in player (VIRTUAL IDENTITY)
// Note: this only improves the user experience. Real protection is on the server,
// which rejects any request without a valid JWT.
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoadingScreen from './LoadingScreen'

export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <LoadingScreen message="Checking your identity…" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}
