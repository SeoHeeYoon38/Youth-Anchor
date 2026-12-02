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
  let noticeSummary = '지원 안내'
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
      id:'sample',title:'테스트 지원',summary:noticeSummary,provider:'테스트 기관',category:'생활',tags:['생활']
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
  async function checkPaper(selector, rgb) {
    await page.waitForFunction(({selector, rgb}) => {
      const paper = document.querySelector(selector + ' > canvas.palette-paper')
      if (!paper || getComputedStyle(paper).visibility !== 'visible') return false
      const pixel = paper.getContext('2d').getImageData(0, 0, 1, 1).data
      return rgb.every((channel, index) => Math.abs(pixel[index] - channel) <= 2)
    }, {selector, rgb}, {timeout:15_000}).catch(error => {
      throw new Error('Expected ' + selector + ' to paint ' + rgb.join(', '), {cause:error})
    })
  }
  // Match the brush color and bounds of each restored icon to its light-mode SVG.
  async function checkHeaderIcons(selectors) {
    const references = []
    for (const selector of selectors) {
      const expected = await page.locator(selector + ' svg').evaluate(svg => {
        const {width, height} = svg.getBoundingClientRect()
        return {width, height, rgb:getComputedStyle(svg).color.match(/\d+/g).slice(0,3).map(Number)}
      })
      references.push({selector, expected})
    }
    await toggle(true)
    for (const {selector, expected} of references) {
      const glyph = page.locator(selector + ' .header-glyph > canvas')
      await glyph.waitFor({state:'visible', timeout:10_000})
      assert.ok(await glyph.evaluate((canvas, expected) => {
        const {width, height} = canvas.getBoundingClientRect()
        const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
        if (width !== expected.width || height !== expected.height) return false
        for (let i=0; i<pixels.length; i+=4) {
          if (pixels[i+3] === 255 && expected.rgb.every((value, j) => pixels[i+j] === value)) return true
        }
        return false
      }, expected), selector)
    }
  }

  for (const path of ['/chat','/legal/chat']) {
    await navigate(path)
    await checkHeaderIcons(['.chat-header-call-icon','.chat-header .exit-compact','.privacy-strip'])
    const exit = page.getByRole('button', {name:'긴급 종료'})
    assert.ok(await exit.evaluate(async button => {
      const face = button.querySelector('.chat-exit-paper')
      button.focus()
      for (let frame = 0; frame < 12; frame++) {
        await new Promise(requestAnimationFrame)
        const rgba = face.getContext('2d').getImageData(0, 0, 1, 1).data
        if (!rgba.every(channel => channel === 255) || getComputedStyle(face).visibility !== 'visible') return false
        if (/background|color|\ball\b/.test(getComputedStyle(button).transitionProperty)) return false
      }
      button.blur()
      return true
    }), path + ' emergency exit must keep its opaque white face')
    await checkPaper('.chat-header-call-icon', [255,230,167])
    await checkPaper('.chat-header i', [125,223,230])
    await page.locator(path === '/chat' ? '.chat-message-mascot canvas.original-art' : '.legal-message-row.bot canvas.original-art').first().waitFor()
    await toggle(false)
    assert.equal(await page.locator('.header-glyph').count(), 0)
  }
  await navigate('/legal')
  await checkHeaderIcons(['.feature-back','.feature-exit'])
  await page.locator('canvas.original-art.legal-picker-symbol').waitFor()
  await toggle(false)
  assert.equal(await page.locator('img.legal-picker-symbol').isVisible(), true)
  console.log('Chat, privacy and legal header icons: passed')
  noticeSummary = '신청 대상과 지원 내용을 안내합니다. '.repeat(100)
  await navigate('/support')
  const tabs = page.getByRole('tablist', {name:'지원 분야'})
  await toggle(true)
  await tabs.getByRole('tab', {name:'생활'}).click()
  await checkPaper('.category-scroll button[aria-selected=true]', [248,125,17])
  await checkPaper('.category-scroll button[aria-selected=false]', [255,255,255])
  const card = page.locator('.support-card').first()
  await card.scrollIntoViewIfNeeded()
  await checkPaper('.support-card', [255,253,250])
  await card.click()
  await checkPaper('.support-sheet', [255,253,248])
  const details = page.getByRole('dialog')
  assert.equal(await details.getByRole('heading').innerText(), '테스트 지원')
  const action = details.locator('.primary-action')
  await action.scrollIntoViewIfNeeded()
  await checkPaper('.support-sheet .primary-action', [248,125,17])
  await page.waitForFunction(() => {
    const sheet = document.querySelector('.support-sheet')
    const canvas = sheet.querySelector(':scope > canvas.palette-paper')
    return sheet.scrollTop > 0 && Math.abs(canvas.getBoundingClientRect().top - sheet.getBoundingClientRect().top - sheet.clientTop) < 2
  })
  await toggle(false)
  assert.equal(await details.locator('canvas.palette-paper').count(), 0)
  await details.getByRole('button', {name:'닫기'}).click()
  noticeSummary = '지원 안내'
  await navigate('/shelters')
  await toggle(true)
  const audience = page.getByRole('group', {name:'이용 대상'})
  const type = page.getByRole('group', {name:'쉼터 유형'})
  await audience.getByRole('button', {name:'여성'}).click()
  await type.getByRole('button', {name:'단기쉼터', exact:true}).click()
  await checkPaper('.filter-panel', [255,231,196])
  for (const group of ['이용 대상', '쉼터 유형']) {
    await checkPaper('.filter-row[aria-label="' + group + '"] button[aria-pressed=true]', [248,125,17])
    await checkPaper('.filter-row[aria-label="' + group + '"] button[aria-pressed=false]', [255,242,229])
  }
  const condition = page.getByRole('button', {name:/조건.*여성.*단기쉼터/})
  await condition.click()
  await condition.click()
  await checkPaper('.filter-row[aria-label="이용 대상"] button[aria-pressed=true]', [248,125,17])
  assert.equal(await audience.getByRole('button', {name:'여성'}).getAttribute('aria-pressed'), 'true')
  await toggle(false)
  assert.equal(await page.locator('canvas.palette-paper').count(), 0)
  console.log('Support category, detail sheet and map filter colors: passed')
  await navigate('/home')
  await toggle(true)
  for (const trigger of ['button.feature-tile-guide','button[aria-label="알림 안내"]','.shelter-card-warm']) {
    const button=page.locator(trigger).first()
    await button.waitFor()
    await button.click()
    const dialog=page.getByRole('dialog')
    await dialog.locator('[data-haven-paint]').first().waitFor()
    assert.ok(await dialog.getAttribute('data-haven-paint'))
    if (trigger === 'button.feature-tile-guide') await checkPaper('.guide-notice-action', [218,135,57])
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
  await toggle(true)
  await page.locator('.fallback-markers button').first().click()
  await checkPaper('.shelter-admission', [255,253,248])
  await checkPaper('.shelter-sheet .primary-action', [232,136,45])
  assert.equal(await page.getByRole('dialog').getByRole('heading').innerText(), '테스트 쉼터')
  await navigate('/counseling-centers')
  await toggle(true)
  await checkPaper('.center-results li', [255,253,249])
  assert.equal(await page.locator('.counseling-center-map[data-restore-map-tiles]').count(), 1)
  await toggle(false)
  assert.equal(await page.locator('[data-restore-map-tiles]').count(), 0)
  await navigate('/diary/new')
  await toggle(true)
  const choices = page.locator('.diary-emoji-button.character')
  await choices.nth(0).click()
  await checkPaper('.diary-emoji-button.character.selected', [255,249,238])
  await choices.nth(1).click()
  await checkPaper('.diary-emoji-button.character.selected', [255,249,238])
  assert.equal(await choices.nth(0).locator('canvas.palette-paper[data-painted]').count(), 0)
  await navigate('/diary/checklist')
  await toggle(true)
  await page.getByPlaceholder('새 할 일을 입력해 주세요.').fill('색상 확인')
  await page.getByRole('button', {name:'체크리스트 추가'}).click()
  const check = page.getByRole('button', {name:'색상 확인 완료', exact:true})
  await check.click()
  await checkPaper('.diary-task-check.done', [239,185,105])
  await page.getByRole('button', {name:'색상 확인 완료 취소', exact:true}).click()
  await checkPaper('.diary-task-check:not(.done)', [255,250,243])
  console.log('Dialog, map, diary selection and checklist colors: passed')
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
