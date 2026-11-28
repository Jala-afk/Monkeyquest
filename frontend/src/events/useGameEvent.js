// React hook: subscribe a component to a game event for as long as it is on screen.
import { useEffect, useRef } from 'react'
import { gameBus } from './eventBus'

export function useGameEvent(type, handler) {
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    const unsubscribe = gameBus.on(type, (payload, event) => handlerRef.current(payload, event))
    return unsubscribe // clean up when the component unmounts
  }, [type])
}
