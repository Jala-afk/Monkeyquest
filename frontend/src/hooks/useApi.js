// Small hook: GET a URL from the backend and track loading / error / data
import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../services/api'

export function useApi(url) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(url)
      setData(res.data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [url])

  useEffect(() => {
    let active = true
    api
      .get(url)
      .then((res) => {
        if (active) {
          setData(res.data)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(errorMessage(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [url])

  return { data, error, loading, reload: load, setData }
}
