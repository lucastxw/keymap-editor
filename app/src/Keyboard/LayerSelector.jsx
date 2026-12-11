import PropTypes from 'prop-types'

import Icon from '../Common/Icon'
import styles from './styles.module.css'

function LayerSelector ({ activeLayer, layers, onSelect, onNewLayer }) {
  return (
    <aside className={styles['layer-sidebar']} aria-label="Keyboard Layers">
      <div className={styles['sidebar-header']}>
        <h2 className={styles['sidebar-title']}>Layers</h2>
        <span className={styles['sidebar-count']}>{layers.length}</span>
      </div>

      <ul className={styles['layer-list']}>
        {layers.map((name, i) => {
          const isActive = activeLayer === i
          return (
            <li key={`layer-${i}`}>
              <button
                type="button"
                className={`${styles['layer-item']} ${isActive ? styles.active : ''}`}
                data-layer={i}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onSelect(i)}
              >
                <span className={styles['layer-index']}>{i}</span>
                <span className={styles['layer-name']}>{name || `Layer ${i}`}</span>
              </button>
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
    </aside>
  )
}

LayerSelector.propTypes = {
  layers: PropTypes.array.isRequired,
  activeLayer: PropTypes.number.isRequired,
  onSelect: PropTypes.func.isRequired,
  onNewLayer: PropTypes.func.isRequired
}

export default LayerSelector
