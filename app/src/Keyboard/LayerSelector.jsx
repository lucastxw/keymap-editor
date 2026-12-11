import PropTypes from 'prop-types'
import { useCallback, useEffect, useRef, useState } from 'react'

import Icon from '../Common/Icon'
import styles from './styles.module.css'

function stop (fn) {
  return function (event) {
    event.stopPropagation()
    fn()
  }
}

function onKey (mapping) {
  return function (event) {
    if (mapping[event.key]) {
      mapping[event.key]()
    }
  }
}

function LayerSelector (props) {
  const ref = useRef(null)
  const { activeLayer, layers } = props
  const { onSelect, onNewLayer, onRenameLayer, onDeleteLayer } = props
  const [renaming, setRenaming] = useState(false)
  const [editing, setEditing] = useState('')

  const handleSelect = useCallback(layer => {
    if (layer === activeLayer) {
      setEditing(layers[activeLayer] || '')
      setRenaming(true)
      return
    }

    setRenaming(false)
    onSelect(layer)
  }, [layers, activeLayer, onSelect])

  const handleDelete = useCallback((layerIndex, layerName) => {
    if (layers.length <= 1) return
    onDeleteLayer(layerIndex, layerName)
  }, [layers.length, onDeleteLayer])

  const finishEditing = useCallback(() => {
    if (!renaming) return
    const nextName = editing.trim() || `Layer ${activeLayer}`
    setEditing('')
    setRenaming(false)
    onRenameLayer(nextName)
  }, [editing, renaming, activeLayer, onRenameLayer])

  const cancelEditing = useCallback(() => {
    if (!renaming) return
    setEditing('')
    setRenaming(false)
  }, [renaming])

  const handleClickOutside = useCallback(event => {
    const clickedOutside = ref.current && !ref.current.contains(event.target)
    if (!clickedOutside) return
    cancelEditing()
  }, [cancelEditing])

  useEffect(() => {
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [handleClickOutside])

  const focusInput = useCallback(node => {
    if (node) {
      node.focus()
      node.select()
    }
  }, [])

  return (
    <div
      className={styles['layer-selector']}
      data-renaming={renaming}
      ref={ref}
    >
      <p>Layers (click active to rename):</p>
      <ul>
        {layers.map((name, i) => (
          <li
            key={`layer-${i}`}
            className={activeLayer === i ? styles.active : ''}
            data-layer={i}
            onClick={stop(() => handleSelect(i))}
          >
            <span className={styles.index}>{i}</span>
            {(activeLayer === i && renaming) ? (
              <input
                ref={focusInput}
                className={styles.name}
                aria-label={`Rename layer ${i}`}
                onChange={e => setEditing(e.target.value)}
                onKeyDown={onKey({
                  Enter: finishEditing,
                  Escape: cancelEditing
                })}
                value={editing}
              />
            ) : (
              <span className={styles.name}>
                <span className={styles['name-text']}>{name}</span>
                {layers.length > 1 && (
                  <button
                    type="button"
                    className={styles.delete}
                    title={`Delete layer ${name}`}
                    aria-label={`Delete layer ${name}`}
                    onClick={stop(() => handleDelete(i, name))}
                  >
                    <Icon name="times-circle" />
                  </button>
                )}
              </span>
            )}
          </li>
        ))}
        <li onClick={onNewLayer} role="button" tabIndex={0} onKeyDown={onKey({ Enter: onNewLayer })}>
          <Icon className={styles.index} name="plus" />
          <span className={styles.name}>Add Layer</span>
        </li>
      </ul>
    </div>
  )
}

LayerSelector.propTypes = {
  layers: PropTypes.array.isRequired,
  activeLayer: PropTypes.number.isRequired,
  onSelect: PropTypes.func.isRequired,
  onNewLayer: PropTypes.func.isRequired,
  onRenameLayer: PropTypes.func.isRequired,
  onDeleteLayer: PropTypes.func.isRequired
}

export default LayerSelector
