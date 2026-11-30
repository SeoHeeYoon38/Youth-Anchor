// Run after npm run build. The probe is simulated; Samsung's compositor itself
// can only be checked on Samsung Internet.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port
let browser
try {
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  for (const samsung of [false, true]) {
    const page = await browser.newPage({ userAgent: samsung ? 'Mozilla/5.0 SamsungBrowser/31.0 Chrome/140.0 Mobile' : undefined,
      viewport: { width: 390, height: 820 }, colorScheme: 'dark', serviceWorkers: 'block' })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/api/**', r => r.fulfill({ status: 503, body: '{}' }))
    await page.addInitScript(() => {
      window.sampleValue = 255
      const original = CanvasRenderingContext2D.prototype.getImageData
      CanvasRenderingContext2D.prototype.getImageData = function (...args) {
        const result = original.apply(this, args)
        if (this.canvas.width === 1 && this.canvas.height === 1 && !this.canvas.isConnected) {
          result.data.fill(window.sampleValue, 0, 3)
        }
        return result
      }
    })
    if (samsung) await page.route('**/original-art/icons/help/scales.*.png', r => r.abort())
    await page.goto(url + '/home')
    const card = page.locator('.feature-tile').first()
    await card.waitFor()
    const originalBounds = await card.boundingBox()
    assert.equal(await page.locator('canvas.original-surface').count(), 0)
    await page.evaluate(() => { window.sampleValue = 179; dispatchEvent(new Event('focus')) })
    if (samsung) {
      await page.locator('canvas.feature-icon').first().waitFor()
      await page.locator('.bottom-nav.has-original-surface canvas.nav-selected-art').first().waitFor()
      await page.locator('.route-home.has-original-surface').waitFor()
      assert.deepEqual(await card.boundingBox(), originalBounds)
      const legalIcon = page.locator('.feature-tile-legal img')
      assert.equal(await legalIcon.isVisible(), true)
      assert.equal(await legalIcon.evaluate(img => img.complete && img.naturalWidth > 0), true)
      const pixel = await card.locator('canvas.original-surface').evaluate(node => Array.from(node.getContext('2d').getImageData(0, 0, 1, 1).data))
      assert.deepEqual(pixel, [255,255,255,255])
      await page.locator('canvas.job-fab-mascot').waitFor()
      assert.ok(await card.locator('canvas.feature-icon').evaluate(node => {
        const pixels = node.getContext('2d').getImageData(0, 0, node.width, node.height).data
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] > 200 && pixels[i] - pixels[i + 2] > 30) return true
        }
        return false
      }))
      await page.getByRole('link', { name: '채팅', exact: true }).click()
      await page.locator('.chat-message-mascot canvas.original-art').waitFor()
      await page.locator('.quick-replies button.has-original-surface').first().waitFor()
      await page.getByRole('link', { name: '홈', exact: true }).click()
      await page.locator('canvas.feature-icon').first().waitFor()
      await page.evaluate(() => { window.sampleValue = 255; dispatchEvent(new Event('focus')) })
      await page.waitForFunction(() => !document.querySelector('canvas.original-art, canvas.original-surface, .has-original-surface'))
    }
    assert.equal(await page.locator('canvas.original-art').count(), 0)
    await card.locator('img').waitFor()
    assert.deepEqual(errors, [])
    await page.close()
    console.log(samsung ? 'Samsung forced colors on → navigate → off: passed' : 'Dark preference on another browser: passed')
  }
} finally {
  await browser?.close()
  await new Promise(resolve => server.httpServer.close(resolve))
}
