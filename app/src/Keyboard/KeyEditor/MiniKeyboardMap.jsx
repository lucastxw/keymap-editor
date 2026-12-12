import PropTypes from 'prop-types'
import { useMemo } from 'react'

import { getComputedParams } from '../../key-units'
import { computeLayoutBounds } from '../../export/layerRenderer'

export default function MiniKeyboardMap ({
  layout,
  activeKeyIndex = -1,
  selectedIndices = [],
  modifiedIndices = [],
  keyLabels = null,
  interactive = false,
  onToggleKey,
  height = 44
}) {
  const bounds = useMemo(() => computeLayoutBounds(layout), [layout])
  const selectedSet = useMemo(() => new Set(selectedIndices || []), [selectedIndices])
  const modifiedSet = useMemo(() => new Set(modifiedIndices || []), [modifiedIndices])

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
        const isModified = !isActive && modifiedSet.has(i)
        const label = keyLabels?.[i] ?? ''
        const rectW = Math.max(8, u - 4)
        const rectH = Math.max(8, h - 4)
        const maxFontByWidth = label.length > 0 ? Math.floor((rectW - 6) / Math.max(1, label.length * 0.62)) : 16
        const fontSize = Math.max(9, Math.min(18, maxFontByWidth, Math.floor(rectH * 0.38)))
        const transform = a
          ? `translate(${x}, ${y}) rotate(${a} ${rx} ${ry})`
          : `translate(${x}, ${y})`

        const fill = isSelected
          ? 'var(--selection)'
          : isModified
            ? 'rgba(60, 179, 113, 0.22)'
            : 'var(--bg-subtle)'
        const stroke = isActive
          ? '#ffffff'
          : (isSelected || isModified)
            ? 'var(--selection)'
            : 'var(--border-keycap)'
        const strokeWidth = isActive ? 5 : (isSelected || isModified) ? 3.5 : 2

        return (
          <g
            key={i}
            transform={transform}
            onClick={interactive && onToggleKey ? () => onToggleKey(i) : undefined}
            style={interactive ? { cursor: 'pointer' } : undefined}
          >
            {interactive && <title>{label ? `Key #${i + 1}: ${label}` : `Key #${i}`}</title>}
            <rect
              x={2}
              y={2}
              width={rectW}
              height={rectH}
              rx={8}
              ry={8}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            {label ? (
              <text
                x={u / 2}
                y={h / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fontSize}
                fontWeight="700"
                fill={isSelected ? '#ffffff' : 'var(--text-keycap, var(--text-primary))'}
                opacity={label === '—' || label === '▽' ? 0.5 : 0.95}
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {label.length > 7 ? `${label.slice(0, 6)}…` : label}
              </text>
            ) : null}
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
  modifiedIndices: PropTypes.arrayOf(PropTypes.number),
  keyLabels: PropTypes.arrayOf(PropTypes.string),
  interactive: PropTypes.bool,
  onToggleKey: PropTypes.func,
  height: PropTypes.number
}
