import {createCanvas} from '@napi-rs/canvas'

export const width = 1920
export const height = 1080
export const fps = 60

const tileWidth = 220
const gap = 40
const pitch = tileWidth + gap
const centerX = width / 2
const centerY = height / 2
const targetX = centerX - 2 * pitch
const targetY = centerY + 60
const drift = 84 // pixels per second

function ease(progress) {
  const t = Math.max(0, Math.min(1, progress))
  return t * t * t * (t * (6 * t - 15) + 10)
}

function tile(image, x, y) {
  return {image, x, y, h: tileWidth * image.height / image.width}
}

// Fill the seven central columns before reusing cards at the edges.
// Extra columns on the left cover the pan to tall, lightly zoomed demos.
function layout(cards, target, travel) {
  const columns = [
    [-3, -145], [-2, 60], [-1, 120], [0, -34], [1, -126], [2, 72], [3, -58],
    [4, 106], [-4, -96], [-5, 100], [-6, -75],
  ]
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
  for (const [col, offset] of columns) {
    const x = centerX + col * pitch
    const middle = x === targetX && target ? target : take(x, centerY + offset)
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
  return tiles
}

function rounded(ctx, x, y, w, h, radius, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
}

function drawTile(ctx, image, x, y, h, scale) {
  const w = tileWidth * scale
  const inset = 11 * scale
  const left = x - w / 2
  const top = y - h / 2
  if (top > height + inset || top + h < -inset || left > width + inset || left + w < -inset) return
  ctx.save()
  rounded(ctx, left - inset, top - inset, w + 2 * inset, h + 2 * inset, 26 * scale, '#e9e9e6')
  rounded(ctx, left, top, w, h, 15 * scale, '#fff')
  ctx.clip()
  const imageWidth = Math.min(w, h * image.width / image.height)
  ctx.drawImage(image, x - imageWidth / 2, top, imageWidth, h)
  ctx.restore()
}

function logoLayer(logo) {
  const layer = createCanvas(640, 640)
  const ctx = layer.getContext('2d')
  const fade = ctx.createRadialGradient(320, 320, 75, 320, 320, 320)
  fade.addColorStop(0, 'rgba(243,243,240,0.98)')
  fade.addColorStop(0.45, 'rgba(243,243,240,0.78)')
  fade.addColorStop(1, 'rgba(243,243,240,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 640, 640)
  const scale = Math.min(320 / logo.width, 156 / logo.height)
  const w = logo.width * scale
  const h = logo.height * scale
  ctx.shadowColor = 'rgba(0,0,0,0.23)'
  ctx.shadowBlur = 32
  ctx.shadowOffsetY = 16
  ctx.drawImage(logo, 320 - w / 2, 320 - h / 2, w, h)
  return layer
}

export function createFilm(logo, cards, demo, demoFrames) {
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext('2d')
  const overlay = logoLayer(logo)
  const start = 3 * fps
  const end = start + demoFrames
  const length = demo ? end + 3 * fps : 8 * fps
  const target = demo && tile(demo, targetX, targetY)
  // Fit tall panels inside the tile with white side margins and room to zoom.
  if (target) target.h = Math.min(target.h, 2 * tileWidth)
  const tiles = layout(cards, target, demo ? 90 : drift * length / fps)
  const zoom = target ? Math.min(740 / tileWidth, 810 / target.h) : 1

  function draw(frame, current) {
    const seconds = frame / fps
    const focus = demo ? ease((frame - start + 72) / 72) * ease((end + 78 - frame) / 66) : 0
    const scale = 1 + (zoom - 1) * focus
    const scroll = demo
      ? 90 * (ease((frame - end) / start) - ease((start - frame) / start))
      : drift * seconds
    ctx.fillStyle = '#f3f3f0'
    ctx.fillRect(0, 0, width, height)
    for (const card of tiles) {
      // Interpolate the target in screen space so it never swings past center.
      const x = centerX + (targetX - centerX) * (1 - focus) + (card.x - targetX) * scale
      const y = centerY + (targetY - centerY) * (1 - focus) + (card.y - targetY) * scale - scroll
      drawTile(ctx, card.image === demo ? current : card.image, x, y, card.h * scale, scale)
    }
    ctx.globalAlpha = ease(seconds / 0.6) * (1 - ease(focus * 4))
    ctx.drawImage(overlay, centerX - 320, centerY - 320)
    ctx.globalAlpha = 1
    return canvas.data()
  }
  return {length, start, end, draw}
}
