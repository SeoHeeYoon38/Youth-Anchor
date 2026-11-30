import { useLayoutEffect, useRef } from 'react'
import { useOriginalColors } from '../originalColors.js'

const namespace = 'http://www.w3.org/2000/svg'

// Set the ink after the browser paints the glyph alpha. Text stays selectable,
// wraps normally, and keeps its accessible name and native focus behavior.
function inkFilter(color) {
  const channels = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/)
  if (!channels) return ''
  const rgb = channels.slice(1).map(Number)
  const id = 'haven-ink-' + rgb.join('-')
  if (!document.getElementById(id)) {
    let definitions = document.getElementById('haven-original-inks')
    if (!definitions) {
      definitions = document.createElementNS(namespace, 'svg')
      definitions.id = 'haven-original-inks'
      definitions.setAttribute('width', '0')
      definitions.setAttribute('height', '0')
      definitions.setAttribute('aria-hidden', 'true')
      definitions.style.position = 'absolute'
      document.body.append(definitions)
    }
    const filter = document.createElementNS(namespace, 'filter')
    filter.id = id
    filter.setAttribute('color-interpolation-filters', 'sRGB')
    const matrix = document.createElementNS(namespace, 'feColorMatrix')
    matrix.setAttribute('values', rgb.map(channel => '0 0 0 0 ' + channel / 255).join(' ') + ' 0 0 0 1 0')
    filter.append(matrix)
    definitions.append(filter)
  }
  return 'url(#' + id + ')'
}

// These surfaces use a solid color or one linear gradient with explicit stops.
function paintBackground(canvas, ctx, host, bounds) {
  const style = getComputedStyle(host)
  const gradient = style.backgroundImage
  const stops = [...gradient.matchAll(/(rgba?\([^)]+\))\s+([.\d]+)%/g)]
  if (gradient !== 'none' && (!gradient.startsWith('linear-gradient(') || stops.length < 2)) return false
  const scale = Math.min(1, 320 / Math.max(bounds.width, bounds.height))
  canvas.width = stops.length ? Math.max(1, Math.round(bounds.width * scale)) : 1
  canvas.height = stops.length ? Math.max(1, Math.round(bounds.height * scale)) : 1
  ctx.fillStyle = style.backgroundColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (stops.length) {
    const degrees = gradient.match(/^linear-gradient\(([.\d-]+)deg,/)
    const angle = (degrees ? Number(degrees[1]) : 180) * Math.PI / 180
    const dx = Math.sin(angle), dy = -Math.cos(angle)
    const length = Math.abs(canvas.width * dx) + Math.abs(canvas.height * dy)
    const x = canvas.width / 2, y = canvas.height / 2
    const fill = ctx.createLinearGradient(x - dx * length / 2, y - dy * length / 2, x + dx * length / 2, y + dy * length / 2)
    for (const [, color, percent] of stops) fill.addColorStop(Number(percent) / 100, color)
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  return true
}

function Surface({ ink }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const canvas = ref.current
    const host = canvas.parentElement
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const originals = new Map()
    function draw() {
      const bounds = host.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      // Never put a restored light backdrop underneath uncorrected ink.
      const elements = ink ? [...host.querySelectorAll(ink)] : []
      const colors = elements.map(element => inkFilter(getComputedStyle(element).color))
      if ((ink && !elements.length) || colors.some(color => !color)) return
      if (!paintBackground(canvas, ctx, host, bounds)) return
      for (const element of originals.keys()) {
        if (!host.contains(element)) originals.delete(element)
      }
      elements.forEach((element, i) => {
        if (!originals.has(element)) originals.set(element, element.style.filter)
        element.style.filter = colors[i]
      })
      if (!host.classList.contains('has-original-surface')) host.classList.add('has-original-surface')
    }
    const resize = new ResizeObserver(draw)
    let frame
    const changes = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    })
    // The horizontal shelter strip can have many off-screen cards.
    const visibility = new IntersectionObserver(([entry]) => {
      changes.disconnect()
      resize.disconnect()
      cancelAnimationFrame(frame)
      if (!entry.isIntersecting) return
      draw()
      resize.observe(host)
      changes.observe(host, { attributeFilter: ['class'], childList: true, subtree: true })
    }, { rootMargin: '100px' })
    visibility.observe(host)
    return () => {
      visibility.disconnect()
      cancelAnimationFrame(frame)
      changes.disconnect()
      resize.disconnect()
      host.classList.remove('has-original-surface')
      originals.forEach((filter, element) => { element.style.filter = filter })
    }
  }, [ink])
  return <canvas ref={ref} className="original-surface" aria-hidden="true" />
}

export default function OriginalSurface(props) {
  return useOriginalColors() ? <Surface {...props} /> : null
}
