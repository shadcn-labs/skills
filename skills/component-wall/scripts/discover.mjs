import {mkdir, rm, writeFile} from 'node:fs/promises'
import {createCanvas, loadImage} from '@napi-rs/canvas'
import {chromium} from 'playwright'
import {captureDemo, capturePage} from './capture.mjs'
import {palettes} from './film.mjs'

const [url, mode, logoStyle = 'mark', theme = 'light'] = process.argv.slice(2)

async function visit(page, url) {
  const response = await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 30000})
  if (!response?.ok()) throw Error('Unable to open ' + url + ': ' + response?.status())
  await page.evaluate(() => document.fonts.ready)
}

async function logo(page) {
  // Enlarge the real header artwork, including CSS mask-based brand marks.
  const mark = await page.evaluate(async ({full, ink}) => {
    const selector = 'svg, img, [role="img"], [style*="mask-image"]'
    const visible = el => {
      const box = el.getBoundingClientRect()
      return box.width > 1 && box.height > 1 &&
        el.checkVisibility({visibilityProperty: true, opacityProperty: true})
    }
    const links = Array.from(document.querySelectorAll('header a, nav a, a[href="/"]'))
      .filter(visible)
    const home = links.filter(a => a.origin === location.origin && a.pathname === '/')
    const hasArtwork = a => Array.from(a.querySelectorAll(selector)).some(visible)
    const header = home.find(hasArtwork) || home[0] || links.find(hasArtwork)
    const graphics = Array.from(header?.querySelectorAll(selector) || []).filter(visible)
    const artwork = graphics[0]
    const icon = document.querySelector('link[rel="apple-touch-icon"], link[rel~="icon"]')
    let node
    if (full) {
      const wide = graphics.some(el => {
        const box = el.getBoundingClientRect()
        return box.width > 1.5 * box.height
      })
      // A display:contents wrapper has no box. Check its text fragments
      // directly, while excluding clipped accessibility labels.
      function lettering(el) {
        if (!el || el instanceof SVGElement) return ''
        const style = getComputedStyle(el)
        if (style.display !== 'contents' && !visible(el)) return ''
        if (style.clip !== 'auto' || style.clipPath === 'inset(50%)') return ''
        return Array.from(el.childNodes, child => {
          if (child.nodeType === Node.TEXT_NODE && style.visibility === 'visible') {
            const range = document.createRange()
            range.selectNodeContents(child)
            const box = range.getBoundingClientRect()
            return box.width > 1 && box.height > 1 ? child.textContent : ''
          }
          return child instanceof HTMLElement ? lettering(child) : ''
        }).join('')
      }
      const label = lettering(header).trim()
      if ((!label || /^home$/i.test(label)) && !wide && graphics.length < 2) {
        throw Error('No full header logo found. Use --logo mark or provide the full logo manually.')
      }
      // Keep the original ancestors so header-specific CSS still applies.
      node = header
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        Object.assign(parent.style, {
          overflow: 'visible', transform: 'none', filter: 'none', contain: 'none',
        })
      }
      Object.assign(node.style, {
        padding: '0', margin: '0', width: 'max-content', height: 'auto',
        position: 'fixed', inset: '0 auto auto 0', transformOrigin: 'top left',
        transform: 'none', transition: 'none',
      })
    } else if (artwork) {
      node = artwork.cloneNode(true)
      const box = artwork.getBoundingClientRect()
      node.style.width = Math.round(240 * (box.width / box.height || 1)) + 'px'
      node.style.height = '240px'
      node.style.maxWidth = 'none'
    } else if (icon) {
      node = new Image(240, 240)
      node.src = icon.href
    } else {
      throw Error('No header mark or site icon found')
    }
    if (!full) {
      const layer = document.createElement('div')
      layer.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center'
      layer.style.color = ink
      layer.append(node)
      document.body.append(layer)
    }
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    document.body.style.visibility = 'hidden'
    node.style.visibility = 'visible'
    for (const el of [node, ...node.querySelectorAll(selector)]) {
      if (!el.checkVisibility({visibilityProperty: true, opacityProperty: true})) continue
      if (el instanceof HTMLImageElement) {
        el.loading = 'eager'
        await el.decode()
      }
      const mask = getComputedStyle(el).maskImage.match(/^url\("(.+)"\)$/)
      if (mask) {
        const image = new Image()
        image.src = mask[1]
        await image.decode()
      }
    }
    if (full) {
      await document.fonts.ready
      const box = node.getBoundingClientRect()
      if (!box.width || !box.height) throw Error('The full header logo is hidden')
      node.style.transform = 'scale(' + Math.min(960 / box.width, 240 / box.height) + ')'
    }
    const {x, y, width, height} = node.getBoundingClientRect()
    return {x, y, width, height}
  }, {full: logoStyle === 'full', ink: palettes[theme].ink})
  await page.screenshot({clip: mark, omitBackground: true, path: 'logo.png', animations: 'disabled'})
}

