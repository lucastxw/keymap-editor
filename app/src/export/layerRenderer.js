import { getComputedParams, getKeyBoundingBox } from '../key-units'
import { hydrateTree } from '../Keyboard/Keys/util'
import { DEFAULT_SETTINGS } from '../settings'
import {
  detectModifierChord,
  formatHydratedNode,
  formatModifierPrefix,
  isHoldTapBehavior,
  shouldShowBehaviorBadge,
  unwrapModifierChain
} from '../zmk/displayFormat'

export const EXPORT_PALETTES = {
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
  'volume-mute': 'MUTE',
  'volume-up': 'VOL+',
  'volume-down': 'VOL-'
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

/**
 * Format a parsed ZMK binding for keycap display, matching the web UI and user settings.
 * @param {{ value: string, params?: Array }} binding
 * @param {Object} sources
 * @param {Object} [settings]
 * @returns {{ behaviorCode: string, showBehaviorBadge: boolean, primaryLines: string[], isTransparent: boolean, isNone: boolean }}
 */
export function formatBindingDisplay (binding, sources, settings = DEFAULT_SETTINGS) {
  const safeBinding = binding || { value: '&none', params: [] }
  const behaviorCode = safeBinding.value || '&none'
  const showBehaviorBadge = shouldShowBehaviorBadge(behaviorCode, settings)
  const isRaw = settings?.displayMode === 'raw'

  if (behaviorCode === '&trans') {
    return {
      behaviorCode,
      showBehaviorBadge,
      primaryLines: [isRaw ? 'trans' : '▽'],
      isTransparent: true,
      isNone: false
    }
  }
  if (behaviorCode === '&none') {
    return {
      behaviorCode,
      showBehaviorBadge,
      primaryLines: [isRaw ? 'none' : '—'],
      isTransparent: false,
      isNone: true
    }
  }

  const hydrated = hydrateTree(behaviorCode, safeBinding.params || [], sources)
  const behaviourParams = hydrated.source?.params || []

  if (!isRaw && hydrated.params.length === 1) {
    const singleNode = hydrated.params[0]
    const { modNodes, innerNode } = unwrapModifierChain(singleNode)
    if (modNodes.length > 0 && innerNode) {
      const chordInfo = settings?.compactModChords
        ? detectModifierChord(singleNode)
        : { chord: null, innerNode }
      const prefix = chordInfo.chord || formatModifierPrefix(modNodes, settings)
      const baseText = formatHydratedNode(chordInfo.chord ? chordInfo.innerNode : innerNode, 'code', settings)
      const primaryLines = [prefix, baseText].filter(Boolean)
      return {
        behaviorCode,
        showBehaviorBadge,
        primaryLines: primaryLines.length ? primaryLines : [behaviorCode.replace(/^&/, '')],
        hasSecondaryTop: primaryLines.length === 2,
        isTransparent: false,
        isNone: false
      }
    }
  }

  const parts = hydrated.params
    .map((node, idx) => formatHydratedNode(node, behaviourParams[idx] || 'code', settings))
    .filter(Boolean)

  if (parts.length === 0) {
    return {
      behaviorCode,
      showBehaviorBadge,
      primaryLines: [behaviorCode.replace(/^&/, '')],
      hasSecondaryTop: false,
      isTransparent: false,
      isNone: false
    }
  }

  return {
    behaviorCode,
    showBehaviorBadge,
    primaryLines: parts,
    hasSecondaryTop: !isRaw && isHoldTapBehavior(behaviorCode, parts.length),
    isTransparent: false,
    isNone: false
  }
}

function getLayerMetrics (layout) {
  const bounds = computeLayoutBounds(layout)
  const paddingX = 32
  const paddingBottom = 28
  const headerHeight = 64

  const logicalWidth = Math.max(440, bounds.width + paddingX * 2)
  const logicalHeight = headerHeight + bounds.height + paddingBottom + 12

  return {
    bounds,
    paddingX,
    paddingBottom,
    headerHeight,
    logicalWidth,
    logicalHeight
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

function drawLayerAtOffset (ctx, {
  layout,
  bindings,
  layerIndex,
  layerName,
  sources,
  settings = DEFAULT_SETTINGS,
  keyboardName = '',
  palette,
  metrics,
  offsetY = 0
}) {
  const { bounds, paddingX, headerHeight, logicalWidth } = metrics

  ctx.save()
  ctx.translate(0, offsetY)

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

  // Right-aligned keyboard name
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

    const display = formatBindingDisplay(normalizedBindings[i], sources, settings)

    // Top-left behavior code (clamped inside keycap width)
    if (display.showBehaviorBadge) {
      ctx.fillStyle = palette.behaviorText
      ctx.globalAlpha = display.isNone ? 0.45 : 0.78
      ctx.font = '600 9px Quicksand, sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillText(display.behaviorCode, 5, 3, Math.max(10, u - 10))
    }

    // Center key label(s), auto-fitting font size
    ctx.globalAlpha = display.isTransparent || display.isNone ? 0.5 : 1
    ctx.fillStyle = palette.keyText
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const lines = display.primaryLines
    const maxTextWidth = Math.max(12, u - 14)
    let fontSize = lines.length === 1 && lines[0].length <= 2 ? 17 : lines.length > 1 ? 10.5 : 12.5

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
      const y = startY + lineIdx * lineHeight
      if (display.hasSecondaryTop && lines.length === 2 && lineIdx === 0) {
        const pillFontSize = Math.max(6.5, fontSize * 0.78)
        ctx.font = `600 ${pillFontSize}px Quicksand, sans-serif`
        const textWidth = Math.min(maxTextWidth - 6, ctx.measureText(line).width)
        const pillW = Math.min(maxTextWidth, textWidth + 8)
        const pillH = pillFontSize + 4
        drawRoundedRect(ctx, u / 2 - pillW / 2, y - pillH / 2, pillW, pillH, 3)
        ctx.fillStyle = 'rgba(128, 128, 128, 0.16)'
        ctx.fill()
        ctx.lineWidth = 0.75
        ctx.strokeStyle = 'rgba(128, 128, 128, 0.30)'
        ctx.stroke()
        ctx.fillStyle = palette.keyText
        ctx.fillText(line, u / 2, y, maxTextWidth - 4)
        return
      }
      ctx.font = `700 ${fontSize}px Quicksand, sans-serif`
      ctx.fillStyle = palette.keyText
      ctx.fillText(line, u / 2, y, maxTextWidth)
    })

    ctx.restore()
  })

  ctx.restore()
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
  settings = DEFAULT_SETTINGS,
  keyboardName = '',
  theme = 'light',
  transparent = false,
  scale = 2.5
}) {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }

  const palette = EXPORT_PALETTES[theme] || EXPORT_PALETTES.light
  const metrics = getLayerMetrics(layout)
  const { logicalWidth, logicalHeight } = metrics

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(logicalWidth * scale)
  canvas.height = Math.round(logicalHeight * scale)

  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  if (!transparent) {
    ctx.fillStyle = palette.background
    ctx.fillRect(0, 0, logicalWidth, logicalHeight)
  }

  drawLayerAtOffset(ctx, {
    layout,
    bindings,
    layerIndex,
    layerName,
    sources,
    settings,
    keyboardName,
    palette,
    metrics,
    offsetY: 0
  })

  return {
    canvas,
    width: logicalWidth,
    height: logicalHeight
  }
}

