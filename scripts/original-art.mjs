// Samsung repaints SVG shapes even when an SVG is loaded as an image. Rasterize
// the public illustrations at build time, before the device sees the colors.
import { Resvg } from '@resvg/resvg-js'
import { readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const moduleId = 'virtual:original-art'
const internalId = '\0' + moduleId

async function findVectors(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.map(async entry => {
    const name = prefix + '/' + entry.name
    if (entry.isDirectory()) return findVectors(join(directory, entry.name), name)
    return name.endsWith('.svg') ? [name] : []
  }))
  return files.flat()
}

export function originalArt() {
  let publicDir
  let dev
  let vectors
  const rasterize = async name => {
    const source = await readFile(join(publicDir, name))
    const svg = new Resvg(source, { font: { loadSystemFonts: false } })
    const scale = Math.min(4, 320 / Math.max(svg.width, svg.height))
    return new Resvg(source, { font: { loadSystemFonts: false }, fitTo: { mode: 'zoom', value: scale } }).render().asPng()
  }
  return {
    name: 'original-art',
    configResolved(config) { publicDir = config.publicDir; dev = config.command === 'serve' },
    async buildStart() { vectors = await findVectors(publicDir) },
    resolveId(id) { if (id === moduleId) return internalId },
    async load(id) {
      if (id !== internalId) return
      const entries = []
      for (const name of vectors) {
        if (dev) {
          entries.push(JSON.stringify(name) + ':' + JSON.stringify('/__original' + name + '.png'))
        } else {
          const png = await rasterize(name)
          const hash = createHash('sha256').update(png).digest('hex').slice(0, 12)
          const fileName = 'original-art' + name.slice(0, -4) + '.' + hash + '.png'
          this.emitFile({ type: 'asset', fileName, source: png })
          entries.push(JSON.stringify(name) + ':' + JSON.stringify('/' + fileName))
        }
      }
      return 'export default {' + entries.join(',') + '}'
    },
    configureServer(server) {
      server.middlewares.use('/__original', async (req, res, next) => {
        const name = (req.url || '').split('?')[0].replace(/\.png$/, '')
        if (!vectors?.includes(name)) return next()
        try {
          const buffer = await rasterize(name)
          res.setHeader('Content-Type', 'image/png')
          res.end(buffer)
        } catch (error) { next(error) }
      })
    }
  }
}
