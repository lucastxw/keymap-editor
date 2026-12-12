import { useState } from 'react'
import PropTypes from 'prop-types'

import Icon from '../Common/Icon'
import styles from './styles.module.css'

function LayerSelector ({
  activeLayer,
  layers,
  reservedLayers = [],
  onSelect,
  onNewLayer,
  onReorderLayer,
  onDeleteLayer,
  onAddReservedLayer,
  onRemoveReservedLayer
}) {
  const [dragIndex, setDragIndex] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)

  return (
    <aside className={styles['layer-sidebar']} aria-label="Keyboard Layers">
      <div className={styles['sidebar-header']}>
        <h2 className={styles['sidebar-title']}>Layers</h2>
        <span className={styles['sidebar-count']}>{layers.length}</span>
      </div>

      <ul className={styles['layer-list']}>
        {layers.map((name, i) => {
          const isActive = activeLayer === i
          const isDropOver = dropTarget === i && dragIndex !== null && dragIndex !== i

          return (
            <li
              key={`layer-${i}`}
              className={`${styles['layer-row']} ${isDropOver ? styles['drop-over'] : ''}`}
              draggable={Boolean(onReorderLayer) && layers.length > 1}
              onDragStart={() => setDragIndex(i)}
              onDragOver={e => {
                if (dragIndex === null || dragIndex === i) return
                e.preventDefault()
                setDropTarget(i)
              }}
              onDragLeave={() => {
                if (dropTarget === i) setDropTarget(null)
              }}
              onDrop={e => {
                e.preventDefault()
                if (dragIndex !== null && dragIndex !== i && onReorderLayer) {
                  onReorderLayer(dragIndex, i)
                }
                setDragIndex(null)
                setDropTarget(null)
              }}
              onDragEnd={() => {
                setDragIndex(null)
                setDropTarget(null)
              }}
            >
              <button
                type="button"
                className={`${styles['layer-item']} ${isActive ? styles.active : ''}`}
                data-layer={i}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onSelect(i)}
                title={onReorderLayer && layers.length > 1 ? 'Click to select • Drag to reorder' : 'Click to select'}
              >
                <span className={styles['layer-index']}>{i}</span>
                <span className={styles['layer-name']}>{name || `Layer ${i}`}</span>
              </button>

              {onDeleteLayer && layers.length > 1 && (
                <button
                  type="button"
                  className={styles['layer-quick-del']}
                  aria-label={`Quick delete layer ${name || i}`}
                  title={`Delete layer ${name || i}`}
                  onClick={e => {
                    e.stopPropagation()
                    onDeleteLayer(i)
                  }}
                >
                  <Icon name="times" />
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <button
        type="button"
        className={styles['add-layer-btn']}
        onClick={onNewLayer}
      >
        <Icon name="plus" />
        <span>Add Layer</span>
      </button>

      {onAddReservedLayer && (
        <div className={styles['reserved-section']}>
          <div className={styles['reserved-header']}>
            <span className={styles['sidebar-title']} title="ZMK Studio runtime extra layer slots (status = &quot;reserved&quot;)">
              Studio Slots
            </span>
            <button
              type="button"
              className={styles['reserved-add-btn']}
              onClick={onAddReservedLayer}
              title="Add ZMK Studio reserved layer slot"
            >
              <Icon name="plus" /> Reserve
            </button>
          </div>
          {reservedLayers.length > 0 && (
            <div className={styles['reserved-chips']}>
              {reservedLayers.map((slotName, idx) => (
                <span key={`${slotName}-${idx}`} className={styles['reserved-chip']}>
                  <span>{slotName}</span>
                  <button
                    type="button"
                    aria-label={`Remove reserved slot ${slotName}`}
                    onClick={() => onRemoveReservedLayer?.(idx)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  )
}

LayerSelector.propTypes = {
  layers: PropTypes.array.isRequired,
  activeLayer: PropTypes.number.isRequired,
  reservedLayers: PropTypes.arrayOf(PropTypes.string),
  onSelect: PropTypes.func.isRequired,
  onNewLayer: PropTypes.func.isRequired,
  onReorderLayer: PropTypes.func,
  onDeleteLayer: PropTypes.func,
  onAddReservedLayer: PropTypes.func,
  onRemoveReservedLayer: PropTypes.func
}

export default LayerSelector
