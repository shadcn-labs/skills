import {createCanvas} from '@napi-rs/canvas'

export const width = 1920
export const height = 1080
export const fps = 60

export const palettes = {
  light: {background: '#f3f3f0', frame: '#e9e9e6', surface: '#ffffff', ink: '#111111'},
  // Bencho dark: --canvas-bg, --surface-2, --surface and --ink.
  dark: {background: '#0a0a0a', frame: '#181818', surface: '#0f0f0f', ink: '#ffffff'},
}

const centerX = width / 2
const centerY = height / 2
const targetY = centerY + 60
const drift = 84 // pixels per second

function ease(progress) {
  const t = Math.max(0, Math.min(1, progress))
  return t * t * t * (t * (6 * t - 15) + 10)
}

function layout(cards, demo, travel, columns) {
  const pitch = width / columns
  const gap = Math.min(40, pitch * 40 / 260)
  const tileWidth = pitch - gap
  const targetColumn = Math.floor((columns - 1) / 2)
  const targetX = (targetColumn + 0.5) * pitch
  function tile(image, x, y) {
    return {image, x, y, w: tileWidth, h: tileWidth * image.height / image.width}
  }

  const target = demo && tile(demo, targetX, targetY)
  let zoom = 1
  if (target) {
    // Reserve a 25% push even for a single wide column. Fit the full
    // interaction inside the frame with side margins when needed.
    const minZoom = 1.25
    const maxWidth = Math.min(tileWidth, (width - 120) / minZoom)
    target.h = Math.min(maxWidth * demo.height / demo.width, 2 * tileWidth, 810 / minZoom)
    zoom = Math.max(minZoom, Math.min(740 / tileWidth, 810 / target.h))
  }
  const offsets = [-145, 60, 120, -34, -126, 72, -58, 106, -96, 100, -75]
  const tiles = []
  // When the set runs out, reuse the screenshot furthest from this slot.
  const last = new Map()
  function take(x, y) {
    let bestDistance = -1
    let best
    for (const image of cards) {
      const previous = last.get(image)
      const distance = previous ? Math.hypot(x - previous.x, y - previous.y) : Infinity
      if (distance > bestDistance) {
        best = image
        bestDistance = distance
      }
    }
    last.set(best, {x, y})
    return tile(best, x, y)
  }
  // For even counts the target pans right by half a column. Fill the
  // exposed strip with one extra column outside the initial frame.
  const extra = demo && columns % 2 === 0 ? 1 : 0
  for (let i = 0; i < columns + extra; i++) {
    const col = i === columns ? -1 : i
    const x = (col + 0.5) * pitch
    const offset = offsets[i % offsets.length]
    const middle = col === targetColumn && target ? target : take(x, centerY + offset)
    tiles.push(middle)
    let top = middle.y - middle.h / 2
    let bottom = middle.y + middle.h / 2
    while (top > (target ? -travel : 0)) {
      const above = take(x, top - gap)
      above.y = top - gap - above.h / 2
      top = above.y - above.h / 2
      tiles.push(above)
    }
    while (bottom < height + travel) {
      const below = take(x, bottom + gap)
      below.y = bottom + gap + below.h / 2
      bottom = below.y + below.h / 2
      tiles.push(below)
    }
  }
  return {tiles, targetX, zoom}
}

function rounded(ctx, x, y, w, h, radius, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
}

function drawTile(ctx, image, x, y, w, h, scale, palette) {
  const frameScale = Math.min(scale, w / 220)
  const inset = 11 * frameScale
  const left = x - w / 2
  const top = y - h / 2
  if (top > height + inset || top + h < -inset || left > width + inset || left + w < -inset) return
  ctx.save()
  rounded(ctx, left - inset, top - inset, w + 2 * inset, h + 2 * inset, 26 * frameScale, palette.frame)
  rounded(ctx, left, top, w, h, 15 * frameScale, palette.surface)
  ctx.clip()
  const imageWidth = Math.min(w, h * image.width / image.height)
  ctx.drawImage(image, x - imageWidth / 2, top, imageWidth, h)
  ctx.restore()
}

// Some sites provide only a dark monochrome mark on transparency.
function darkModeLogo(logo) {
  const layer = createCanvas(logo.width, logo.height)
  const ctx = layer.getContext('2d')
  ctx.drawImage(logo, 0, 0)
  const {data} = ctx.getImageData(0, 0, logo.width, logo.height)
  let transparent = false
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) {
      transparent = true
      continue
    }
    const max = Math.max(data[i], data[i + 1], data[i + 2])
    const min = Math.min(data[i], data[i + 1], data[i + 2])
    if (max > 110 || max - min > 24) return logo
  }
  if (!transparent) return logo
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = palettes.dark.ink
  ctx.fillRect(0, 0, logo.width, logo.height)
  return layer
}

function logoLayer(logo, palette) {
  const wide = logo.width > 2 * logo.height
  const layer = createCanvas(wide ? 960 : 640, 640)
  const ctx = layer.getContext('2d')
  ctx.save()
  ctx.scale(layer.width / 640, 1)
  const fade = ctx.createRadialGradient(320, 320, 75, 320, 320, 320)
  fade.addColorStop(0, palette.background + 'fa')
  fade.addColorStop(0.45, palette.background + 'c7')
  fade.addColorStop(1, palette.background + '00')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 640, 640)
  ctx.restore()
  const scale = Math.min((wide ? 440 : 320) / logo.width, 156 / logo.height)
  const w = logo.width * scale
  const h = logo.height * scale
  ctx.shadowColor = 'rgba(0,0,0,0.23)'
  ctx.shadowBlur = 32
  ctx.shadowOffsetY = 16
  ctx.drawImage(logo, (layer.width - w) / 2, (layer.height - h) / 2, w, h)
  return layer
}

export function createFilm(logo, cards, demo, demoFrames, columns = 4, theme = 'light') {
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext('2d')
  const palette = palettes[theme]
  const overlay = logoLayer(theme === 'dark' ? darkModeLogo(logo) : logo, palette)
  const start = 3 * fps
  const end = start + demoFrames
  const length = demo ? end + 3 * fps : 8 * fps
  const {tiles, targetX, zoom} = layout(cards, demo, demo ? 90 : drift * length / fps, columns)

  function draw(frame, current) {
    const seconds = frame / fps
    const focus = demo ? ease((frame - start + 72) / 72) * ease((end + 78 - frame) / 66) : 0
    const scale = 1 + (zoom - 1) * focus
    const scroll = demo
      ? 90 * (ease((frame - end) / start) - ease((start - frame) / start))
      : drift * seconds
    ctx.fillStyle = palette.background
    ctx.fillRect(0, 0, width, height)
    for (const card of tiles) {
      // Interpolate the target in screen space so it never swings past center.
      const x = centerX + (targetX - centerX) * (1 - focus) + (card.x - targetX) * scale
      const y = centerY + (targetY - centerY) * (1 - focus) + (card.y - targetY) * scale - scroll
      drawTile(ctx, card.image === demo ? current : card.image, x, y, card.w * scale, card.h * scale, scale, palette)
    }
    ctx.globalAlpha = ease(seconds / 0.6) * (1 - ease(focus * 4))
    ctx.drawImage(overlay, centerX - overlay.width / 2, centerY - overlay.height / 2)
    ctx.globalAlpha = 1
    return canvas.data()
  }
  return {length, start, end, draw}
}
