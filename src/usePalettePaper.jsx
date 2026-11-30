import { useOriginalColors } from './originalColors.js'

// Subscribe once per screen. Each host gets its own canvas, painted when visible.
export default function usePalettePaper() {
  return useOriginalColors() ? <canvas className="palette-paper" width="1" height="1" aria-hidden="true" /> : null
}
