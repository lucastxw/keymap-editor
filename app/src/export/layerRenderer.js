import { getComputedParams, getKeyBoundingBox } from '../key-units'
import { hydrateTree } from '../Keyboard/Keys/util'

const EXPORT_PALETTES = {
  light: {
    background: '#ffffff',
    headerText: '#1e242c',
    headerSubtext: '#5c6674',
    divider: '#e3e7ee',
    badgeBg: '#3cb371',
    badgeText: '#ffffff',
    keyBg: '#f3f4f6',
    keyBorder: '#d2d6de',
    keyText: '#3b4252',
    behaviorText: '#6f7785'
  },
  dark: {
    background: '#181c23',
    headerText: '#edf1f7',
    headerSubtext: '#9aa5b5',
    divider: '#2f3644',
    badgeBg: '#3cb371',
    badgeText: '#ffffff',
    keyBg: '#272d38',
    keyBorder: '#3e4756',
    keyText: '#e2e8f0',
    behaviorText: '#9aa5b5'
  }
}

const FA_ICON_GLYPHS = {
  'volume-mute': '🔇',
  'volume-up': '🔊',
  'volume-down': '🔉'
}

/**
 * Compute the bounding box (in pixels) of a physical keyboard layout.
 * @param {Array} layout
 * @returns {{ minX: number, minY: number, maxX: number, maxY: number, width: number, height: number }}
 */
export function computeLayoutBounds (layout) {
  if (!layout || layout.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 }
  }

  const bounds = layout
    .map(key =>
      getKeyBoundingBox(
        { x: key.x, y: key.y },
        { u: key.u || key.w || 1, h: key.h || 1 },
        { x: key.rx, y: key.ry, a: key.r }
      )
    )
    .reduce(
      (acc, { min, max }) => ({
        minX: Math.min(acc.minX, min.x),
        minY: Math.min(acc.minY, min.y),
        maxX: Math.max(acc.maxX, max.x),
        maxY: Math.max(acc.maxY, max.y)
      }),
      { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
    )

  return {
    ...bounds,
    width: Math.max(0, bounds.maxX - bounds.minX),
    height: Math.max(0, bounds.maxY - bounds.minY)
  }
}

function formatNode (node) {
  if (!node) return ''
  const src = node.source
  let label = ''
  if (src?.faIcon && FA_ICON_GLYPHS[src.faIcon]) {
    label = FA_ICON_GLYPHS[src.faIcon]
  } else if (src?.symbol) {
    label = src.symbol
  } else if (src?.code !== undefined) {
    label = String(src.code)
  } else if (node.value !== undefined) {
    label = String(node.value)
  }

  if (node.params && node.params.length > 0) {
    const inner = node.params.map(formatNode).filter(Boolean).join(', ')
    if (inner) {
      return `${label}(${inner})`
    }
  }

  return label
}

/**
 * Format a parsed ZMK binding for keycap display, matching the web UI.
 * @param {{ value: string, params?: Array }} binding
 * @param {Object} sources
 * @returns {{ behaviorCode: string, primaryLines: string[], isTransparent: boolean, isNone: boolean }}
 */
export function formatBindingDisplay (binding, sources) {
  const safeBinding = binding || { value: '&none', params: [] }
  const behaviorCode = safeBinding.value || '&none'

  if (behaviorCode === '&trans') {
    return { behaviorCode, primaryLines: ['▽'], isTransparent: true, isNone: false }
  }
  if (behaviorCode === '&none') {
    return { behaviorCode, primaryLines: ['—'], isTransparent: false, isNone: true }
  }

  const hydrated = hydrateTree(behaviorCode, safeBinding.params || [], sources)
  const parts = hydrated.params.map(formatNode).filter(Boolean)

  if (parts.length === 0) {
    return {
      behaviorCode,
      primaryLines: [behaviorCode.replace(/^&/, '')],
      isTransparent: false,
      isNone: false
    }
  }

  return {
    behaviorCode,
    primaryLines: parts,
    isTransparent: false,
    isNone: false
  }
}

