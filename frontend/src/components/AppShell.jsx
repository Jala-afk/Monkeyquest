// Main layout: top bar with the player's bananas/level + page content
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { House } from 'lucide-react'
import { Award, Map, Settings, ShoppingBag, Trophy, Users } from 'lucide-react'
import { useNotifications } from '../hooks/useNotifications'
import { useAuth } from '../context/AuthContext'
import MonkeyAvatar from './MonkeyAvatar'
import AchievementToasts from './AchievementToasts'
import AudioToggle from './AudioToggle'
import BackButton from './BackButton'
import NotificationPanel from './NotificationPanel'

const NAV = [
  { to: '/worlds', label: 'World Map', icon: Map },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/friends', label: 'Friends', icon: Users, badge: true },
  { to: '/achievements', label: 'Achievements', icon: Award },
  { to: '/shop', label: 'Shop', icon: ShoppingBag },
]

export default function AppShell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const outlet = useOutlet()
  const notifications = useNotifications()
  const p = user.profile

  return (
    <div className="relative min-h-screen">
      <div className="vines" />
      <header className="glass-strong sticky top-0 z-30 border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
          <NavLink to="/dashboard" className="flex items-center gap-2 text-xl font-bold text-banana-300">
            <span className="text-3xl">🐒</span>
            <span className="hidden whitespace-nowrap sm:inline">Monkey Quest</span>
          </NavLink>

          <nav className="ml-2 hidden items-center gap-1 md:flex">
            {NAV.map(({ to, label, icon: Icon, badge }) => (
              <NavLink
                key={to}
                to={to}
                title={label}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl px-3 py-2 font-semibold transition ${
                    isActive ? 'bg-white/15 text-banana-300' : 'text-white/80 hover:bg-white/10'
                  }`
                }
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {badge && notifications.total > 0 && (
                    <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {notifications.total}
                    </span>
                  )}
                </span>
                <span className="hidden whitespace-nowrap xl:inline">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span
              className="flex items-center gap-1 whitespace-nowrap rounded-full bg-banana-400/20 px-3 py-1 font-bold text-banana-300"
              title="Bananas"
            >
              🍌 {p.bananas}
            </span>
            <span
              className="hidden items-center gap-1 whitespace-nowrap rounded-full bg-leaf-500/20 px-3 py-1 font-bold text-leaf-300 sm:flex"
              title="Player level"
            >
              ⭐ Lv {p.level}
            </span>
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="cursor-pointer rounded-full"
              title="Your profile"
            >
              <MonkeyAvatar profile={p} size="sm" />
            </button>
            <NotificationPanel notifications={notifications} />
            <AudioToggle />
            <NavLink to="/settings" title="Settings" className="rounded-xl p-2 text-white/80 hover:bg-white/10">
              <Settings className="h-5 w-5" />
            </NavLink>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-28 pt-6 md:pb-10">
        <div className="mb-4">
          <BackButton
            fallback={
              location.pathname === '/dashboard'
                ? '/'
                : location.pathname.startsWith('/worlds/')
                  ? '/worlds'
                  : '/dashboard'
            }
          />
        </div>
        {/* smooth page transitions */}
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.18 }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* bottom tab bar on phones */}
      <nav className="glass-strong fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-white/10 py-2 md:hidden">
        {[{ to: '/dashboard', label: 'Home', icon: House }, ...NAV].map(({ to, label, icon: Icon, badge }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-semibold ${
                isActive ? 'text-banana-300' : 'text-white/70'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            {label.split(' ')[0]}
            {badge && notifications.total > 0 && (
              <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-red-500" />
            )}
          </NavLink>
        ))}
      </nav>
      <AchievementToasts />
    </div>
  )
}
