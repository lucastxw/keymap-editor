import PropTypes from 'prop-types'
import { useContext, useEffect, useState } from 'react'

import Modal from '../Common/Modal'
import { SettingsContext } from '../providers'
import { renderLayerToImage } from './layerRenderer'
import { exportLayersAsImages, exportLayersToPdf } from './exporter'

const FORMAT_OPTIONS = [
  { id: 'pdf', label: 'PDF' },
  { id: 'png', label: 'PNG' },
  { id: 'jpeg', label: 'JPEG' },
  { id: 'webp', label: 'WebP' },
  { id: 'svg', label: 'SVG' }
]

const SUPPORTS_TRANSPARENCY = new Set(['png', 'webp', 'svg'])
const IS_RASTER = new Set(['pdf', 'png', 'jpeg', 'webp'])

const selectStyle = {
  padding: '6px 10px',
  borderRadius: '6px',
  border: '1px solid var(--border-subtle)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-primary)',
  fontFamily: 'inherit',
  fontSize: '0.85rem'
}

const checkerboardStyle = {
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.18) 25%, transparent 25%), ' +
    'linear-gradient(-45deg, rgba(128,128,128,0.18) 25%, transparent 25%), ' +
    'linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.18) 75%), ' +
    'linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.18) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px'
}

export default function ExportModal ({
  layout,
  keymap,
  sources,
  keyboardName,
  activeLayer = 0,
  onClose
}) {
  const settings = useContext(SettingsContext)
  const [format, setFormat] = useState('pdf')
  const [theme, setTheme] = useState('dark')
  const [transparent, setTransparent] = useState(false)
  const [pageLayout, setPageLayout] = useState('fit')
  const [combineIntoSingleImage, setCombineIntoSingleImage] = useState(false)
  const [scale, setScale] = useState(2.5)
  const [selectedLayers, setSelectedLayers] = useState(() =>
    keymap.layers.map((_, i) => i)
  )
  const [previewUrl, setPreviewUrl] = useState(null)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState(null)

  const canTransparent = SUPPORTS_TRANSPARENCY.has(format)
  const effectiveTransparent = canTransparent && transparent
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
      settings,
      keyboardName,
      theme,
      transparent: effectiveTransparent,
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
  }, [layout, keymap, sources, settings, keyboardName, previewLayerIndex, theme, effectiveTransparent])

  const toggleLayer = idx => {
    setSelectedLayers(prev =>
      prev.includes(idx)
        ? prev.filter(i => i !== idx)
        : [...prev, idx].sort((a, b) => a - b)
    )
  }

  const handleExport = async () => {
    setExporting(true)
    setError(null)
    try {
      if (format === 'pdf') {
        await exportLayersToPdf({
          layout,
          keymap,
          sources,
          settings,
          keyboardName,
          selectedLayerIndices: selectedLayers,
          theme,
          pageLayout,
          scale
        })
      } else {
        await exportLayersAsImages({
          layout,
          keymap,
          sources,
          settings,
          keyboardName,
          selectedLayerIndices: selectedLayers,
          format,
          theme,
          transparent: effectiveTransparent,
          combineIntoSingleImage,
          scale
        })
      }
      onClose()
    } catch (err) {
      setError(err.message || 'Export failed.')
    } finally {
      setExporting(false)
    }
  }

  const formatLabel = format.toUpperCase()
  const exportButtonLabel = exporting
    ? `Exporting ${formatLabel}...`
    : format === 'pdf'
      ? `Export PDF (${selectedLayers.length} ${selectedLayers.length === 1 ? 'layer' : 'layers'})`
      : `Export ${formatLabel}${effectiveTransparent ? ' (Transparent)' : ''}`

  return (
    <Modal ariaLabelledBy="export-modal-title" onClose={onClose}>
      <div style={{ padding: '20px', width: 'min(90vw, 680px)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id="export-modal-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Export Keymap Layers
          </h2>
          <button type="button" className="btn" onClick={onClose} aria-label="Close export modal">
            Close
          </button>
        </div>

        {/* Format segmented selector */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {FORMAT_OPTIONS.map(opt => (
            <button
              key={opt.id}
              type="button"
              className={`btn ${format === opt.id ? 'btn-primary' : ''}`}
              onClick={() => setFormat(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Live layer image preview */}
        <div style={{
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
          padding: '10px',
          backgroundColor: 'var(--bg-page)',
          ...(effectiveTransparent ? checkerboardStyle : {}),
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '160px'
        }}>
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={`Preview of layer ${previewLayerIndex}`}
              style={{ maxWidth: '100%', maxHeight: '250px', borderRadius: '6px' }}
            />
          ) : (
            <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              Rendering preview...
            </span>
          )}
        </div>

        {/* Options row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'flex-end' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
            Image Theme
            <select value={theme} onChange={e => setTheme(e.target.value)} style={selectStyle}>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>

          {canTransparent && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
              Background
              <select
                value={transparent ? 'transparent' : 'opaque'}
                onChange={e => setTransparent(e.target.value === 'transparent')}
                style={selectStyle}
              >
                <option value="opaque">Opaque ({theme === 'dark' ? 'Dark' : 'Light'})</option>
                <option value="transparent">Transparent</option>
              </select>
            </label>
          )}

          {format === 'pdf' && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
              PDF Page Layout
              <select value={pageLayout} onChange={e => setPageLayout(e.target.value)} style={selectStyle}>
                <option value="fit">Fit to image (Full-bleed, no border)</option>
                <option value="a4-1">A4 Landscape (1 layer per page)</option>
                <option value="a4-2">A4 Portrait (2 layers per page)</option>
              </select>
            </label>
          )}

          {format !== 'pdf' && selectedLayers.length > 1 && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
              Output Mode
              <select
                value={combineIntoSingleImage ? 'combined' : 'separate'}
                onChange={e => setCombineIntoSingleImage(e.target.value === 'combined')}
                style={selectStyle}
              >
                <option value="separate">Individual files (1 per layer)</option>
                <option value="combined">Combined sheet (1 image)</option>
              </select>
            </label>
          )}

          {IS_RASTER.has(format) && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
              Resolution
              <select value={scale} onChange={e => setScale(Number(e.target.value))} style={selectStyle}>
                <option value={2}>2× Standard</option>
                <option value={2.5}>2.5× Crisp</option>
                <option value={3}>3× High-DPI</option>
              </select>
            </label>
          )}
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

        {/* Footer action */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={exporting || selectedLayers.length === 0}
            onClick={handleExport}
          >
            {exportButtonLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}

ExportModal.propTypes = {
  layout: PropTypes.array.isRequired,
  keymap: PropTypes.object.isRequired,
  sources: PropTypes.object.isRequired,
  keyboardName: PropTypes.string,
  activeLayer: PropTypes.number,
  onClose: PropTypes.func.isRequired
}
