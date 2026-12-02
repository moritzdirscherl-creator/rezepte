import { useCallback, useEffect, useRef, useState } from 'react'

/** Hält den Bildschirm an, solange `active` ist (Kochmodus). */
export function useWakeLock() {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const [active, setActive] = useState(false)
  const sentinel = useRef<WakeLockSentinel | null>(null)

  const acquire = useCallback(async () => {
    try {
      sentinel.current = await navigator.wakeLock.request('screen')
      sentinel.current.addEventListener('release', () => {
        sentinel.current = null
      })
    } catch {
      // z. B. Akku-Sparmodus – dann bleibt der Bildschirm eben nicht an.
    }
  }, [])

  useEffect(() => {
    if (!active || !supported) return
    void acquire()
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !sentinel.current) void acquire()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel.current?.release()
      sentinel.current = null
    }
  }, [active, supported, acquire])

  return { supported, active, setActive }
}
