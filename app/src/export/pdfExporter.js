import { jsPDF } from 'jspdf'
import { renderLayerToImage } from './layerRenderer'

function slugify (name) {
  return String(name || 'keymap')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'keymap'
}

/**
 * Export selected keyboard layers as crisp PNG images embedded into a multi-page PDF.
 */
export async function exportLayersToPdf ({
  layout,
  keymap,
  sources,
  keyboardName = 'ZMK Keyboard',
  selectedLayerIndices,
  theme = 'light',
  layersPerPage = 1
}) {
  const indices = selectedLayerIndices && selectedLayerIndices.length > 0
    ? selectedLayerIndices
    : keymap.layers.map((_, i) => i)

  const images = []
  for (const layerIndex of indices) {
    const img = await renderLayerToImage({
      layout,
      bindings: keymap.layers[layerIndex] || [],
      layerIndex,
      layerName: keymap.layer_names[layerIndex] || `Layer ${layerIndex}`,
      sources,
      keyboardName,
      theme,
      scale: 2.5
    })
    images.push(img)
  }

  const isOnePerPage = layersPerPage === 1
  const doc = new jsPDF({
    orientation: isOnePerPage ? 'landscape' : 'portrait',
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

  const pageCount = Math.ceil(images.length / layersPerPage)

  for (let i = 0; i < images.length; i++) {
    const slot = i % layersPerPage
    if (i > 0 && slot === 0) {
      doc.addPage()
    }

    const img = images[i]
    const slotGap = layersPerPage === 2 ? 8 : 0
    const slotHeight = (usableHeight - slotGap * (layersPerPage - 1)) / layersPerPage
    const slotTop = marginTop + slot * (slotHeight + slotGap)

    const scale = Math.min(usableWidth / img.width, slotHeight / img.height)
    const drawW = img.width * scale
    const drawH = img.height * scale
    const drawX = marginX + (usableWidth - drawW) / 2
    const drawY = slotTop + (slotHeight - drawH) / 2

    doc.addImage(img.dataUrl, 'PNG', drawX, drawY, drawW, drawH, undefined, 'FAST')

    if (layersPerPage === 2 && slot === 0 && i + 1 < images.length) {
      doc.setDrawColor(220, 224, 230)
      doc.setLineWidth(0.3)
      const dividerY = marginTop + slotHeight + slotGap / 2
      doc.line(marginX, dividerY, pageWidth - marginX, dividerY)
    }

    // Add footer once per page
    if (slot === layersPerPage - 1 || i === images.length - 1) {
      const currentPage = Math.floor(i / layersPerPage) + 1
      doc.setFontSize(8.5)
      doc.setTextColor(130, 138, 150)
      doc.text(
        `${keyboardName} • Page ${currentPage} of ${pageCount}`,
        pageWidth / 2,
        pageHeight - 5,
        { align: 'center' }
      )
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
 * Download a single layer image as PNG.
 */
export async function exportSingleLayerPng ({
  layout,
  keymap,
  sources,
  keyboardName = 'ZMK Keyboard',
  layerIndex,
  theme = 'light'
}) {
  const layerName = keymap.layer_names[layerIndex] || `Layer ${layerIndex}`
  const img = await renderLayerToImage({
    layout,
    bindings: keymap.layers[layerIndex] || [],
    layerIndex,
    layerName,
    sources,
    keyboardName,
    theme,
    scale: 2.5
  })

  const link = document.createElement('a')
  link.href = img.dataUrl
  link.download = `${slugify(keyboardName)}-layer-${layerIndex}-${slugify(layerName)}.png`
  link.click()
}
