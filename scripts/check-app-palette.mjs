import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port
let browser
try {
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  const page = await browser.newPage({ userAgent: 'Mozilla/5.0 SamsungBrowser/31.0 Chrome/140.0 Mobile',
    viewport: {width:390,height:800}, reducedMotion:'reduce', serviceWorkers:'block' })
  page.setDefaultTimeout(120_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  // External fonts and map SDKs must not change or delay the reference screenshots.
  await page.route(url => /^https?:$/.test(url.protocol) && url.origin !== base, route => route.abort())
  await page.route('**/api/**', route => {
    const {pathname,searchParams} = new URL(route.request().url())
    if (pathname.endsWith('/auth/guest')) return route.fulfill({json:{token:'local-test',expiresAt:'2099-01-01'}})
    if (pathname.endsWith('/shelters')) return route.fulfill({json:{items:[{
      id:'sample', name:'테스트 쉼터', type:'단기쉼터', lat:37.566, lng:126.978,
      gender:'공용', features:['상담'], address:'테스트 주소', capacity:12
    }]}})
    if (pathname.endsWith('/notices') && searchParams.get('kind') === 'support') return route.fulfill({json:{items:[{
      id:'sample',title:'테스트 지원',summary:'지원 안내',provider:'테스트 기관',category:'생활',tags:['생활']
    }]}})
    return route.fulfill({status:503,body:'{}'})
  })
  await page.addInitScript(() => {
    const now = new Date()
    const day = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-')
    localStorage.setItem('haven-mood-diary', JSON.stringify([{date:day, mood:'sunny', text:'테스트 기록'}]))
    window.darkSample = false
    const get = CanvasRenderingContext2D.prototype.getImageData
    CanvasRenderingContext2D.prototype.getImageData = function (...args) {
      const out = get.apply(this,args)
      if (window.darkSample && !this.canvas.isConnected && this.canvas.width === 1 && this.canvas.height === 1) out.data.fill(179,0,3)
      return out
    }
  })
  async function navigate(path) {
    const options = {waitUntil:'domcontentloaded'}
    try {
      await page.goto(base + path, options)
    } catch (error) {
      if (!String(error).includes('ERR_NETWORK_IO_SUSPENDED')) throw error
      await page.goto(base + path, options)
    }
  }
  async function toggle(on) {
    await page.evaluate(value => {window.darkSample=value; dispatchEvent(new Event('focus'))},on)
    if (on) await page.waitForFunction(() => document.querySelectorAll('[data-haven-paint]').length > 5)
    else await page.waitForFunction(() => !document.querySelector('[data-haven-paint]'))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }
  async function pixels(before, after) {
    return page.evaluate(async ([left,right]) => {
      const read = async encoded => {
        const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + encoded)).blob())
        const canvas = document.createElement('canvas')
        canvas.width=image.width; canvas.height=image.height
        const ctx=canvas.getContext('2d')
        ctx.drawImage(image,0,0)
        return ctx.getImageData(0,0,canvas.width,canvas.height).data
      }
      const [a,b]=await Promise.all([read(left),read(right)])
      let changed=0
      for(let i=0;i<a.length;i+=4) if(Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))>24) changed++
      return changed/(a.length/4)
    },[before.toString('base64'),after.toString('base64')])
  }
  await navigate('/home')
  await toggle(true)
  for (const trigger of ['button.feature-tile-guide','button[aria-label="알림 안내"]','.shelter-card-warm']) {
    const button=page.locator(trigger).first()
    await button.waitFor()
    await button.click()
    const dialog=page.getByRole('dialog')
    await dialog.locator('[data-haven-paint]').first().waitFor()
    assert.ok(await dialog.getAttribute('data-haven-paint'))
    await page.keyboard.press('Escape')
    await dialog.waitFor({state:'detached'})
  }
  for (const [path,trigger] of [['/support','.support-card'],['/rights/catalog','.rights-collection-toolbar button'],['/diary','.diary-calendar-card button.today']]) {
    await navigate(path)
    await toggle(true)
    await page.locator(trigger).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('[data-haven-paint]').first().waitFor()
    assert.ok(await dialog.getAttribute('data-haven-paint'), path)
  }
  await navigate('/shelters')
  await toggle(true)
  await page.locator('.fallback-markers .original-map-pin canvas').first().waitFor()
  await toggle(false)
  assert.equal(await page.locator('.original-map-pin').count(), 0)
  console.log('Six dialogs and shelter pins: passed')
  for (const path of ['/support','/diary','/diary/new','/diary/checklist','/rights','/rights/catalog','/rights/documents','/rights/document/resident','/legal','/legal/chat','/family-help','/shelters','/shelters/status/seoul','/counseling-centers','/__internal/admin-notifications']) {
    await navigate(path)
    await page.locator('#root > :first-child').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    const snap = async () => {
      await page.waitForLoadState('networkidle')
      await page.evaluate(() => Promise.all(Array.from(document.images, img => img.decode().catch(() => {}))))
      return page.screenshot({animations:'disabled'})
    }
    const before = await snap()
    await toggle(true)
    const difference = await pixels(before,await snap())
    const result = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('[data-haven-paint]')]
      return { count:nodes.length, gradient:nodes.some(n => getComputedStyle(n).backgroundImage.includes('paint(haven-gradient')), icon:nodes.some(n=>n.matches('svg.lucide')) }
    })
    assert.ok(result.count > 5,path)
    console.log(path, result, 'differing pixels', difference.toFixed(3))
    assert.ok(difference < .07, path + ' palette shifted ' + difference)
    await toggle(false)
  }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await new Promise(resolve => server.httpServer.close(resolve))
}
