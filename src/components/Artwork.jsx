import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useOriginalColors } from '../originalColors.js'

function PaintedArt({ src, alt, className = '', style, ...props }) {
  const image = useRef(null)
  const canvas = useRef(null)
  const [paint, setPaint] = useState(null)
  useEffect(() => {
    const element = image.current
    let live = true
    const load = async () => {
      try {
        const { originalBitmap } = await import('../originalBitmap.js')
        const [bitmap] = await Promise.all([originalBitmap(src), element.decode()])
        if (!live) return
        const rect = element.getBoundingClientRect()
        const size = Math.max(128, Math.ceil(Math.max(rect.width, rect.height) * Math.min(devicePixelRatio, 3)))
        const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height))
        setPaint({ bitmap, width: element.naturalWidth, height: element.naturalHeight,
          pixelWidth: Math.max(1, Math.round(bitmap.width * scale)), pixelHeight: Math.max(1, Math.round(bitmap.height * scale)) })
      } catch { /* The original image remains available. */ }
    }
    // Hidden/scrollable lists can contain every shelter in the country.
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load() }
    }, { rootMargin: '150px' })
    observer.observe(element)
    return () => { live = false; observer.disconnect() }
  }, [src])
  useLayoutEffect(() => {
    if (!paint) return
    const ctx = canvas.current.getContext('2d')
    if (!ctx) { canvas.current.hidden = true; image.current.hidden = false; return }
    ctx.drawImage(paint.bitmap, 0, 0, paint.pixelWidth, paint.pixelHeight)
  }, [paint])
  return <>
    <img ref={image} src={src} alt={alt} className={className} style={style} hidden={Boolean(paint)} {...props} />
    {paint && <canvas ref={canvas} className={'original-art ' + className}
      width={paint.pixelWidth} height={paint.pixelHeight}
      style={{ '--art-width': paint.width + 'px', '--art-ratio': paint.width + '/' + paint.height, ...style }}
      role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} {...props} />}
  </>
}
export default function Artwork(props) {
  const restore = useOriginalColors()
  return restore ? <PaintedArt key={props.src} {...props} /> : <img {...props} />
}
