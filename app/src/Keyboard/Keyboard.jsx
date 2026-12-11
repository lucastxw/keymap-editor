import filter from 'lodash/filter'
import get from 'lodash/get'
import isEmpty from 'lodash/isEmpty'
import keyBy from 'lodash/keyBy'
import times from 'lodash/times'
import PropTypes from 'prop-types'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'

import Icon from '../Common/Icon'
import KeyboardLayout from './KeyboardLayout'
import KeyBindingModal from './KeyEditor/KeyBindingModal'
import LayerSelector from './LayerSelector'
import { getKeyBoundingBox } from '../key-units'
import { DefinitionsContext, SearchContext } from '../providers'
import styles from './styles.module.css'

function Keyboard (props) {
  const { layout, keymap, activeLayer: controlledLayer, onActiveLayerChange, onUpdate } = props
  const [internalLayer, setInternalLayer] = useState(0)
  const [renaming, setRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editingKey, setEditingKey] = useState(null)

  const activeLayer = controlledLayer !== undefined ? controlledLayer : internalLayer

  const setActiveLayer = useCallback(layer => {
    setRenaming(false)
    setConfirmDelete(false)
    setEditingKey(null)
    setInternalLayer(layer)
    onActiveLayerChange?.(layer)
  }, [onActiveLayerChange])

  useEffect(() => {
    setEditingKey(null)
  }, [keymap])

  useEffect(() => {
    if (!keymap?.layers?.length) return
    if (activeLayer >= keymap.layers.length) {
      setActiveLayer(0)
    }
  }, [keymap, activeLayer, setActiveLayer])

  const { keycodes, behaviours } = useContext(DefinitionsContext)

  const mergedBehaviours = useMemo(() => {
    const custom = Object.values(keymap?.customBehaviors || {})
    if (custom.length === 0) return behaviours
    const existingCodes = new Set(behaviours.map(b => b.code))
    const merged = [...behaviours, ...custom.filter(b => !existingCodes.has(b.code))]
    merged.indexed = keyBy(merged, 'code')
    return merged
  }, [behaviours, keymap?.customBehaviors])

  const availableLayers = useMemo(() => isEmpty(keymap) ? [] : (
    keymap.layers.map((_, i) => ({
      code: i,
      description: keymap.layer_names[i] || `Layer ${i}`
    }))
  ), [keymap])

  const sources = useMemo(() => ({
    kc: keycodes.indexed,
    code: keycodes.indexed,
    mod: keyBy(filter(keycodes, 'isModifier'), 'code'),
    behaviours: mergedBehaviours.indexed,
    layer: keyBy(availableLayers, 'code')
  }), [keycodes, mergedBehaviours, availableLayers])

  const isReady = Boolean(
    Object.keys(keycodes.indexed || {}).length > 0 &&
    Object.keys(mergedBehaviours.indexed || {}).length > 0 &&
    get(keymap, 'layers.length', 0) > 0
  )

  const searchTargets = useMemo(() => ({
    behaviour: mergedBehaviours,
    layer: availableLayers,
    mod: filter(keycodes, 'isModifier'),
    code: keycodes
  }), [mergedBehaviours, keycodes, availableLayers])

  const getSearchTargets = useCallback((param, behaviour) => {
    if (param && param.enum) {
      return param.enum.map(v => ({ code: v }))
    }

    if (param === 'command') {
      return get(sources, ['behaviours', behaviour, 'commands'], [])
    }

    return searchTargets[param] || []
  }, [searchTargets, sources])

  const bounds = useMemo(() => {
    if (!layout?.length) {
      return { minX: 0, minY: 0, maxX: 0, maxY: 0 }
    }
    return layout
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
  }, [layout])

  const layoutOffset = useMemo(() => ({
    x: bounds.minX < 0 ? -bounds.minX / 70 : 0,
    y: bounds.minY < 0 ? -bounds.minY / 70 : 0
  }), [bounds])

  const wrapperStyle = useMemo(() => ({
    width: `${Math.max(0, bounds.maxX - bounds.minX)}px`,
    height: `${Math.max(0, bounds.maxY - bounds.minY)}px`,
    margin: '0 auto'
  }), [bounds])

  const handleCreateLayer = useCallback(() => {
    const layer = keymap.layers.length
    const newLayer = times(layout.length, () => ({ value: '&trans', params: [] }))
    const updatedLayerNames = [...keymap.layer_names, `Layer ${layer}`]
    const layers = [...keymap.layers, newLayer]

    onUpdate({ ...keymap, layer_names: updatedLayerNames, layers })
    setActiveLayer(layer)
  }, [keymap, layout, onUpdate, setActiveLayer])

  const handleUpdateLayer = useCallback((layerIndex, updatedLayer) => {
    const original = keymap.layers
    const layers = [
      ...original.slice(0, layerIndex),
      updatedLayer,
      ...original.slice(layerIndex + 1)
    ]

    onUpdate({ ...keymap, layers })
  }, [keymap, onUpdate])

  const safeLayerIndex = Math.min(activeLayer, Math.max(0, (keymap.layers?.length || 1) - 1))
  const activeLayerName = keymap.layer_names[safeLayerIndex] || `Layer ${safeLayerIndex}`

  const startRename = useCallback(() => {
    setRenameValue(activeLayerName)
    setRenaming(true)
    setConfirmDelete(false)
  }, [activeLayerName])

  const finishRename = useCallback(() => {
    const nextName = renameValue.trim() || `Layer ${safeLayerIndex}`
    const layer_names = [
      ...keymap.layer_names.slice(0, safeLayerIndex),
      nextName,
      ...keymap.layer_names.slice(safeLayerIndex + 1)
    ]
    setRenaming(false)
    onUpdate({ ...keymap, layer_names })
  }, [renameValue, safeLayerIndex, keymap, onUpdate])

  const handleDeleteLayer = useCallback(layerIndex => {
    if (keymap.layers.length <= 1) return

    const layer_names = [...keymap.layer_names]
    layer_names.splice(layerIndex, 1)

    const layers = [...keymap.layers]
    layers.splice(layerIndex, 1)

    if (activeLayer > layers.length - 1) {
      setActiveLayer(Math.max(0, layers.length - 1))
    } else {
      setConfirmDelete(false)
    }

    onUpdate({ ...keymap, layers, layer_names })
  }, [keymap, activeLayer, setActiveLayer, onUpdate])

  return (
    <div className={styles.workspace}>
      <LayerSelector
        layers={keymap.layer_names}
        activeLayer={safeLayerIndex}
        onSelect={setActiveLayer}
        onNewLayer={handleCreateLayer}
      />

      <section className={styles.stage} aria-label={`Layer ${safeLayerIndex}: ${activeLayerName}`}>
        <div className={styles['stage-header']}>
          <div className={styles['stage-title-group']}>
            <span className={styles['stage-badge']}>{safeLayerIndex}</span>

            {renaming ? (
              <form
                onSubmit={e => {
                  e.preventDefault()
                  finishRename()
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <input
                  type="text"
                  className={styles['stage-rename-input']}
                  aria-label="Layer name"
                  value={renameValue}
                  onChange={e => setRenameValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Escape') setRenaming(false)
                  }}
                  autoFocus
                />
                <button type="submit" className="btn btn-primary">Save</button>
                <button type="button" className="btn" onClick={() => setRenaming(false)}>Cancel</button>
              </form>
            ) : (
              <>
                <h2
                  className={styles['stage-layer-name']}
                  onClick={startRename}
                  title="Click to rename layer"
                >
                  {activeLayerName}
                </h2>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={startRename}
                  title="Rename layer"
                  aria-label="Rename layer"
                >
                  <Icon name="pen" />
                </button>
                <span className={styles['stage-meta']}>{layout.length} keys</span>
              </>
            )}
          </div>

          <div className={styles['stage-controls']}>
            <button
              type="button"
              className="btn btn-icon"
              disabled={safeLayerIndex === 0}
              onClick={() => setActiveLayer(safeLayerIndex - 1)}
              title="Previous layer"
              aria-label="Previous layer"
            >
              <Icon name="chevron-left" />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              disabled={safeLayerIndex >= keymap.layers.length - 1}
              onClick={() => setActiveLayer(safeLayerIndex + 1)}
              title="Next layer"
              aria-label="Next layer"
            >
              <Icon name="chevron-right" />
            </button>

            {keymap.layers.length > 1 && (
              confirmDelete ? (
                <>
                  <button
                    type="button"
                    className="btn"
                    style={{ borderColor: '#d9534f', color: '#d9534f' }}
                    onClick={() => handleDeleteLayer(safeLayerIndex)}
                  >
                    Confirm Delete
                  </button>
                  <button type="button" className="btn" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => setConfirmDelete(true)}
                  title={`Delete layer ${activeLayerName}`}
                  aria-label={`Delete layer ${activeLayerName}`}
                >
                  <Icon name="trash-alt" />
                </button>
              )
            )}
          </div>
        </div>

        <SearchContext.Provider value={{ getSearchTargets, sources }}>
          <div className={styles['keyboard-card']}>
            <div style={wrapperStyle}>
              {isReady && (
                <KeyboardLayout
                  data-layer={safeLayerIndex}
                  layout={layout}
                  offset={layoutOffset}
                  bindings={keymap.layers[safeLayerIndex] || []}
                  onSelectKey={(keyIndex, initialSlot) => setEditingKey({ keyIndex, initialSlot })}
                />
              )}
            </div>
          </div>

          {editingKey && isReady && (
            <KeyBindingModal
              layout={layout}
              keyIndex={editingKey.keyIndex}
              layerName={activeLayerName}
              binding={{
                ...(keymap.layers[safeLayerIndex]?.[editingKey.keyIndex] || { value: '&none', params: [] }),
                initialSlot: editingKey.initialSlot
              }}
              sources={sources}
              behaviours={mergedBehaviours}
              keycodes={keycodes}
              availableLayers={availableLayers}
              onApply={updatedBinding => {
                const currentLayer = keymap.layers[safeLayerIndex] || []
                const nextLayer = layout.map((_, idx) =>
                  idx === editingKey.keyIndex
                    ? updatedBinding
                    : (currentLayer[idx] || { value: '&none', params: [] })
                )
                handleUpdateLayer(safeLayerIndex, nextLayer)
                setEditingKey(null)
              }}
              onClose={() => setEditingKey(null)}
            />
          )}
        </SearchContext.Provider>

        <p className={styles['stage-hint']}>
          Click a key label to change its keycode • Click a key&apos;s top-left badge to change its behavior
        </p>
      </section>
    </div>
  )
}

Keyboard.propTypes = {
  layout: PropTypes.array.isRequired,
  keymap: PropTypes.object.isRequired,
  activeLayer: PropTypes.number,
  onActiveLayerChange: PropTypes.func,
  onUpdate: PropTypes.func.isRequired
}

export default Keyboard
