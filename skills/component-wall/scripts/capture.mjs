import {mkdir, readFile, rm, writeFile} from 'node:fs/promises'
import {createCanvas, loadImage} from '@napi-rs/canvas'
import {chromium} from 'playwright'
import {fps, palettes} from './film.mjs'
import {readOptions} from './options.mjs'

export async function capturePage(browser, theme) {
  const page = await browser.newPage({
    viewport: {width: 1440, height: 1000}, deviceScaleFactor: 2, colorScheme: theme,
  })
  if (theme === 'dark') {
    // Apply common app theme conventions in the isolated capture context,
    // including embedded previews that ignore prefers-color-scheme.
    await page.addInitScript(() => {
      function setPreference(key) {
        try {
          localStorage.setItem(key, 'dark')
        } catch {
          // Sandboxed previews can disable storage.
        }
      }
      setPreference('theme')
      document.addEventListener('DOMContentLoaded', () => {
        // Some libraries read a namespaced preference again on hydration.
        for (const script of document.querySelectorAll('script[id*="theme" i]')) {
          const match = script.textContent.match(/localStorage\.getItem\(["']([\w-]+[:.-]theme)["']\)/)
          if (match) setPreference(match[1])
        }
        const root = document.documentElement
        root.classList.remove('light')
        root.classList.add('dark')
        root.dataset.theme = 'dark'
      }, {once: true})
    })
  }
  return page
}

function validatePath(points) {
  let last = -1
  for (const [frame, x, y, action] of points) {
    if (!Number.isInteger(frame) || frame <= last || ![x, y].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
      throw Error('Use increasing frame numbers and x, y fractions between 0 and 1')
    }
    if (![undefined, 'click', 'down', 'up'].includes(action)) throw Error('Unknown mouse action')
    last = frame
  }
  if (points[0]?.[0] !== 0 || last < fps - 1 || last >= 12 * fps) {
    throw Error('Start at frame 0 and end between frames 59 and 719')
  }
}

export async function captureDemo(page, {selector, points, padding = 0}, theme = 'light') {
  validatePath(points)
  const element = page.locator(selector)
  await element.scrollIntoViewIfNeeded()
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)))
  const box = await element.boundingBox()
  const viewport = page.viewportSize()
  if (!box || box.x < 0 || box.y < 0 || box.x + box.width > viewport.width || box.y + box.height > viewport.height) {
    throw Error('Fit the entire demo inside the viewport')
  }

  // A fixed crop keeps the surrounding wall still when the component changes size.
  async function saveFrame(frame) {
    const path = `demo/${frame}.png`
    if (!padding) return page.screenshot({clip: box, path})
    // Keep labels on the edges of an auto-detected plot inside the rounded tile.
    const shot = await loadImage(await page.screenshot({clip: box}))
    const margin = Math.round(shot.width * padding)
    const canvas = createCanvas(shot.width + 2 * margin, shot.height + 2 * margin)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = palettes[theme].surface
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(shot, margin, margin)
    await writeFile(path, await canvas.encode('png'))
  }
  // The approach holds this still, even when the first point clicks or hovers.
  await saveFrame(0)
  const pointer = await page.evaluateHandle(() => {
    const node = document.createElement('div')
    node.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647;filter:drop-shadow(0 1px 2px #0005)'
    node.innerHTML = '<svg width="16" height="20" viewBox="0 0 16 20"><path d="M1 1L14 13L8 13L5 19Z" fill="black" stroke="white" stroke-linejoin="round"/></svg>'
    document.body.append(node)
    return node
  })

  const time = n => Math.round(n * 1000 / fps)
  let segment = 1
  for (let frame = 0; frame <= points.at(-1)[0]; frame++) {
    if (frame > points[segment][0]) segment++
    const [start, x0, y0] = points[segment - 1]
    const [end, x1, y1, action] = points[segment]
    const t = (frame - start) / (end - start)
    const progress = t * t * (3 - 2 * t)
    const x = box.x + box.width * (x0 + (x1 - x0) * progress)
    const y = box.y + box.height * (y0 + (y1 - y0) * progress)
    await page.mouse.move(x, y)
    await pointer.evaluate((node, [x, y]) => {
      node.style.transform = `translate(${x}px, ${y}px)`
    }, [x, y])
    const event = frame === 0 ? points[0][3] : frame === end ? action : undefined
    if (event === 'click') await page.mouse.click(x, y)
    if (event === 'down') await page.mouse.down()
    if (event === 'up') await page.mouse.up()
    await page.clock.runFor(time(frame + 1) - time(frame))
    if (frame > 0) await saveFrame(frame)
  }
}

if (process.argv[1] === import.meta.filename) {
  const {theme, positionals} = readOptions()
  const {url, cards, focus} = JSON.parse(await readFile(positionals[0], 'utf8'))
  const browser = await chromium.launch()
  const created = []
  try {
    for (const dir of [cards?.length && 'cards', focus && 'demo'].filter(Boolean)) {
      await mkdir(dir)
      created.push(dir)
    }
    const page = await capturePage(browser, theme)
    if (focus) await page.clock.install()
    await page.goto(url)
    await page.evaluate(() => document.fonts.ready)
    if (cards?.length) {
      for (const [i, selector] of cards.entries()) {
        await page.locator(selector).screenshot({path: `cards/${i}.png`, animations: 'disabled'})
      }
    }
    if (focus) await captureDemo(page, focus, theme)
  } catch (error) {
    for (const dir of created) await rm(dir, {recursive: true, force: true})
    throw error
  } finally {
    await browser.close()
  }
}
