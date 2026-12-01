// Split a computed background at top-level commas, keeping color functions intact.
export function layers(value) {
  let depth = 0, start = 0
  const result = []
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '(') depth++
    else if (value[i] === ')') depth--
    else if (value[i] === ',' && !depth) {
      result.push(value.slice(start, i).trim())
      start = i + 1
    }
  }
  result.push(value.slice(start).trim())
  return result
}

// The app's computed gradients use RGB stops, percentages and occasional pixel stops.
export function readGradient(value) {
  const match = /^(linear|radial)-gradient\((.*)\)$/.exec(value)
  if (!match) return null
  const parts = layers(match[2])
  let direction = ''
  if (!parts[0].startsWith('rgb')) direction = parts.shift()
  const stops = []
  for (const part of parts) {
    const stop = /^(rgba?\([^)]+\))(?: ([-.\d]+(?:%|px)))?(?: ([-.\d]+(?:%|px)))?$/.exec(part)
    if (!stop) return null
    stops.push([stop[1], stop[2] || null])
    if (stop[3]) stops.push([stop[1], stop[3]])
  }
  if (stops.length < 2) return null
  if (match[1] === 'linear') {
    if (direction && !/^-?[\d.]+deg$/.test(direction)) return null
    return { kind: 'linear', degrees: direction ? parseFloat(direction) : 180, stops }
  }
  const radial = /^(circle|ellipse)?(?:\s+([\d.]+)%\s+([\d.]+)%)?(?:\s*at ([\d.]+)% ([\d.]+)%)?$/.exec(direction)
  if (!radial) return null
  return { kind: 'radial', circle: radial[1] === 'circle', rx: radial[2], ry: radial[3],
    cx: Number(radial[4] ?? 50) / 100, cy: Number(radial[5] ?? 50) / 100, stops }
}

export function paintGradient(ctx, width, height, spec) {
  let gradient, length
  let area = [0, 0, width, height]
  ctx.save()
  if (spec.kind === 'linear') {
    const angle = spec.degrees * Math.PI / 180
    const dx = Math.sin(angle), dy = -Math.cos(angle)
    length = Math.abs(width * dx) + Math.abs(height * dy)
    gradient = ctx.createLinearGradient((width - dx * length) / 2, (height - dy * length) / 2,
      (width + dx * length) / 2, (height + dy * length) / 2)
  } else {
    const x = width * spec.cx, y = height * spec.cy
    const farX = Math.max(x, width - x), farY = Math.max(y, height - y)
    const radius = Math.hypot(farX, farY)
    const rx = spec.rx ? width * Number(spec.rx) / 100 : spec.circle ? radius : farX * Math.SQRT2
    const ry = spec.ry ? height * Number(spec.ry) / 100 : spec.circle ? radius : farY * Math.SQRT2
    if (!rx || !ry) { ctx.restore(); return }
    length = rx
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    area = [-x / rx, -y / ry, width / rx, height / ry]
  }
  const positions = spec.stops.map(([, pos]) => pos === null ? null : parseFloat(pos) / (pos.endsWith('%') ? 100 : length || 1))
  positions[0] ??= 0
  positions[positions.length - 1] ??= 1
  let last = 0
  for (let i = 1; i < positions.length; i++) {
    if (positions[i] === null) continue
    positions[i] = Math.max(positions[last], positions[i])
    for (let j = last + 1; j < i; j++) positions[j] = positions[last] + (positions[i] - positions[last]) * (j - last) / (i - last)
    last = i
  }
  spec.stops.forEach(([color], i) => gradient.addColorStop(Math.max(0, Math.min(1, positions[i])), color))
  ctx.fillStyle = gradient
  ctx.fillRect(...area)
  ctx.restore()
}
