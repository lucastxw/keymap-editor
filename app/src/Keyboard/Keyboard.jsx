import cloneDeep from 'lodash/cloneDeep'
import filter from 'lodash/filter'
import get from 'lodash/get'
import isEmpty from 'lodash/isEmpty'
import keyBy from 'lodash/keyBy'
import times from 'lodash/times'
import PropTypes from 'prop-types'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import Icon from '../Common/Icon'
import KeyboardLayout from './KeyboardLayout'
import KeyBindingModal from './KeyEditor/KeyBindingModal'
import LayerSelector from './LayerSelector'
import QuickAssignModal from './QuickAssignModal'
import SensorBindingsBar from './SensorBindingsBar'
import { getKeyBoundingBox } from '../key-units'
import { DefinitionsContext, SearchContext } from '../providers'
import { remapLayerIndices } from '../zmk/parser'
import styles from './styles.module.css'

function Keyboard (props) {
  const {
    layout,
    keymap,
    activeLayer: controlledLayer,
    onActiveLayerChange,
    onUpdate,
    availableLayouts = [],
    activeLayoutName = '',
    onSelectLayoutName
  } = props
  const [internalLayer, setInternalLayer] = useState(0)
  const [renaming, setRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editingKey, setEditingKey] = useState(null)
  const [editingSensorIdx, setEditingSensorIdx] = useState(null)
  const [quickAssignOpen, setQuickAssignOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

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
    setEditingSensorIdx(null)
    setMenuOpen(false)
  }, [keymap])

  useEffect(() => {
    if (!menuOpen) return undefined
    const handleOutside = e => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    window.addEventListener('mousedown', handleOutside)
    return () => window.removeEventListener('mousedown', handleOutside)
  }, [menuOpen])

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
    const layer_node_names = [...(keymap.layer_node_names || []), `layer_${layer}`]
    const layer_sensors = [...(keymap.layer_sensors || []), []]

    onUpdate({ ...keymap, layer_names: updatedLayerNames, layer_node_names, layers, layer_sensors })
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

  const handleDuplicateLayer = useCallback(() => {
    const clonedLayer = cloneDeep(keymap.layers[safeLayerIndex] || [])
    const clonedSensors = cloneDeep(keymap.layer_sensors?.[safeLayerIndex] || [])
    const newName = `${activeLayerName} Copy`
    const layers = [...keymap.layers, clonedLayer]
    const layer_names = [...keymap.layer_names, newName]
    const layer_node_names = [...(keymap.layer_node_names || []), `layer_${layers.length - 1}`]
    const layer_sensors = [...(keymap.layer_sensors || []), clonedSensors]

    onUpdate({ ...keymap, layers, layer_names, layer_node_names, layer_sensors })
    setActiveLayer(layers.length - 1)
    setMenuOpen(false)
  }, [keymap, safeLayerIndex, activeLayerName, onUpdate, setActiveLayer])

  const handleBulkConvert = useCallback((matcher, createReplacement) => {
    const currentLayer = keymap.layers[safeLayerIndex] || []
    const nextLayer = currentLayer.map(b => (matcher(b) ? createReplacement() : b))
    handleUpdateLayer(safeLayerIndex, nextLayer)
    setMenuOpen(false)
  }, [keymap.layers, safeLayerIndex, handleUpdateLayer])

  const handleReorderLayer = useCallback((fromIdx, toIdx) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= keymap.layers.length || toIdx >= keymap.layers.length) {
      return
    }

    const reorder = arr => {
      const copy = [...(arr || [])]
      while (copy.length < keymap.layers.length) copy.push(undefined)
      const [moved] = copy.splice(fromIdx, 1)
      copy.splice(toIdx, 0, moved)
      return copy
    }

    const orderMap = {}
    const indices = keymap.layers.map((_, i) => i)
    const [movedIdx] = indices.splice(fromIdx, 1)
    indices.splice(toIdx, 0, movedIdx)
    indices.forEach((oldIdx, newIdx) => {
      orderMap[oldIdx] = newIdx
    })

    const nextKeymap = remapLayerIndices({
      ...keymap,
      layers: reorder(keymap.layers),
      layer_names: reorder(keymap.layer_names),
      layer_node_names: reorder(keymap.layer_node_names || []),
      layer_sensors: reorder(keymap.layer_sensors || []).map(s => s || []),
      dirtySections: {
        ...(keymap.dirtySections || {}),
        ...(keymap.combos?.length ? { combos: true } : {}),
        ...(keymap.conditionalLayers?.length ? { conditionalLayers: true } : {})
      }
    }, orderMap)

    onUpdate(nextKeymap)
    if (Object.prototype.hasOwnProperty.call(orderMap, safeLayerIndex)) {
      setActiveLayer(orderMap[safeLayerIndex])
    }
  }, [keymap, safeLayerIndex, onUpdate, setActiveLayer])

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

    const layer_node_names = [...(keymap.layer_node_names || [])]
    layer_node_names.splice(layerIndex, 1)

    const layer_sensors = [...(keymap.layer_sensors || [])]
    layer_sensors.splice(layerIndex, 1)

    const indexMap = {}
    for (let i = 0; i < keymap.layers.length; i++) {
      if (i < layerIndex) indexMap[i] = i
      else if (i > layerIndex) indexMap[i] = i - 1
    }

    if (activeLayer > layers.length - 1) {
      setActiveLayer(Math.max(0, layers.length - 1))
    } else {
      setConfirmDelete(false)
    }

    onUpdate(remapLayerIndices({
      ...keymap,
      layers,
      layer_names,
      layer_node_names,
      layer_sensors,
      dirtySections: {
        ...(keymap.dirtySections || {}),
        ...(keymap.combos?.length ? { combos: true } : {}),
        ...(keymap.conditionalLayers?.length ? { conditionalLayers: true } : {})
      }
    }, indexMap))
  }, [keymap, activeLayer, setActiveLayer, onUpdate])

  const handleAddReservedLayer = useCallback(() => {
    const current = keymap.reserved_layers || []
    let n = current.length + 1
    while (current.includes(`extra${n}`)) n++
    onUpdate({ ...keymap, reserved_layers: [...current, `extra${n}`] })
  }, [keymap, onUpdate])

  const handleRemoveReservedLayer = useCallback(idx => {
    const next = [...(keymap.reserved_layers || [])]
    next.splice(idx, 1)
    onUpdate({ ...keymap, reserved_layers: next })
  }, [keymap, onUpdate])

  const currentLayerSensors = keymap.layer_sensors?.[safeLayerIndex] || []

  const handleUpdateSensors = useCallback(nextSensors => {
    const allSensors = [...(keymap.layer_sensors || [])]
    while (allSensors.length < keymap.layers.length) allSensors.push([])
    allSensors[safeLayerIndex] = nextSensors
    onUpdate({ ...keymap, layer_sensors: allSensors })
  }, [keymap, safeLayerIndex, onUpdate])

  return (
    <div className={styles.workspace}>
      <LayerSelector
        layers={keymap.layer_names}
        activeLayer={safeLayerIndex}
        reservedLayers={keymap.reserved_layers || []}
        onSelect={setActiveLayer}
        onNewLayer={handleCreateLayer}
        onReorderLayer={handleReorderLayer}
        onDeleteLayer={handleDeleteLayer}
        onAddReservedLayer={handleAddReservedLayer}
        onRemoveReservedLayer={handleRemoveReservedLayer}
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
            {availableLayouts.length > 1 && onSelectLayoutName && (
              <select
                aria-label="Physical layout"
                value={activeLayoutName}
                onChange={e => onSelectLayoutName(e.target.value)}
                style={{
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: '0.8rem'
                }}
              >
                {availableLayouts.map(name => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            )}

            <button
              type="button"
              className="btn"
              onClick={() => setQuickAssignOpen(true)}
              title="Rapidly assign keys across this layer by typing or clicking a palette"
            >
              <Icon name="bolt" />
              <span>Quick Assign</span>
            </button>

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

            <div className={styles['stage-menu-wrap']} ref={menuRef}>
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => setMenuOpen(o => !o)}
                aria-label="Layer actions menu"
                aria-expanded={menuOpen}
                title="More layer actions"
              >
                <Icon name="ellipsis-h" />
              </button>

              {menuOpen && (
                <div className={styles['stage-dropdown']} role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className={styles['stage-dropdown-item']}
                    onClick={handleDuplicateLayer}
                  >
                    Duplicate layer
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles['stage-dropdown-item']}
                    onClick={() => {
                      setMenuOpen(false)
                      setQuickAssignOpen(true)
                    }}
                  >
                    Quick &amp;kp assignment
                  </button>
                  <div className={styles['stage-dropdown-sep']} />
                  <button
                    type="button"
                    role="menuitem"
                    className={styles['stage-dropdown-item']}
                    onClick={() => handleBulkConvert(
                      b => b?.value === '&trans',
                      () => ({ value: '&kp', params: [{ value: 'NONE', params: [] }] })
                    )}
                  >
                    Convert &amp;trans to &amp;kp
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles['stage-dropdown-item']}
                    onClick={() => handleBulkConvert(
                      b => b?.value === '&trans',
                      () => ({ value: '&none', params: [] })
                    )}
                  >
                    Convert &amp;trans to &amp;none
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles['stage-dropdown-item']}
                    onClick={() => handleBulkConvert(
                      b => b?.value === '&none',
                      () => ({ value: '&kp', params: [{ value: 'NONE', params: [] }] })
                    )}
                  >
                    Convert &amp;none to &amp;kp
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles['stage-dropdown-item']}
                    onClick={() => handleBulkConvert(
                      b => b?.value === '&none',
                      () => ({ value: '&trans', params: [] })
                    )}
                  >
                    Convert &amp;none to &amp;trans
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles['stage-dropdown-item']}
                    onClick={() => handleBulkConvert(
                      b => b?.value === '&kp' && b?.params?.[0]?.value === 'NONE',
                      () => ({ value: '&trans', params: [] })
                    )}
                  >
                    Convert &amp;kp NONE to &amp;trans
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles['stage-dropdown-item']}
                    onClick={() => handleBulkConvert(
                      b => b?.value === '&kp' && b?.params?.[0]?.value === 'NONE',
                      () => ({ value: '&none', params: [] })
                    )}
                  >
                    Convert &amp;kp NONE to &amp;none
                  </button>
                </div>
              )}
            </div>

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

          <SensorBindingsBar
            sensors={currentLayerSensors}
            onEditSensor={idx => setEditingSensorIdx(idx)}
            onAddSensor={() => {
              const next = [
                ...currentLayerSensors,
                { value: '&inc_dec_kp', params: [{ value: 'C_VOL_UP', params: [] }, { value: 'C_VOL_DN', params: [] }] }
              ]
              handleUpdateSensors(next)
            }}
            onDeleteSensor={idx => {
              const next = [...currentLayerSensors]
              next.splice(idx, 1)
              handleUpdateSensors(next)
            }}
          />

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

          {editingSensorIdx !== null && isReady && (
            <KeyBindingModal
              title={`Edit Encoder #${editingSensorIdx + 1}`}
              layerName={activeLayerName}
              binding={currentLayerSensors[editingSensorIdx] || { value: '&inc_dec_kp', params: [{ value: 'C_VOL_UP', params: [] }, { value: 'C_VOL_DN', params: [] }] }}
              sources={sources}
              behaviours={mergedBehaviours}
              keycodes={keycodes}
              availableLayers={availableLayers}
              onApply={updatedBinding => {
                const next = [...currentLayerSensors]
                next[editingSensorIdx] = updatedBinding
                handleUpdateSensors(next)
                setEditingSensorIdx(null)
              }}
              onClose={() => setEditingSensorIdx(null)}
            />
          )}

          {quickAssignOpen && isReady && (
            <QuickAssignModal
              layout={layout}
              layerName={activeLayerName}
              bindings={keymap.layers[safeLayerIndex] || []}
              onApply={updatedLayer => {
                handleUpdateLayer(safeLayerIndex, updatedLayer)
                setQuickAssignOpen(false)
              }}
              onClose={() => setQuickAssignOpen(false)}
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
  onUpdate: PropTypes.func.isRequired,
  availableLayouts: PropTypes.arrayOf(PropTypes.string),
  activeLayoutName: PropTypes.string,
  onSelectLayoutName: PropTypes.func
}

export default Keyboard
