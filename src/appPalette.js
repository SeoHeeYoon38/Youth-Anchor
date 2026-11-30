import workletUrl from './palette.worklet.js?worker&url'
import { layers, paintGradient, readGradient } from './paletteImages.js'
import { colorChannels, inkFilter } from './originalInk.js'

let worklet
function loadBrushes() {
  if (!CSS.paintWorklet) return Promise.resolve(false)
  worklet ??= CSS.paintWorklet.addModule(workletUrl).then(() => true, () => false)
  return worklet
}

const nativeFields = 'input, textarea, select, option, [contenteditable=true]'
const skip = 'script, style, canvas, img, iframe, video, svg *, [hidden], .sr-only'
const transparent = color => color === 'transparent' || color === 'rgba(0, 0, 0, 0)'
const shapes = ['backgroundClip', 'backgroundOrigin', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat', 'backgroundAttachment']
const names = ['background-clip', 'background-origin', 'background-size', 'background-position', 'background-repeat', 'background-attachment']
const fullLayer = ['border-box', 'border-box', '100% 100%', '0% 0%', 'no-repeat', 'scroll']

// A compositor color matrix tints a fully opaque source without relying on how
// the browser painted the source rect. Also works when paint worklets are unavailable.
function swatch(color, stroke = '') {
  const channels = colorChannels(color)
  if (!channels) return null
  const values = channels.slice(0, 3).map(v => '0 0 0 0 ' + v / 255).join(' ') + ' 0 0 0 ' + channels[3] + ' 0'
  const dimensions = stroke ? 'width="100%" height="100%"' : 'viewBox="0 0 2 2" preserveAspectRatio="none"'
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" ' + dimensions + '><filter id="c" color-interpolation-filters="sRGB"><feColorMatrix values="' + values + '"/></filter><rect width="100%" height="100%" ' + stroke + ' filter="url(#c)"/></svg>'
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
}

function borderLayers(style) {
  const sides = ['Top','Right','Bottom','Left'].map(side => ({
    width: parseFloat(style['border' + side + 'Width']),
    color: style['border' + side + 'Color'],
    line: style['border' + side + 'Style']
  }))
  if (style.borderImageSource !== 'none' || !sides.some(s => s.width && !transparent(s.color))) return []
  if (sides.some(s => s.width && s.line !== 'solid')) return []
  const radii = ['TopLeft','TopRight','BottomRight','BottomLeft'].map(corner => style['border' + corner + 'Radius'])
  if (radii.every(r => r === radii[0]) && sides.every(s => s.width === sides[0].width && s.color === sides[0].color)) {
    const [rx, ry = rx] = radii[0].split(' ')
    const stroke = 'fill="none" stroke="black" stroke-width="' + (2 * sides[0].width) + '" rx="' + rx + '" ry="' + ry + '"'
    const image = swatch(sides[0].color, stroke)
    return image ? [[image, fullLayer]] : []
  }
  if (!radii.every(r => r === '0px')) return []
  const result = []
  for (const [i, side] of sides.entries()) {
    if (!side.width || transparent(side.color)) continue
    const image = swatch(side.color)
    if (!image) return []
    const metrics = [...fullLayer]
    metrics[2] = i % 2 ? side.width + 'px 100%' : '100% ' + side.width + 'px'
    metrics[3] = ['center top','right center','center bottom','left center'][i]
    result.push([image, metrics])
  }
  return result
}

function fieldPaint(element, style) {
  if (!element.matches('input:not([type]),input:is([type=text],[type=search],[type=email],[type=password]),textarea')) return ''
  if (!transparent(style.backgroundColor) || style.backgroundImage !== 'none') return ''
  if (element === document.activeElement && element.selectionStart !== element.selectionEnd) return ''
  // A transparent field shares its parent's restored paper. Keep native focus
  // indicators and selection visible while editing.
  if (element.matches(':focus-visible') && parseFloat(style.outlineWidth) > 0) return ''
  const color = element.matches(':placeholder-shown') ? getComputedStyle(element,'::placeholder').color : style.color
  const filter = inkFilter(color)
  return filter ? 'filter:' + filter + '!important' : ''
}

// Samsung can recolor CSS images even after a solid fill or gradient was restored.
// The opt-in controls draw their original paper in a real canvas, underneath live text.
const paperKeys = new WeakMap()
function pinPaperToViewport(canvas, host) {
  const offset = host.scrollLeft || host.scrollTop ? 'translate(' + host.scrollLeft + 'px, ' + host.scrollTop + 'px)' : ''
  if (canvas.style.transform !== offset) canvas.style.transform = offset
}
function drawPaper(canvas, host, style) {
  const hasGradient = style.backgroundImage !== 'none'
  if (!hasGradient && transparent(style.backgroundColor)) return false
  const width = hasGradient ? host.clientWidth : 1
  const height = hasGradient ? host.clientHeight : 1
  if (!width || !height) return false
  const key = [style.backgroundColor, style.backgroundImage, width, height].join('|')
  pinPaperToViewport(canvas, host)
  if (paperKeys.get(canvas) === key) return true
  // A CSS background ending in a base color can serialize as "gradient(...), none".
  const gradients = layers(style.backgroundImage).filter(layer => layer !== 'none').map(readGradient)
  if (gradients.some(gradient => !gradient)) return false
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  const scale = Math.min(1, 320 / Math.max(width, height))
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  ctx.fillStyle = style.backgroundColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(canvas.width / width, canvas.height / height)
  for (const gradient of gradients.reverse()) paintGradient(ctx, width, height, gradient)
  paperKeys.set(canvas, key)
  return true
}

function paints(element, style, pseudo, brushes) {
  if (style.display === 'none' || (pseudo && ['none','normal'].includes(style.content))) return ''
  if (!pseudo && element.matches('svg.lucide')) {
    const filter = inkFilter(style.color)
    return filter ? 'filter:' + (style.filter === 'none' ? '' : style.filter + ' ') + filter + '!important' : ''
  }
  // Native editable text, caret, placeholder and selection must keep their contrast together.
  if (element.matches(nativeFields)) return pseudo ? '' : fieldPaint(element, style)
  const ink = pseudo ? !['""',"''"].includes(style.content) :
    [...element.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
  const paper = !transparent(style.backgroundColor)
  // Existing canvas-backed surfaces already restore both their backgrounds and lettering.
  if (!pseudo && element.querySelector(':scope > canvas.original-surface')) return ''
  const canvas = !pseudo && element.querySelector(':scope > canvas.palette-paper')
  const canvasReady = canvas && drawPaper(canvas, element, style)
  if (canvas) canvas.toggleAttribute('data-painted', Boolean(canvasReady))
  const borders = borderLayers(style)
  if (ink && !pseudo && !element.childElementCount && !paper && !borders.length &&
      style.backgroundImage === 'none') {
    const filter = inkFilter(style.color)
    if (filter) return 'filter:' + (style.filter === 'none' ? '' : style.filter + ' ') + filter + '!important'
  }
  if (!ink && !paper && !borders.length && style.backgroundImage === 'none') return ''
  const originals = layers(style.backgroundImage)
  const properties = []
  const images = []
  const layout = shapes.map(() => [])
  function add(image, metrics) {
    images.push(image)
    metrics.forEach((value, i) => layout[i].push(value))
  }
  if (canvasReady) {
    properties.push('background-color:transparent', 'isolation:isolate')
    if (style.position === 'static') properties.push('position:relative')
  }
  if (borders.length) {
    properties.push('border-color:transparent')
    for (const [image, metrics] of borders) add(image, metrics)
  }
  if (ink) {
    const image = swatch(style.color)
    if (!image) return ''
    add(image, ['text', ...fullLayer.slice(1)])
    properties.push('-webkit-text-fill-color:transparent')
  }
  const originalLayout = shapes.map(key => layers(style[key]))
  originals.forEach((layer, i) => {
    if (canvasReady || layer === 'none') return
    const gradient = brushes && !element.closest('a[href]') && i < 4 && readGradient(layer)
    if (gradient) {
      properties.push('--haven-gradient-' + i + ':' + JSON.stringify(gradient))
      layer = 'paint(haven-gradient-' + i + ')'
    }
    add(layer, originalLayout.map(values => values[i % values.length]))
  })
  if (paper && !canvasReady) {
    const image = swatch(style.backgroundColor)
    if (!image) return ''
    properties.push('background-color:transparent')
    const clips = originalLayout[0]
    add(image, [clips[(originals.length - 1) % clips.length], ...fullLayer.slice(1)])
  }
  if (!images.length && !canvasReady) return ''
  properties.push('background-image:' + (images.join(',') || 'none'))
  if (images.length) layout.forEach((values,i) => properties.push(names[i] + ':' + values.join(',')))
  return properties.map(s => s + '!important').join(';')
}

// Only inspect visible app-owned elements. Read the authored cascade in a batch
// with our sheet disabled, so state changes never sample our previous correction.
export function observeAppPalette(root) {
  let live = true
  let release
  loadBrushes().then(brushes => {
    if (live) release = watch(root, brushes)
  })
  return () => { live = false; release?.() }
}

function watch(root, brushes) {
  const node = document.createElement('style')
  node.id = 'haven-app-palette'
  document.head.append(node)
  const sheet = node.sheet
  // Prevent transparent ink on a parent from hiding a child's own native text.
  sheet.insertRule('[data-haven-paint] > * { -webkit-text-fill-color: currentColor; }')
  const rules = new Map()
  const visible = new Set(), waiting = new Set()
  let frame = 0

  function rule(css, pseudo) {
    const key = pseudo + css
    if (!rules.has(key)) {
      const id = 'p' + rules.size
      sheet.insertRule('[data-haven-paint~="' + id + '"]' + pseudo + '{' + css + '}', sheet.cssRules.length)
      rules.set(key, id)
    }
    return rules.get(key)
  }
  function flush() {
    frame = 0
    const changes = []
    sheet.disabled = true
    try {
      for (const element of waiting) {
        if (!visible.has(element) || (element !== document.body && !root.contains(element))) continue
        const ids = []
        for (const pseudo of ['', '::before', '::after']) {
          const css = paints(element, getComputedStyle(element, pseudo || null), pseudo, brushes)
          if (css) ids.push(rule(css, pseudo))
        }
        changes.push([element, ids.join(' ')])
      }
    } finally { waiting.clear(); sheet.disabled = false }
    for (const [element, ids] of changes) {
      if (ids) element.setAttribute('data-haven-paint', ids)
      else element.removeAttribute('data-haven-paint')
    }
  }
  function schedule(elements) {
    for (const element of elements) waiting.add(element)
    if (waiting.size && !frame) frame = requestAnimationFrame(flush)
  }
  const intersection = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) { visible.add(target); schedule([target]) }
      else visible.delete(target)
    }
  }, {rootMargin: '80px'})
  function visit(element, add) {
    if (!(element instanceof Element)) return
    if (element.closest('.kakao-map, .counseling-center-map') && !element.closest('.haven-map-marker')) {
      // The SDK may attach an entire pane with our buttons already inside it.
      element.querySelectorAll('.haven-map-marker').forEach(marker => visit(marker, add))
      return
    }
    if (element.matches(skip) || (element instanceof SVGElement && !element.matches('svg.lucide'))) return
    if (add) intersection.observe(element)
    else { intersection.unobserve(element); visible.delete(element); waiting.delete(element) }
    if (element instanceof HTMLElement) for (const child of element.children) visit(child, add)
  }
  visit(root, true)
  intersection.observe(document.body)
  const changes = new MutationObserver(records => {
    let refresh = false
    for (const record of records) {
      if (record.target instanceof HTMLCanvasElement) continue
      if (record.type === 'childList') {
        record.removedNodes.forEach(n => visit(n, false))
        record.addedNodes.forEach(n => visit(n, true))
      }
      if (record.target.parentElement?.closest('.kakao-map, .counseling-center-map') && !record.target.parentElement.closest('.haven-map-marker')) continue
      refresh = true
    }
    if (refresh) schedule(visible)
  })
  changes.observe(root, {subtree:true, childList:true, characterData:true, attributes:true,
    attributeFilter:['class','style','hidden','disabled','open','aria-pressed','aria-selected','aria-current','checked']})
  const fieldChanged = e => {
    if (e.target instanceof Element && e.target.matches(nativeFields)) schedule([e.target])
  }
  // Match a CSS background on scrollable pages and dialogs.
  const pinPaper = event => {
    const canvas = event.target.querySelector?.(':scope > canvas.palette-paper[data-painted]')
    if (canvas) pinPaperToViewport(canvas, event.target)
  }
  root.addEventListener('scroll', pinPaper, true)
  root.addEventListener('input', fieldChanged)
  root.addEventListener('select', fieldChanged)
  const refresh = () => schedule(visible)
  for (const event of ['focusin','focusout','change','pointerup','transitionend']) root.addEventListener(event, refresh)
  window.addEventListener('resize', refresh)
  return () => {
    root.removeEventListener('scroll', pinPaper, true)
    root.removeEventListener('input', fieldChanged)
    root.removeEventListener('select', fieldChanged)
    intersection.disconnect(); changes.disconnect(); cancelAnimationFrame(frame)
    for (const event of ['focusin','focusout','change','pointerup','transitionend']) root.removeEventListener(event, refresh)
    window.removeEventListener('resize', refresh)
    root.querySelectorAll('[data-haven-paint]').forEach(e => e.removeAttribute('data-haven-paint'))
    root.removeAttribute('data-haven-paint')
    document.body.removeAttribute('data-haven-paint')
    node.remove()
  }
}
