const namespace = 'http://www.w3.org/2000/svg'

let sampler
const colors = new Map()
export function colorChannels(color) {
  if (!colors.has(color)) {
    const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([.\d]+))?\)$/.exec(color)
    if (match) colors.set(color, [...match.slice(1, 4).map(Number), Number(match[4] ?? 1)])
    else {
      if (!CSS.supports('color', color)) return null
      if (!sampler) {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        sampler = canvas.getContext('2d', {willReadFrequently:true})
      }
      if (!sampler) return null
      sampler.clearRect(0, 0, 1, 1)
      sampler.fillStyle = color
      sampler.fillRect(0, 0, 1, 1)
      const [r,g,b,a] = sampler.getImageData(0, 0, 1, 1).data
      colors.set(color, [r,g,b,a / 255])
    }
  }
  return colors.get(color)
}

// Set the ink after the browser paints the glyph alpha. Text stays selectable,
// wraps normally, and keeps its accessible name and native focus behavior.
export function inkFilter(color) {
  const channels = colorChannels(color)
  if (!channels) return ''
  const rgb = channels.slice(0, 3)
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