/**
 * Render a single keyboard layer to a raster data URL (PNG, JPEG, or WebP).
 */
export async function renderLayerToImage (options) {
  const { mimeType = 'image/png', quality = 0.95, transparent = false } = options
  const effectiveTransparent = mimeType === 'image/jpeg' ? false : transparent

  const { canvas, width, height } = await renderLayerToCanvas({
    ...options,
    transparent: effectiveTransparent
  })

  return {
    dataUrl: canvas.toDataURL(mimeType, quality),
    width,
    height,
    layerIndex: options.layerIndex,
    layerName: options.layerName
  }
}

/**
 * Render multiple selected layers stacked vertically into one combined raster image.
 */
export async function renderCombinedLayersToImage ({
  layout,
  keymap,
  selectedLayerIndices,
  sources,
  settings = DEFAULT_SETTINGS,
  keyboardName = '',
  theme = 'light',
  transparent = false,
  scale = 2.5,
  mimeType = 'image/png',
  quality = 0.95
}) {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }

  const indices = selectedLayerIndices?.length
    ? selectedLayerIndices
    : keymap.layers.map((_, i) => i)

  const palette = EXPORT_PALETTES[theme] || EXPORT_PALETTES.light
  const metrics = getLayerMetrics(layout)
  const layerGap = 16
  const totalWidth = metrics.logicalWidth
  const totalHeight = metrics.logicalHeight * indices.length + layerGap * Math.max(0, indices.length - 1)

  const effectiveTransparent = mimeType === 'image/jpeg' ? false : transparent

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(totalWidth * scale)
  canvas.height = Math.round(totalHeight * scale)

  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  if (!effectiveTransparent) {
    ctx.fillStyle = palette.background
    ctx.fillRect(0, 0, totalWidth, totalHeight)
  }

  indices.forEach((layerIndex, idx) => {
    const offsetY = idx * (metrics.logicalHeight + layerGap)
    drawLayerAtOffset(ctx, {
      layout,
      bindings: keymap.layers[layerIndex] || [],
      layerIndex,
      layerName: keymap.layer_names[layerIndex] || `Layer ${layerIndex}`,
      sources,
      settings,
      keyboardName,
      palette,
      metrics,
      offsetY
    })
  })

  return {
    dataUrl: canvas.toDataURL(mimeType, quality),
    width: totalWidth,
    height: totalHeight
  }
}

