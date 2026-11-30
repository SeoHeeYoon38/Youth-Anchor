import { useEffect, useRef } from 'react'
import { useOriginalColors } from '../originalColors.js'

// Reuse the visible icon's outline as an alpha mask. Samsung can tint the
// standalone SVG too, so apply the design color after drawing its pixels.
export default function HeaderIcon({ icon: Icon, size }) {
  const restore = useOriginalColors()
  const canvasRef = useRef(null)
  useEffect(() => {
    if (!restore) return
    const canvas = canvasRef.current
    const svg = canvas.previousElementSibling
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let active = true
    const image = new Image()
    image.onload = () => {
      if (!active) return
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = getComputedStyle(svg).color
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      canvas.hidden = false
      svg.style.visibility = 'hidden'
    }
    const source = svg.cloneNode(true)
    const pixels = Math.ceil(size * Math.min(window.devicePixelRatio || 1, 3))
    canvas.width = canvas.height = pixels
    source.setAttribute('width', pixels)
    source.setAttribute('height', pixels)
    image.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(source))
    return () => { active = false; canvas.hidden = true; svg.style.visibility = '' }
  }, [restore, Icon, size])

  const icon = <Icon size={size} aria-hidden="true" />
  return restore ? <span className="header-glyph" aria-hidden="true">{icon}<canvas ref={canvasRef} hidden /></span> : icon
}
