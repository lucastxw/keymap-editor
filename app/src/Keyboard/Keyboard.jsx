import filter from 'lodash/filter'
import get from 'lodash/get'
import isEmpty from 'lodash/isEmpty'
import keyBy from 'lodash/keyBy'
import times from 'lodash/times'
import PropTypes from 'prop-types'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'

import KeyboardLayout from './KeyboardLayout'
import LayerSelector from './LayerSelector'
import { getKeyBoundingBox } from '../key-units'
import { DefinitionsContext, SearchContext } from '../providers'

function Keyboard (props) {
  const { layout, keymap, activeLayer: controlledLayer, onActiveLayerChange, onUpdate } = props
  const [internalLayer, setInternalLayer] = useState(0)
  const activeLayer = controlledLayer !== undefined ? controlledLayer : internalLayer

  const setActiveLayer = useCallback(layer => {
    setInternalLayer(layer)
    onActiveLayerChange?.(layer)
  }, [onActiveLayerChange])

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
    margin: '0 auto',
    padding: '24px'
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

  const handleRenameLayer = useCallback(layerName => {
    const layer_names = [
      ...keymap.layer_names.slice(0, activeLayer),
      layerName,
      ...keymap.layer_names.slice(activeLayer + 1)
    ]

    onUpdate({ ...keymap, layer_names })
  }, [keymap, activeLayer, onUpdate])

  const handleDeleteLayer = useCallback(layerIndex => {
    if (keymap.layers.length <= 1) return

    const layer_names = [...keymap.layer_names]
    layer_names.splice(layerIndex, 1)

    const layers = [...keymap.layers]
    layers.splice(layerIndex, 1)

    if (activeLayer > layers.length - 1) {
      setActiveLayer(Math.max(0, layers.length - 1))
    }

    onUpdate({ ...keymap, layers, layer_names })
  }, [keymap, activeLayer, setActiveLayer, onUpdate])

  const safeLayerIndex = Math.min(activeLayer, Math.max(0, (keymap.layers?.length || 1) - 1))

  return (
    <>
      <LayerSelector
        layers={keymap.layer_names}
        activeLayer={safeLayerIndex}
        onSelect={setActiveLayer}
        onNewLayer={handleCreateLayer}
        onRenameLayer={handleRenameLayer}
        onDeleteLayer={handleDeleteLayer}
      />
      <SearchContext.Provider value={{ getSearchTargets, sources }}>
        <div style={{ overflowX: 'auto', paddingBottom: '12px' }}>
          <div style={wrapperStyle}>
            {isReady && (
              <KeyboardLayout
                data-layer={safeLayerIndex}
                layout={layout}
                offset={layoutOffset}
                bindings={keymap.layers[safeLayerIndex] || []}
                onUpdate={event => handleUpdateLayer(safeLayerIndex, event)}
              />
            )}
          </div>
        </div>
      </SearchContext.Provider>
    </>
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
