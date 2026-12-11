import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'

import Modal from '../Common/Modal'
import { renderLayerToImage } from './layerRenderer'
import { exportLayersToPdf, exportSingleLayerPng } from './pdfExporter'

export default function ExportPdfModal ({
  layout,
  keymap,
  sources,
  keyboardName,
  activeLayer = 0,
  onClose
}) {
  const [selectedLayers, setSelectedLayers] = useState(() =>
    keymap.layers.map((_, i) => i)
  )
  const [theme, setTheme] = useState('light')
  const [layersPerPage, setLayersPerPage] = useState(1)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState(null)

  const previewLayerIndex = selectedLayers.includes(activeLayer)
    ? activeLayer
    : (selectedLayers[0] ?? activeLayer)

  useEffect(() => {
    let cancelled = false
    if (!layout || !keymap?.layers?.length) return

    renderLayerToImage({
      layout,
      bindings: keymap.layers[previewLayerIndex] || [],
      layerIndex: previewLayerIndex,
      layerName: keymap.layer_names[previewLayerIndex] || `Layer ${previewLayerIndex}`,
      sources,
      keyboardName,
      theme,
      scale: 1.5
    })
      .then(img => {
        if (!cancelled) setPreviewUrl(img.dataUrl)
      })
      .catch(err => {
        if (!cancelled) setError(err.message)
      })

    return () => {
      cancelled = true
    }
  }, [layout, keymap, sources, keyboardName, previewLayerIndex, theme])

  const toggleLayer = idx => {
    setSelectedLayers(prev =>
      prev.includes(idx)
        ? prev.filter(i => i !== idx)
        : [...prev, idx].sort((a, b) => a - b)
    )
  }

  const handleExportPdf = async () => {
    setExporting(true)
    setError(null)
    try {
      await exportLayersToPdf({
        layout,
        keymap,
        sources,
        keyboardName,
        selectedLayerIndices: selectedLayers,
        theme,
        layersPerPage
      })
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to export PDF.')
    } finally {
      setExporting(false)
    }
  }

  const handleExportPng = async () => {
    setExporting(true)
    setError(null)
    try {
      await exportSingleLayerPng({
        layout,
        keymap,
        sources,
        keyboardName,
        layerIndex: previewLayerIndex,
        theme
      })
    } catch (err) {
      setError(err.message || 'Failed to export PNG.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <Modal ariaLabelledBy="export-pdf-title" onClose={onClose}>
      <div style={{ padding: '20px', width: 'min(90vw, 680px)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id="export-pdf-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Export Layer Images as PDF
          </h2>
          <button type="button" className="btn" onClick={onClose} aria-label="Close export modal">
            Close
          </button>
        </div>

        {/* Live layer image preview */}
        <div style={{
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
          padding: '10px',
          backgroundColor: 'var(--bg-page)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '160px'
        }}>
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={`Preview of layer ${previewLayerIndex}`}
              style={{ maxWidth: '100%', maxHeight: '260px', borderRadius: '6px', boxShadow: '0 2px 10px rgba(0,0,0,0.12)' }}
            />
          ) : (
            <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              Rendering preview...
            </span>
          )}
        </div>

        {/* Options row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
            Image Theme
            <select
              value={theme}
              onChange={e => setTheme(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
            >
              <option value="light">Light (Print-friendly)</option>
              <option value="dark">Dark</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
            PDF Page Layout
            <select
              value={layersPerPage}
              onChange={e => setLayersPerPage(Number(e.target.value))}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
            >
              <option value={1}>1 layer per page (Landscape)</option>
              <option value={2}>2 layers per page (Portrait)</option>
            </select>
          </label>
        </div>

        {/* Layer checklist */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              Layers to include ({selectedLayers.length}/{keymap.layers.length})
            </span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="btn"
                style={{ padding: '3px 8px', fontSize: '0.78rem' }}
                onClick={() => setSelectedLayers(keymap.layers.map((_, i) => i))}
              >
                Select All
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: '3px 8px', fontSize: '0.78rem' }}
                onClick={() => setSelectedLayers([])}
              >
                Clear
              </button>
            </div>
          </div>

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            maxHeight: '110px',
            overflowY: 'auto',
            padding: '8px',
            border: '1px solid var(--border-subtle)',
            borderRadius: '6px',
            backgroundColor: 'var(--bg-page)'
          }}>
            {keymap.layer_names.map((name, i) => {
              const checked = selectedLayers.includes(i)
              return (
                <label
                  key={i}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    borderRadius: '14px',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    backgroundColor: checked ? 'var(--selection)' : 'var(--bg-subtle)',
                    color: checked ? '#fff' : 'var(--text-primary)'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleLayer(i)}
                    style={{ margin: 0 }}
                  />
                  <span>{i}: {name || `Layer ${i}`}</span>
                </label>
              )
            })}
          </div>
        </div>

        {error && (
          <div style={{ color: '#d9534f', fontSize: '0.85rem' }}>{error}</div>
        )}

        {/* Footer actions */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px' }}>
          <button
            type="button"
            className="btn"
            disabled={exporting}
            onClick={handleExportPng}
          >
            Download Layer {previewLayerIndex} PNG
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={exporting || selectedLayers.length === 0}
            onClick={handleExportPdf}
          >
            {exporting ? 'Generating PDF...' : `Export PDF (${selectedLayers.length} layers)`}
          </button>
        </div>
      </div>
    </Modal>
  )
}

ExportPdfModal.propTypes = {
  layout: PropTypes.array.isRequired,
  keymap: PropTypes.object.isRequired,
  sources: PropTypes.object.isRequired,
  keyboardName: PropTypes.string,
  activeLayer: PropTypes.number,
  onClose: PropTypes.func.isRequired
}
