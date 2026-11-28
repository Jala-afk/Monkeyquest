import BackButton from '../components/BackButton'
import GameButton from '../components/GameButton'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="text-8xl">🙈</div>
      <h1 className="text-4xl font-bold text-banana-300">404 - Lost in the jungle</h1>
      <p className="text-white/70">This path doesn't lead anywhere.</p>
      <div className="flex gap-3">
        <BackButton fallback="/" />
        <GameButton to="/">Home</GameButton>
      </div>
    </div>
  )
}
