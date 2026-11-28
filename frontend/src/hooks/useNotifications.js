// Polls the server for notifications (friend requests, challenges, achievements)
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import api from '../services/api'

const EMPTY = { friend_requests: 0, challenges: 0, unread_alerts: 0, total: 0, items: [] }

export function useNotifications(intervalMs = 30000) {
  const [data, setData] = useState(EMPTY)
  const location = useLocation()

  const load = useCallback(() => {
    api
      .get('/api/notifications')
      .then((res) => setData({ ...EMPTY, ...res.data }))
      .catch(() => {})
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, intervalMs)
    window.addEventListener('mq:notifications', load)
    return () => {
      clearInterval(id)
      window.removeEventListener('mq:notifications', load)
    }
  }, [location.pathname, intervalMs, load])

  return { ...data, refresh: load }
}
