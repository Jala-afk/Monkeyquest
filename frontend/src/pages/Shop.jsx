// Banana shop: spend bananas on monkey accessories
import { useState } from 'react'
import { motion } from 'framer-motion'
import GameButton from '../components/GameButton'
import MonkeyAvatar from '../components/MonkeyAvatar'
import { ErrorBox, PageTitle, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { gameBus } from '../events/eventBus'
import { GAME_EVENTS } from '../events/gameEvents'
import { useApi } from '../hooks/useApi'
import api, { errorMessage } from '../services/api'

export default function Shop() {
  const { user, refreshUser } = useAuth()
  const { data, error, loading, reload } = useApi('/api/shop')
  const [busy, setBusy] = useState('')
  const [actionError, setActionError] = useState('')

  const act = async (code, fn) => {
    setBusy(code ?? 'none')
    setActionError('')
    try {
      await fn()
      await Promise.all([reload(), refreshUser()])
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusy('')
    }
  }

  const buy = (item) =>
    act(item.code, async () => {
      await api.post(`/api/shop/${item.code}/buy`)
      gameBus.emit(GAME_EVENTS.ITEM_PURCHASED, { item: item.code, cost: item.cost })
    })
  const equip = (code) => act(code, () => api.post('/api/shop/equip', { code }))

  if (loading && !data) return <Spinner />

  return (
    <div>
      <PageTitle emoji="🛍️" title="Monkey Shop" subtitle="Spend your bananas on accessories for your monkey.">
        <div className="glass flex items-center gap-3 rounded-2xl px-4 py-2">
          <MonkeyAvatar profile={user.profile} />
          <span className="text-2xl font-bold text-banana-300">🍌 {user.profile.bananas}</span>
        </div>
      </PageTitle>
      <ErrorBox message={error || actionError} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.items.map((item, i) => {
          const equipped = data.equipped === item.code
          const affordable = data.bananas >= item.cost
          return (
            <motion.div
              key={item.code}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              className={`glass flex flex-col items-center rounded-3xl p-6 text-center ${equipped ? 'ring-2 ring-leaf-400' : ''}`}
            >
              <motion.span whileHover={{ rotate: [0, -10, 10, 0], scale: 1.15 }} className="text-7xl">
                {item.emoji}
              </motion.span>
              <h3 className="mt-2 text-xl font-bold">{item.name}</h3>
              <p className="mb-4 font-semibold text-banana-300">{item.owned ? 'Owned' : `${item.cost} 🍌`}</p>
              {!item.owned ? (
                <GameButton disabled={!affordable || !!busy} onClick={() => buy(item)}>
                  {busy === item.code ? '…' : affordable ? 'Buy' : 'Need more 🍌'}
                </GameButton>
              ) : equipped ? (
                <GameButton variant="ghost" disabled={!!busy} onClick={() => equip(null)}>
                  Take off
                </GameButton>
              ) : (
                <GameButton variant="leaf" disabled={!!busy} onClick={() => equip(item.code)}>
                  Wear it
                </GameButton>
              )}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
