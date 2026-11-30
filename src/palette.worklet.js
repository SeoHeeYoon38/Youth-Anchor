// Vite bundles this module for the browser's isolated CSS paint worklet.
/* global registerPaint */
import { paintGradient } from './paletteImages.js'

for (let i = 0; i < 4; i++) {
  const property = '--haven-gradient-' + i
  registerPaint('haven-gradient-' + i, class {
    static get inputProperties() { return [property] }
    paint(ctx, size, style) {
      const json = style.get(property).toString().trim()
      if (json && size.width && size.height) paintGradient(ctx, size.width, size.height, JSON.parse(json))
    }
  })
}
