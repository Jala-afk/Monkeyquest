// Google Identity Services sign-in button (loads GIS script when a client ID is configured)
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import api, { errorMessage } from '../services/api'

let gsiScriptPromise = null

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (gsiScriptPromise) return gsiScriptPromise
  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]')
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Google Sign-In'))
    document.head.appendChild(script)
  })
  return gsiScriptPromise
}

export default function GoogleAuthButton({ onSuccess, onError, label = 'Continue with Google', className = '' }) {
  const { loginWithGoogle } = useAuth()
  const btnRef = useRef(null)
  const onSuccessRef = useRef(onSuccess)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onSuccessRef.current = onSuccess
    onErrorRef.current = onError
  }, [onSuccess, onError])

  const [clientId, setClientId] = useState(() => import.meta.env.VITE_GOOGLE_CLIENT_ID || '')
  const [gsiReady, setGsiReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (clientId) return undefined
    let cancelled = false
    api
      .get('/api/auth/config')
      .then((res) => {
        if (!cancelled && res.data?.google_client_id) setClientId(res.data.google_client_id)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [clientId])

  useEffect(() => {
    if (!clientId || !btnRef.current) return undefined
    let cancelled = false
    loadGoogleScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !btnRef.current) return
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response?.credential) return
            setBusy(true)
            setNotice('')
            try {
              const user = await loginWithGoogle(response.credential)
              onSuccessRef.current?.(user)
            } catch (err) {
              const msg = errorMessage(err)
              if (onErrorRef.current) onErrorRef.current(msg)
              else setNotice(msg)
            } finally {
              setBusy(false)
            }
          },
        })
        btnRef.current.innerHTML = ''
        window.google.accounts.id.renderButton(btnRef.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: 320,
        })
        setGsiReady(true)
      })
      .catch(() => {
        if (!cancelled) setGsiReady(false)
      })
    return () => {
      cancelled = true
    }
  }, [clientId, loginWithGoogle])

  const handleFallbackClick = () => {
    const msg = !clientId
      ? 'Google login needs a Google OAuth Client ID: set GOOGLE_CLIENT_ID in backend/.env and VITE_GOOGLE_CLIENT_ID in frontend/.env.'
      : 'Google Sign-In is still loading or blocked by your browser. Check your connection and try again.'
    if (onErrorRef.current) onErrorRef.current(msg)
    else setNotice(msg)
  }

  return (
    <div className={className}>
      {clientId && <div ref={btnRef} className={`flex justify-center ${gsiReady && !busy ? '' : 'hidden'}`} />}
      {clientId && gsiReady && busy && (
        <p className="rounded-2xl bg-white/10 px-4 py-3 text-center text-sm font-semibold text-white/85">
          Signing in with Google…
        </p>
      )}
      {(!clientId || !gsiReady) && (
        <button
          type="button"
          onClick={handleFallbackClick}
          disabled={busy}
          className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-white/20 bg-white px-5 py-3 font-bold text-slate-900 shadow-[0_5px_0_rgba(0,0,0,0.28)] transition hover:bg-slate-100 active:translate-y-1 active:shadow-none disabled:opacity-60"
        >
          <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.46 1.16-4.23 1.16-3.25 0-6.01-2.19-7-5.14H.98v3.14C3.01 21.17 7.18 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5 14.01c-.25-.72-.39-1.49-.39-2.29s.14-1.57.39-2.29V6.29H.98C.36 7.53 0 8.93 0 10.42v3.16c0 1.49.36 2.89.98 4.13L5 14.01Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.09 15.3 0 12 0 7.18 0 3.01 2.83.98 6.87l4.02 3.14c.99-2.95 3.75-5.26 7-5.26Z"
            />
          </svg>
          <span>{busy ? 'Signing in…' : label}</span>
        </button>
      )}
      {notice && <p className="mt-2 rounded-xl bg-amber-500/20 px-3 py-2 text-center text-xs text-amber-200">{notice}</p>}
    </div>
  )
}
