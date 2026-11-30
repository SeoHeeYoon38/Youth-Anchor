const columns = ['short-term', 'mobile', 'temporary', 'long-term']

// Map overlays live in the SDK's DOM. Only paint the pins supplied by HAVEN.
export function paintMapPin(host, icon) {
  let active = true
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  async function draw() {
    const { originalBitmap } = await import('./originalBitmap.js')
    const center = icon === 'counseling'
    const bitmap = await originalBitmap(center ? '/icons/help/counseling-center-sprout.png' : '/haven-2-5d-icons.png')
    if (!active) return
    const column = columns.indexOf(icon)
    if (!center && column < 0) return
    const w = center ? bitmap.width : bitmap.width / 4
    const h = center ? bitmap.height : bitmap.height / 2
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    canvas.width = Math.round((center ? 36 : 72) * dpr)
    canvas.height = Math.round((center ? 48 : 72) * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(bitmap, center ? 0 : column * w, center ? 0 : h, w, h, 0, 0, canvas.width, canvas.height)
    host.append(canvas)
    host.classList.add('original-map-pin')
  }
  draw().catch(() => {}) // Leave the original pin visible on decode failure.
  return () => { active = false; canvas.remove(); host.classList.remove('original-map-pin') }
}