function escapeXml (str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buildLayerSvgGroup ({
  layout,
  bindings,
  layerIndex,
  layerName,
  sources,
  settings = DEFAULT_SETTINGS,
  keyboardName = '',
  palette,
  metrics,
  offsetY = 0
}) {
  const { bounds, paddingX, headerHeight, logicalWidth } = metrics
  const badgeCenterX = paddingX + 16
  const badgeCenterY = 30
  const displayLayerName = layerName || `Layer ${layerIndex}`
  const originX = (logicalWidth - bounds.width) / 2 - bounds.minX
  const originY = headerHeight + 8 - bounds.minY
  const normalizedBindings = layout.map((_, i) => bindings[i] || { value: '&none', params: [] })

  const keysMarkup = layout.map((key, i) => {
    const pos = { x: key.x, y: key.y }
    const size = { u: key.u || key.w || 1, h: key.h || 1 }
    const rot = { x: key.rx, y: key.ry, a: key.r }
    const { x, y, u, h, rx, ry, a } = getComputedParams(pos, size, rot)
    const display = formatBindingDisplay(normalizedBindings[i], sources, settings)

    const transform = a
      ? `translate(${(originX + x).toFixed(2)}, ${(originY + y).toFixed(2)}) rotate(${a} ${rx.toFixed(2)} ${ry.toFixed(2)})`
      : `translate(${(originX + x).toFixed(2)}, ${(originY + y).toFixed(2)})`

    const lines = display.primaryLines
    const fontSize = lines.length === 1 && lines[0].length <= 2 ? 18 : lines.length > 1 ? 10.5 : 12
    const lineHeight = fontSize + 3
    const totalTextHeight = lines.length * lineHeight
    const startY = h / 2 + 5 - totalTextHeight / 2 + lineHeight / 2

    const labelOpacity = display.isTransparent || display.isNone ? '0.5' : '1'
    const behaviorOpacity = display.isNone ? '0.45' : '0.78'
    const behaviorFontSize = display.behaviorCode.length > 9 ? 6.5 : display.behaviorCode.length > 7 ? 7.5 : 9

    const textLines = lines.map((line, lineIdx) => {
      const yPos = startY + lineIdx * lineHeight
      if (display.hasSecondaryTop && lines.length === 2 && lineIdx === 0) {
        const pillFontSize = Math.max(6.5, fontSize * 0.78)
        const pillW = Math.min(maxTextWidth, Math.max(16, line.length * pillFontSize * 0.62 + 8))
        const pillH = pillFontSize + 4
        const pillX = (u / 2 - pillW / 2).toFixed(2)
        const pillY = (yPos - pillH / 2).toFixed(2)
        return `<rect x="${pillX}" y="${pillY}" width="${pillW.toFixed(2)}" height="${pillH.toFixed(2)}" rx="3" ry="3" fill="rgba(128, 128, 128, 0.16)" stroke="rgba(128, 128, 128, 0.30)" stroke-width="0.75" /><text x="${(u / 2).toFixed(2)}" y="${yPos.toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-size="${pillFontSize.toFixed(1)}" font-weight="600" fill="${palette.keyText}" opacity="${labelOpacity}">${escapeXml(line)}</text>`
      }
      return `<text x="${(u / 2).toFixed(2)}" y="${yPos.toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-size="${fontSize}" font-weight="700" fill="${palette.keyText}" opacity="${labelOpacity}">${escapeXml(line)}</text>`
    }).join('')

    return `<g transform="${transform}">
      <rect x="0" y="0" width="${u.toFixed(2)}" height="${h.toFixed(2)}" rx="6" ry="6" fill="${palette.keyBg}" stroke="${palette.keyBorder}" stroke-width="1" />
      ${display.showBehaviorBadge ? `<text x="5" y="10" font-size="${behaviorFontSize}" font-weight="600" fill="${palette.behaviorText}" opacity="${behaviorOpacity}">${escapeXml(display.behaviorCode)}</text>` : ''}
      ${textLines}
    </g>`
  }).join('\n    ')

  return `<g transform="translate(0, ${offsetY})">
    <circle cx="${badgeCenterX}" cy="${badgeCenterY}" r="15" fill="${palette.badgeBg}" />
    <text x="${badgeCenterX}" y="${badgeCenterY + 0.5}" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700" fill="${palette.badgeText}">${escapeXml(layerIndex)}</text>
    <text x="${badgeCenterX + 26}" y="${badgeCenterY}" text-anchor="start" dominant-baseline="central" font-size="20" font-weight="700" fill="${palette.headerText}">${escapeXml(displayLayerName)}</text>
    ${keyboardName ? `<text x="${logicalWidth - paddingX}" y="${badgeCenterY}" text-anchor="end" dominant-baseline="central" font-size="12" font-weight="600" fill="${palette.headerSubtext}">${escapeXml(keyboardName)}</text>` : ''}
    <line x1="${paddingX}" y1="${headerHeight - 8}" x2="${logicalWidth - paddingX}" y2="${headerHeight - 8}" stroke="${palette.divider}" stroke-width="1" />
    ${keysMarkup}
  </g>`
}

/**
 * Render a single keyboard layer as a self-contained vector SVG string.
 */
export function renderLayerToSvg ({
  layout,
  bindings,
  layerIndex,
  layerName,
  sources,
  settings = DEFAULT_SETTINGS,
  keyboardName = '',
  theme = 'light',
  transparent = false
}) {
  const palette = EXPORT_PALETTES[theme] || EXPORT_PALETTES.light
  const metrics = getLayerMetrics(layout)
  const { logicalWidth, logicalHeight } = metrics

  const bgRect = transparent
    ? ''
    : `<rect x="0" y="0" width="${logicalWidth}" height="${logicalHeight}" fill="${palette.background}" />`

  const group = buildLayerSvgGroup({
    layout,
    bindings,
    layerIndex,
    layerName,
    sources,
    settings,
    keyboardName,
    palette,
    metrics,
    offsetY: 0
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${logicalWidth}" height="${logicalHeight}" viewBox="0 0 ${logicalWidth} ${logicalHeight}" font-family="Quicksand, sans-serif">
  ${bgRect}
  ${group}
</svg>`
}

/**
 * Render multiple layers stacked vertically into one combined vector SVG string.
 */
export function renderCombinedLayersToSvg ({
  layout,
  keymap,
  selectedLayerIndices,
  sources,
  settings = DEFAULT_SETTINGS,
  keyboardName = '',
  theme = 'light',
  transparent = false
}) {
  const indices = selectedLayerIndices?.length
    ? selectedLayerIndices
    : keymap.layers.map((_, i) => i)

  const palette = EXPORT_PALETTES[theme] || EXPORT_PALETTES.light
  const metrics = getLayerMetrics(layout)
  const layerGap = 16
  const totalWidth = metrics.logicalWidth
  const totalHeight = metrics.logicalHeight * indices.length + layerGap * Math.max(0, indices.length - 1)

  const bgRect = transparent
    ? ''
    : `<rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" fill="${palette.background}" />`

  const groups = indices.map((layerIndex, idx) =>
    buildLayerSvgGroup({
      layout,
      bindings: keymap.layers[layerIndex] || [],
      layerIndex,
      layerName: keymap.layer_names[layerIndex] || `Layer ${layerIndex}`,
      sources,
      settings,
      keyboardName,
      palette,
      metrics,
      offsetY: idx * (metrics.logicalHeight + layerGap)
    })
  ).join('\n  ')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}" font-family="Quicksand, sans-serif">
  ${bgRect}
  ${groups}
</svg>`
}
