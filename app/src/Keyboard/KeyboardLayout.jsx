import pick from 'lodash/pick'
import PropTypes from 'prop-types'

import Key from './Keys/Key'

const position = (key, offset) => {
  const pos = pick(key, ['x', 'y'])
  return {
    x: pos.x + (offset?.x || 0),
    y: pos.y + (offset?.y || 0)
  }
}

const rotation = (key, offset) => {
  const { rx, ry, r } = key
  return {
    x: rx !== undefined ? rx + (offset?.x || 0) : undefined,
    y: ry !== undefined ? ry + (offset?.y || 0) : undefined,
    a: r
  }
}

const size = key => {
  const { w = 1, u = w, h = 1 } = key
  return { u, h }
}

function KeyboardLayout (props) {
  const { layout, bindings, offset, onSelectKey } = props
  const normalized = layout.map((_, i) => (
    bindings[i] || {
      value: '&none',
      params: []
    }
  ))

  return (
    <div style={{ position: 'relative' }}>
      {layout.map((key, i) => (
        <Key
          key={i}
          position={position(key, offset)}
          rotation={rotation(key, offset)}
          size={size(key)}
          label={key.label}
          value={normalized[i].value}
          params={normalized[i].params}
          onEdit={slot => onSelectKey(i, slot)}
        />
      ))}
    </div>
  )
}

KeyboardLayout.propTypes = {
  layout: PropTypes.array.isRequired,
  bindings: PropTypes.array.isRequired,
  offset: PropTypes.shape({
    x: PropTypes.number,
    y: PropTypes.number
  }),
  onSelectKey: PropTypes.func.isRequired
}

export default KeyboardLayout
