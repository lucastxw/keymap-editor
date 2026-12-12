import PropTypes from 'prop-types'
import { useMemo } from 'react'

import { getComputedParams } from '../../key-units'
import { computeLayoutBounds } from '../../export/layerRenderer'

export default function MiniKeyboardMap ({
  layout,
  activeKeyIndex = -1,
  selectedIndices = [],
  interactive = false,
  onToggleKey,
  height = 44
}) {
  const bounds = useMemo(() => computeLayoutBounds(layout), [layout])
  const selectedSet = useMemo(() => new Set(selectedIndices || []), [selectedIndices])

  if (!layout?.length || bounds.width <= 0 || bounds.height <= 0) {
    return null
  }

  const padding = 8
  const vbX = bounds.minX - padding
  const vbY = bounds.minY - padding
  const vbW = bounds.width + padding * 2
  const vbH = bounds.height + padding * 2
  const targetHeight = height
  const targetWidth = Math.max(80, Math.round((vbW / vbH) * targetHeight))

  return (
    <svg
      width={targetWidth}
      height={targetHeight}
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      aria-hidden={interactive ? undefined : 'true'}
      role={interactive ? 'group' : undefined}
      style={{ display: 'block', flexShrink: 0, maxWidth: '100%', height: 'auto' }}
    >
      {layout.map((key, i) => {
        const { x, y, u, h, rx, ry, a } = getComputedParams(
          { x: key.x, y: key.y },
          { u: key.u || key.w || 1, h: key.h || 1 },
          { x: key.rx, y: key.ry, a: key.r }
        )
        const isActive = i === activeKeyIndex
        const isSelected = isActive || selectedSet.has(i)
        const transform = a
          ? `translate(${x}, ${y}) rotate(${a} ${rx} ${ry})`
          : `translate(${x}, ${y})`

        return (
          <g
            key={i}
            transform={transform}
            onClick={interactive && onToggleKey ? () => onToggleKey(i) : undefined}
            style={interactive ? { cursor: 'pointer' } : undefined}
          >
            {interactive && <title>{`Key #${i}`}</title>}
            <rect
              x={2}
              y={2}
              width={Math.max(8, u - 4)}
              height={Math.max(8, h - 4)}
              rx={8}
              ry={8}
              fill={isSelected ? 'var(--selection)' : 'var(--bg-subtle)'}
              stroke={isActive ? '#ffffff' : isSelected ? 'var(--selection)' : 'var(--border-keycap)'}
              strokeWidth={isActive ? 5 : isSelected ? 4 : 2}
            />
          </g>
        )
      })}
    </svg>
  )
}

MiniKeyboardMap.propTypes = {
  layout: PropTypes.array.isRequired,
  activeKeyIndex: PropTypes.number,
  selectedIndices: PropTypes.arrayOf(PropTypes.number),
  interactive: PropTypes.bool,
  onToggleKey: PropTypes.func,
  height: PropTypes.number
}