async function galleryLinks(page) {
  return page.evaluate(() => {
    const gallery = /\/(components|blocks|examples|gallery)\/?$/
    return Array.from(document.links)
      .filter(a => a.origin === location.origin && gallery.test(a.pathname) && !a.hash)
      .map(a => a.href)
  })
}

// An example link may wrap the artwork, sit over it, or just label it.
function findCards() {
  const links = new Map()
  for (const a of document.links) {
    if (a.origin !== location.origin || !/\/(components|blocks|examples|gallery|preview)\/[^/]/.test(a.pathname)) continue
    if (a.closest('header, nav, footer, aside')) continue
    let box = a
    while (box && (box.offsetWidth < 210 || box.offsetHeight < 120)) box = box.parentElement
    if (!box || box.offsetWidth > 900 || box.offsetHeight > 800) continue
    const preview = Array.from(box.children).find(child =>
      child.offsetWidth >= 210 && child.offsetHeight >= 120 && child.offsetHeight < box.offsetHeight)
    const crop = preview || box
    if (crop.offsetWidth / crop.offsetHeight > 3) continue
    links.set(a.href, crop)
  }
  if (!links.size) {
    for (const img of document.querySelectorAll('main img, main iframe')) {
      if (img.src && new URL(img.src).origin === location.origin &&
          img.offsetWidth >= 210 && img.offsetHeight >= 120 && img.offsetWidth <= 900) {
        links.set(img.src, img)
      }
    }
  }
  // A details link and a live preview can share a single card.
  const cards = new Map()
  for (const [href, crop] of links) {
    if (!cards.has(crop)) cards.set(crop, [])
    cards.get(crop).push(href)
  }
  return Array.from(cards, ([crop, hrefs], index) => {
    crop.dataset.wallCard = index
    return {hrefs, index}
  })
}

// Reject unloaded previews and flat placeholder gradients.
async function hasContent(png) {
  const canvas = createCanvas(160, 100)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(await loadImage(png), 0, 0, 160, 100)
  const pixels = ctx.getImageData(8, 5, 144, 90).data
  let edges = 0
  for (let i = 4; i < pixels.length; i += 4) {
    if (Math.abs(pixels[i] - pixels[i - 4]) > 24) edges++
  }
  return edges > 70
}

async function gallery(page, browser) {
  const start = page.url()
  const links = await galleryLinks(page)
  // Use the requested path to distinguish a homepage from a specific
  // collection, even when the site redirects / to a localized landing page.
  const homepage = new URL(url).pathname === '/'
  const candidates = new Set(homepage ? [...links, start] : [start, ...links])
  await logo(page)
  await mkdir('cards')
  let attempts = 0
  for (const href of candidates) {
    if (++attempts > 5) break
    try {
      await visit(page, href)
    } catch (error) {
      console.warn('Skipped', href, error.message.split('\n')[0])
      continue
    }
    await page.waitForLoadState('load', {timeout: 10000}).catch(() => {})
    await page.waitForTimeout(1000)
    const entries = await page.evaluate(findCards)
    console.log('Gallery:', page.url(), await page.title(), entries.length, 'candidates')
    const saved = entries.length ? await captureCards(page, entries) : []
    if (!saved.length) {
      for (const link of await galleryLinks(page)) candidates.add(link)
      continue
    }
    await page.close()
    if (mode !== 'wall') {
      const target = await demonstrate(browser, entries.flatMap(entry => entry.hrefs))
      const featured = saved.find(card => card.hrefs.includes(target))
      if (featured && saved.length > 1) await rm(featured.path)
    }
    return
  }
  throw Error('No visible component previews found for ' + start)
}

async function captureCards(page, entries) {
  // Floating feedback widgets and sticky navigation can cover a preview.
  await page.evaluate(() => {
    for (const node of document.querySelectorAll('body *')) {
      if (node.closest('[data-wall-card]') || node.querySelector('[data-wall-card]')) continue
      if (['fixed', 'sticky'].includes(getComputedStyle(node).position)) {
        node.style.setProperty('visibility', 'hidden', 'important')
      }
    }
  })
  const saved = []
  // Sample across the gallery so later categories appear alongside the first.
  const count = Math.min(entries.length, 40)
  for (let i = 0; i < count; i++) {
    const {index, hrefs} = entries[Math.floor(i * entries.length / count)]
    const card = page.locator('[data-wall-card="' + index + '"]')
    try {
      await card.evaluate(el => el.scrollIntoView({block: 'center', behavior: 'instant'}))
      for (const delay of [350, 900, 1600]) {
        await page.waitForTimeout(delay)
        const png = await card.screenshot({animations: 'disabled'})
        if (await hasContent(png)) {
          const path = 'cards/' + saved.length + '.png'
          await writeFile(path, png)
          saved.push({hrefs, path})
          break
        }
      }
    } catch (error) {
      console.warn('Skipped', hrefs[0], error.message.split('\n')[0])
    }
  }
  console.log('Captured', saved.length, 'cards')
  return saved
}

