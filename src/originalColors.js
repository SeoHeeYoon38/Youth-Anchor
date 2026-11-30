import { useSyncExternalStore } from 'react'

const listeners = new Set()
let forced = false
let stop
function observeSamsung() {
  let disposed = false
  let pending = false
  const preference = matchMedia('(prefers-color-scheme: dark)')
  const contrast = matchMedia('(forced-colors: active)')
  const update = value => {
    if (disposed || value === forced) return
    forced = value
    for (const notify of listeners) notify()
  }
  // Samsung may report a light color preference even while repainting pages.
  // Sample its SVG paint path, independent of the device's theme.
  const check = async () => {
    if (pending || document.hidden) return
    if (contrast.matches) { update(false); return }
    pending = true
    const image = new Image()
    try {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="white"/><!--' + performance.now() + '--></svg>'
      image.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(image, 0, 0, 1, 1)
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
      update(!contrast.matches && a === 255 && Math.max(r,g,b) < 250)
    } catch { /* Keep the last confirmed state when sampling is unavailable. */ }
    finally { pending = false }
  }
  check()
  // The browser menu can change the paint mode without emitting a media event.
  const timer = window.setInterval(check, 3500)
  preference.addEventListener('change', check)
  contrast.addEventListener('change', check)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('pageshow', check)
  window.addEventListener('focus', check)
  return () => {
    disposed = true
    clearInterval(timer)
    preference.removeEventListener('change', check)
    contrast.removeEventListener('change', check)
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('pageshow', check)
    window.removeEventListener('focus', check)
  }
}
function subscribe(listener) {
  if (!/SamsungBrowser\//i.test(navigator.userAgent) || window.Capacitor?.isNativePlatform?.()) return () => {}
  listeners.add(listener)
  if (!stop) stop = observeSamsung()
  return () => {
    listeners.delete(listener)
    if (!listeners.size) { stop(); stop = undefined; forced = false }
  }
}
export function useOriginalColors() {
  return useSyncExternalStore(subscribe, () => forced, () => false)
}
