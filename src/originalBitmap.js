import vectors from 'virtual:original-art'

// Decode the file directly. Drawing an HTMLImageElement would copy Samsung's
// already tinted SVG pixels into the canvas.
const bitmaps = new Map()
export function originalBitmap(src) {
  const path = src.split('?')[0]
  const url = vectors[path] || (/^\/(?:figma\/|icons\/|gaon-|haven-2-5d-)[\w/.-]+\.png$/.test(path) ? src : null)
  if (!url) throw new Error('Unknown artwork')
  if (!bitmaps.has(url)) {
    const bitmap = fetch(url).then(async response => {
      if (!response.ok) throw new Error('Artwork unavailable')
      const blob = await response.blob()
      return createImageBitmap(blob)
    }).catch(error => { bitmaps.delete(url); throw error })
    bitmaps.set(url, bitmap)
    // Evicted images are collected once any mounted canvas finishes drawing.
    if (bitmaps.size > 24) bitmaps.delete(bitmaps.keys().next().value)
  }
  return bitmaps.get(url)
}