// Look for a plot inside a compact panel. Keep the heading and changing
// readouts in the crop, stopping before the surrounding docs and toolbars.
function findPlot() {
  const area = node => {
    const {width, height} = node.getBoundingClientRect()
    return width * height
  }
  const plots = Array.from(document.querySelectorAll('svg, canvas, [role="application"], [data-chart]'))
    .filter(node => {
      const {width, height} = node.getBoundingClientRect()
      return width >= 200 && height >= 80 && width < 1100 && height < 700 &&
        !node.closest('a, nav, footer, [inert]')
    })
    .sort((a, b) => area(b) - area(a))
  if (!plots.length) return
  const plot = plots[0]
  const bounds = plot.getBoundingClientRect()
  let crop = plot
  for (let parent = plot.parentElement; parent; parent = parent.parentElement) {
    const box = parent.getBoundingClientRect()
    if (box.width > bounds.width + 180 || box.height > bounds.height + 300 ||
        box.height > 780 || parent.querySelector('h1, pre, nav')) break
    if (box.width >= bounds.width && box.height >= bounds.height) crop = parent
    const rounded = parseFloat(getComputedStyle(parent).borderRadius) >= 10
    if (parent.matches('[data-slot="card"], article') || (rounded && box.height > bounds.height + 40)) break
  }
  crop.dataset.wallFocus = ''
  crop.scrollIntoView({block: 'center', behavior: 'instant'})
  const box = crop.getBoundingClientRect()
  const rect = plot.getBoundingClientRect()
  const point = (frame, fraction) => [
    frame, (rect.left - box.left + fraction * rect.width) / box.width,
    (rect.top - box.top + rect.height * 0.48) / box.height,
  ]
  return {
    selector: '[data-wall-focus]',
    padding: 0.04,
    points: [[0, 0.1, 0.92], point(28, 0.22), point(42, 0.22), point(112, 0.88),
      point(132, 0.88), point(160, 0.66), point(179, 0.66)],
  }
}

async function responds(page, focus) {
  const clip = await page.locator(focus.selector).boundingBox()
  async function sample([, x, y]) {
    await page.mouse.move(clip.x + x * clip.width, clip.y + y * clip.height)
    await page.waitForTimeout(350)
    const image = await loadImage(await page.screenshot({clip}))
    const canvas = createCanvas(320, 200)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, 320, 200)
    return ctx.getImageData(0, 0, 320, 200).data
  }
  // Compare two positions before adding the visible cursor.
  const left = await sample(focus.points[1])
  const right = await sample(focus.points[3])
  const back = await sample(focus.points[1])
  await page.mouse.move(0, 0)
  await page.waitForTimeout(400)
  let changes = 0
  for (let i = 0; i < left.length; i += 4) {
    if (Math.abs(left[i] - right[i]) > 24 && Math.abs(left[i] - back[i]) < 10) changes++
  }
  return changes > 50
}

async function demonstrate(browser, links) {
  const candidates = links.filter(href => /chart|graph|heatmap|trend|plot/i.test(new URL(href).pathname))
  await mkdir('demo')
  for (const href of [...new Set([...candidates, ...links])].slice(0, 6)) {
    const page = await capturePage(browser, theme)
    page.setDefaultTimeout(5000)
    try {
      console.log('Checking hover:', href)
      await page.clock.install()
      await visit(page, href)
      await page.waitForTimeout(2200)
      const focus = await page.evaluate(findPlot)
      if (!focus || !await responds(page, focus)) continue
      console.log('Recording:', href, await page.title())
      await captureDemo(page, focus, theme)
      return href
    } catch (error) {
      console.warn('Skipped', href, error.message.split('\n')[0])
      await rm('demo', {recursive: true, force: true})
      await mkdir('demo')
    } finally {
      await page.close()
    }
  }
  if (mode === 'focus') throw Error('No responsive chart found. Try wall mode or supply a demo clip.')
  return null
}

const browser = await chromium.launch()
try {
  const page = await capturePage(browser, theme)
  page.setDefaultTimeout(5000)
  await visit(page, url)
  await gallery(page, browser)
} finally {
  await browser.close()
}
