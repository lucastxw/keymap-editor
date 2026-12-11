import { jsPDF } from 'jspdf'
import { DEFAULT_SETTINGS } from '../settings'
import {
  EXPORT_PALETTES,
  renderCombinedLayersToImage,
  renderCombinedLayersToSvg,
  renderLayerToImage,
  renderLayerToSvg
} from './layerRenderer'

function slugify (name) {
  return String(name || 'keymap')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'keymap'
}

function triggerDownload (href, fileName) {
  const link = document.createElement('a')
  link.href = href
  link.download = fileName
  link.click()
}

const RASTER_MIME_TYPES = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp'
}

/**
 * Export selected keyboard layers as a full-bleed or A4 multi-page PDF.
 */
export async function exportLayersToPdf ({
  layout,
  keymap,
  sources,
  settings = DEFAULT_SETTINGS,
  keyboardName = 'ZMK Keyboard',
  selectedLayerIndices,
  theme = 'light',
  pageLayout = 'fit',
  scale = 2.5
}) {
  const indices = selectedLayerIndices?.length
    ? selectedLayerIndices
    : keymap.layers.map((_, i) => i)

  const palette = EXPORT_PALETTES[theme] || EXPORT_PALETTES.light

  const images = []
  for (const layerIndex of indices) {
    const img = await renderLayerToImage({
      layout,
      bindings: keymap.layers[layerIndex] || [],
      layerIndex,
      layerName: keymap.layer_names[layerIndex] || `Layer ${layerIndex}`,
      sources,
      settings,
      keyboardName,
      theme,
      transparent: false,
      scale
    })
    images.push(img)
  }

  let doc
  let pageCount = images.length

  if (pageLayout === 'fit') {
    const targetWidthMm = 260
    const first = images[0]
    const firstHeightMm = (first.height / first.width) * targetWidthMm

    doc = new jsPDF({
      orientation: targetWidthMm >= firstHeightMm ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [targetWidthMm, firstHeightMm]
    })

    images.forEach((img, i) => {
      const pageH = (img.height / img.width) * targetWidthMm
      if (i > 0) {
        doc.addPage([targetWidthMm, pageH], targetWidthMm >= pageH ? 'landscape' : 'portrait')
      }
      doc.setFillColor(palette.background)
      doc.rect(0, 0, targetWidthMm, pageH, 'F')
      doc.addImage(img.dataUrl, 'PNG', 0, 0, targetWidthMm, pageH, undefined, 'FAST')
    })
  } else {
    const layersPerPage = pageLayout === 'a4-2' ? 2 : 1
    doc = new jsPDF({
      orientation: layersPerPage === 1 ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4'
    })

    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    const marginX = 12
    const marginTop = 12
    const footerSpace = 12
    const usableWidth = pageWidth - marginX * 2
    const usableHeight = pageHeight - marginTop - footerSpace
    pageCount = Math.ceil(images.length / layersPerPage)

    for (let i = 0; i < images.length; i++) {
      const slot = i % layersPerPage
      if (i > 0 && slot === 0) {
        doc.addPage()
      }

      if (slot === 0) {
        doc.setFillColor(palette.background)
        doc.rect(0, 0, pageWidth, pageHeight, 'F')
      }

      const img = images[i]
      const slotGap = layersPerPage === 2 ? 8 : 0
      const slotHeight = (usableHeight - slotGap * (layersPerPage - 1)) / layersPerPage
      const slotTop = marginTop + slot * (slotHeight + slotGap)

      const fitScale = Math.min(usableWidth / img.width, slotHeight / img.height)
      const drawW = img.width * fitScale
      const drawH = img.height * fitScale
      const drawX = marginX + (usableWidth - drawW) / 2
      const drawY = slotTop + (slotHeight - drawH) / 2

      doc.addImage(img.dataUrl, 'PNG', drawX, drawY, drawW, drawH, undefined, 'FAST')

      if (layersPerPage === 2 && slot === 0 && i + 1 < images.length) {
        doc.setDrawColor(palette.divider)
        doc.setLineWidth(0.3)
        const dividerY = marginTop + slotHeight + slotGap / 2
        doc.line(marginX, dividerY, pageWidth - marginX, dividerY)
      }

      if (slot === layersPerPage - 1 || i === images.length - 1) {
        const currentPage = Math.floor(i / layersPerPage) + 1
        doc.setFontSize(8.5)
        doc.setTextColor(palette.headerSubtext)
        doc.text(
          `${keyboardName} • Page ${currentPage} of ${pageCount}`,
          pageWidth / 2,
          pageHeight - 5,
          { align: 'center' }
        )
      }
    }
  }

  const fileName = `${slugify(keyboardName)}-keymap-layers.pdf`
  doc.save(fileName)

  return {
    pageCount,
    layerCount: images.length,
    fileName
  }
}

/**
 * Export selected keyboard layers as PNG, JPEG, WebP, or SVG.
 */
export async function exportLayersAsImages ({
  layout,
  keymap,
  sources,
  settings = DEFAULT_SETTINGS,
  keyboardName = 'ZMK Keyboard',
  selectedLayerIndices,
  format = 'png',
  theme = 'light',
  transparent = false,
  combineIntoSingleImage = false,
  scale = 2.5
}) {
  const indices = selectedLayerIndices?.length
    ? selectedLayerIndices
    : keymap.layers.map((_, i) => i)

  const baseSlug = slugify(keyboardName)
  const ext = format === 'jpeg' ? 'jpg' : format

  if (format === 'svg') {
    if (combineIntoSingleImage && indices.length > 1) {
      const svg = renderCombinedLayersToSvg({
        layout,
        keymap,
        selectedLayerIndices: indices,
        sources,
        settings,
        keyboardName,
        theme,
        transparent
      })
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      triggerDownload(url, `${baseSlug}-all-layers.svg`)
      URL.revokeObjectURL(url)
      return { fileCount: 1 }
    }

    for (const layerIndex of indices) {
      const layerName = keymap.layer_names[layerIndex] || `Layer ${layerIndex}`
      const svg = renderLayerToSvg({
        layout,
        bindings: keymap.layers[layerIndex] || [],
        layerIndex,
        layerName,
        sources,
        settings,
        keyboardName,
        theme,
        transparent
      })
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      triggerDownload(url, `${baseSlug}-layer-${layerIndex}-${slugify(layerName)}.svg`)
      URL.revokeObjectURL(url)
    }
    return { fileCount: indices.length }
  }

  const mimeType = RASTER_MIME_TYPES[format] || 'image/png'

  if (combineIntoSingleImage && indices.length > 1) {
    const img = await renderCombinedLayersToImage({
      layout,
      keymap,
      selectedLayerIndices: indices,
      sources,
      settings,
      keyboardName,
      theme,
      transparent,
      scale,
      mimeType
    })
    triggerDownload(img.dataUrl, `${baseSlug}-all-layers.${ext}`)
    return { fileCount: 1 }
  }

  for (const layerIndex of indices) {
    const layerName = keymap.layer_names[layerIndex] || `Layer ${layerIndex}`
    const img = await renderLayerToImage({
      layout,
      bindings: keymap.layers[layerIndex] || [],
      layerIndex,
      layerName,
      sources,
      settings,
      keyboardName,
      theme,
      transparent,
      scale,
      mimeType
    })
    triggerDownload(img.dataUrl, `${baseSlug}-layer-${layerIndex}-${slugify(layerName)}.${ext}`)
  }

  return { fileCount: indices.length }
}
