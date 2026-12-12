import PropTypes from 'prop-types'
import Icon from '../Common/Icon'
import { encodeKeyBinding } from '../zmk/parser'
import styles from './styles.module.css'

export default function SensorBindingsBar ({
  visible = true,
  sensors = [],
  sensorNames = [],
  onEditSensor,
  onAddSensor,
  onDeleteSensor
}) {
  if (!visible) return null

  return (
    <div className={styles['sensor-bar']} aria-label="Rotary Encoders">
      {sensors.map((sensor, idx) => (
        <div key={idx} className={styles['sensor-chip']}>
          <button
            type="button"
            className={styles['sensor-chip-btn']}
            onClick={() => onEditSensor(idx)}
            title={`Edit ${sensorNames[idx] || `encoder #${idx + 1}`} binding`}
          >
            <Icon name="sync-alt" />
            <span>{sensorNames[idx] || `Encoder ${idx + 1}`}:</span>
            <code>{encodeKeyBinding(sensor)}</code>
          </button>
          <button
            type="button"
            className={styles['sensor-chip-del']}
            onClick={() => onDeleteSensor(idx)}
            aria-label={`Remove ${sensorNames[idx] || `encoder ${idx + 1}`}`}
            title="Remove encoder binding"
          >
            <Icon name="times" />
          </button>
        </div>
      ))}

      <button
        type="button"
        className="btn"
        style={{ fontSize: '0.78rem', padding: '5px 10px' }}
        onClick={onAddSensor}
        title="Add rotary encoder binding (sensor-bindings) to this layer"
      >
        <Icon name="plus" />
        <span>Add Encoder</span>
      </button>
    </div>
  )
}

SensorBindingsBar.propTypes = {
  visible: PropTypes.bool,
  sensors: PropTypes.array,
  sensorNames: PropTypes.arrayOf(PropTypes.string),
  onEditSensor: PropTypes.func.isRequired,
  onAddSensor: PropTypes.func.isRequired,
  onDeleteSensor: PropTypes.func.isRequired
}