function drawRoundedRect (ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

/**
 * Render a single keyboard layer to an HTMLCanvasElement.
 */
export async function renderLayerToCanvas ({
  layout,
  bindings,
  layerIndex,
  layerName,
  sources,
  keyboardName = '',
  theme = 'light',
  scale = 2.5
}) {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }

  const palette = EXPORT_PALETTES[theme] || EXPORT_PALETTES.light
  const bounds = computeLayoutBounds(layout)
  const paddingX = 32
  const paddingBottom = 28
  const headerHeight = 64

  const logicalWidth = Math.max(440, bounds.width + paddingX * 2)
  const logicalHeight = headerHeight + bounds.height + paddingBottom + 12

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(logicalWidth * scale)
  canvas.height = Math.round(logicalHeight * scale)

  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  // Card background
  ctx.fillStyle = palette.background
  ctx.fillRect(0, 0, logicalWidth, logicalHeight)

  // Layer number badge (matches LayerSelector active pill)
  const badgeCenterX = paddingX + 16
  const badgeCenterY = 30
  ctx.beginPath()
  ctx.arc(badgeCenterX, badgeCenterY, 15, 0, Math.PI * 2)
  ctx.fillStyle = palette.badgeBg
  ctx.fill()

  ctx.fillStyle = palette.badgeText
  ctx.font = '700 15px Quicksand, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(layerIndex), badgeCenterX, badgeCenterY + 0.5)

  // Layer name
  const displayLayerName = layerName || `Layer ${layerIndex}`
  ctx.fillStyle = palette.headerText
  ctx.font = '700 20px Quicksand, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(displayLayerName, badgeCenterX + 26, badgeCenterY)

  // Right-aligned keyboard name + layer subtitle
  if (keyboardName) {
    ctx.fillStyle = palette.headerSubtext
    ctx.font = '600 12px Quicksand, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(keyboardName, logicalWidth - paddingX, badgeCenterY)
  }

  // Divider line
  ctx.strokeStyle = palette.divider
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(paddingX, headerHeight - 8)
  ctx.lineTo(logicalWidth - paddingX, headerHeight - 8)
  ctx.stroke()

  // Center keyboard horizontally below header
  const originX = (logicalWidth - bounds.width) / 2 - bounds.minX
  const originY = headerHeight + 8 - bounds.minY

  const normalizedBindings = layout.map((_, i) => bindings[i] || { value: '&none', params: [] })

  layout.forEach((key, i) => {
    const pos = { x: key.x, y: key.y }
    const size = { u: key.u || key.w || 1, h: key.h || 1 }
    const rot = { x: key.rx, y: key.ry, a: key.r }
    const { x, y, u, h, rx, ry, a } = getComputedParams(pos, size, rot)

    ctx.save()
    ctx.translate(originX + x, originY + y)
    if (a) {
      ctx.translate(rx, ry)
      ctx.rotate((a * Math.PI) / 180)
      ctx.translate(-rx, -ry)
    }

    // Keycap body
    drawRoundedRect(ctx, 0, 0, u, h, 6)
    ctx.fillStyle = palette.keyBg
    ctx.fill()
    ctx.lineWidth = 1
    ctx.strokeStyle = palette.keyBorder
    ctx.stroke()

    const display = formatBindingDisplay(normalizedBindings[i], sources)

    // Top-left behavior code (matching .behaviour-binding)
    ctx.fillStyle = palette.behaviorText
    ctx.globalAlpha = display.isNone ? 0.45 : 0.78
    ctx.font = '600 9px Quicksand, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(display.behaviorCode, 5, 3)

    // Center key label(s), auto-fitting font size so text never clips
    ctx.globalAlpha = display.isTransparent || display.isNone ? 0.5 : 1
    ctx.fillStyle = palette.keyText
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const lines = display.primaryLines
    const maxTextWidth = u - 10
    let fontSize = lines.length === 1 && lines[0].length <= 2 ? 18 : lines.length > 1 ? 11 : 13

    while (fontSize > 7) {
      ctx.font = `700 ${fontSize}px Quicksand, sans-serif`
      const widest = Math.max(...lines.map(line => ctx.measureText(line).width))
      if (widest <= maxTextWidth) break
      fontSize -= 1
    }

    const lineHeight = fontSize + 3
    const totalHeight = lines.length * lineHeight
    const startY = h / 2 + 5 - totalHeight / 2 + lineHeight / 2

    lines.forEach((line, lineIdx) => {
      ctx.fillText(line, u / 2, startY + lineIdx * lineHeight, maxTextWidth)
    })

    ctx.restore()
  })

  return {
    canvas,
    width: logicalWidth,
    height: logicalHeight
  }
}

/**
 * Render a single keyboard layer to a high-DPI PNG data URL.
 */
export async function renderLayerToImage (options) {
  const { canvas, width, height } = await renderLayerToCanvas(options)
  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
    layerIndex: options.layerIndex,
    layerName: options.layerName
  }
}
