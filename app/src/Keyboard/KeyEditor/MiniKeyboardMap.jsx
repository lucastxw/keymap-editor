import PropTypes from 'prop-types'
import { useMemo } from 'react'

import { getComputedParams } from '../../key-units'
import { computeLayoutBounds } from '../../export/layerRenderer'

export default function MiniKeyboardMap ({ layout, activeKeyIndex }) {
  const bounds = useMemo(() => computeLayoutBounds(layout), [layout])

  if (!layout?.length || bounds.width <= 0 || bounds.height <= 0) {
    return null
  }

  const padding = 8
  const vbX = bounds.minX - padding
  const vbY = bounds.minY - padding
  const vbW = bounds.width + padding * 2
  const vbH = bounds.height + padding * 2
  const targetHeight = 44
  const targetWidth = Math.max(80, Math.round((vbW / vbH) * targetHeight))

  return (
    <svg
      width={targetWidth}
      height={targetHeight}
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {layout.map((key, i) => {
        const { x, y, u, h, rx, ry, a } = getComputedParams(
          { x: key.x, y: key.y },
          { u: key.u || key.w || 1, h: key.h || 1 },
          { x: key.rx, y: key.ry, a: key.r }
        )
        const isSelected = i === activeKeyIndex
        const transform = a
          ? `translate(${x}, ${y}) rotate(${a} ${rx} ${ry})`
          : `translate(${x}, ${y})`

        return (
          <g key={i} transform={transform}>
            <rect
              x={2}
              y={2}
              width={Math.max(8, u - 4)}
              height={Math.max(8, h - 4)}
              rx={8}
              ry={8}
              fill={isSelected ? 'var(--selection)' : 'var(--bg-subtle)'}
              stroke={isSelected ? 'var(--selection)' : 'var(--border-keycap)'}
              strokeWidth={isSelected ? 4 : 2}
            />
          </g>
        )
      })}
    </svg>
  )
}

MiniKeyboardMap.propTypes = {
  layout: PropTypes.array.isRequired,
  activeKeyIndex: PropTypes.number.isRequired
}
