import zmkBehaviors from './data/zmk-behaviors.json'
import { encodeKeyBinding, findKeymapBlock } from './parser'

const BEHAVIORS_BY_CODE = Object.fromEntries(zmkBehaviors.map(b => [b.code, b]))

/**
 * Format a layer's encoded bindings into aligned rows matching the keyboard layout.
 * @param {Array} layout
 * @param {string[]} layer
 * @param {Object} [opts]
 * @returns {string}
 */
export function renderTable (layout, layer, opts = {}) {
  const {
    useQuotes = false,
    linePrefix = '',
    columnSeparator = ' '
  } = opts
  const minWidth = useQuotes ? 9 : 7

  const table = layer.reduce((rows, code, i) => {
    const key = layout[i]
    if (!key) return rows
    const rowIdx = typeof key.row === 'number' ? key.row : Math.max(0, Math.round(key.y))
    rows[rowIdx] = rows[rowIdx] || []
    if (typeof key.col === 'number') {
      rows[rowIdx][key.col] = code
    } else {
      rows[rowIdx].push(code)
    }
    return rows
  }, [])

  const compactRows = table.filter(Boolean)
  if (compactRows.length === 0) return ''

  const columns = Math.max(...compactRows.map(row => row.length))
  const columnIndices = Array.from({ length: columns }, (_, i) => i)
  const columnWidths = columnIndices.map(i =>
    Math.max(
      ...compactRows.map(row =>
        (row[i] || '').length + columnSeparator.length + (useQuotes ? 2 : 0)
      )
    )
  )

  return compactRows
    .map((row, rowIndex) => {
      const isLastRow = rowIndex === compactRows.length - 1
      return (
        linePrefix +
        columnIndices
          .map(i => {
            const noMoreValues = row.slice(i).every(col => col === undefined)
            const noFollowingValues = row.slice(i + 1).every(col => col === undefined)
            const padding = Math.max(minWidth, columnWidths[i])

            if (noMoreValues) return ''
            if (!row[i]) return ' '.repeat(padding + 1)
            const column = (useQuotes ? `"${row[i]}"` : row[i]).padStart(padding)
            const suffix = isLastRow && noFollowingValues ? '' : columnSeparator
            return column + suffix
          })
          .join('')
          .replace(/\s+$/, '')
      )
    })
    .join('\n')
}

/**
 * Collect unique `#include <...>` headers required by all behaviors used in a keymap.
 * @param {Object} keymap
 * @returns {string[]}
 */
export function collectRequiredHeaders (keymap) {
  const seen = new Set()
  const headers = []

  for (const layer of keymap.layers || []) {
    for (const binding of layer) {
      const behavior = BEHAVIORS_BY_CODE[binding?.value]
      if (!behavior?.includes) continue
      for (const inc of behavior.includes) {
        if (!seen.has(inc)) {
          seen.add(inc)
          headers.push(inc)
        }
      }
    }
  }

  return headers
}

function escapeDtsString (str) {
  return String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

function sanitizeNodeName (name, index) {
  const cleaned = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
  if (!cleaned) return index === 0 ? 'default_layer' : `layer_${index}`
  if (/^[0-9]/.test(cleaned)) return `layer_${cleaned}`
  return cleaned
}

function renderLayersBlock (layout, keymap, encodedLayers, preferDisplayName = true) {
  const names = keymap.layer_names || []
  const nodeNames = keymap.layer_node_names || []
  const nameProp = preferDisplayName ? 'display-name' : 'label'

  return encodedLayers
    .map((layer, i) => {
      const displayName = names[i] || `Layer ${i}`
      const nodeName = nodeNames[i] || (i === 0 ? 'default_layer' : sanitizeNodeName(displayName, i))
      const rendered = renderTable(layout, layer, {
        linePrefix: '                ',
        columnSeparator: ' '
      })

      return [
        `        ${nodeName} {`,
        `            ${nameProp} = "${escapeDtsString(displayName)}";`,
        '            bindings = <',
        rendered,
        '            >;',
        '        };'
      ].join('\n')
    })
    .join('\n\n')
}

/**
 * Generate a complete or surgically updated ZMK `.keymap` devicetree string.
 * @param {Array} layout
 * @param {Object} keymap
 * @param {string|null} [originalDts]
 * @param {{ preferDisplayName?: boolean }} [options]
 * @returns {string}
 */
export function generateKeymapDts (layout, keymap, originalDts = null, options = {}) {
  const { preferDisplayName = true } = options
  const encodedLayers = keymap.layers.map(layer => layer.map(encodeKeyBinding))
  const requiredHeaders = collectRequiredHeaders(keymap)
  const layersBlock = renderLayersBlock(layout, keymap, encodedLayers, preferDisplayName)

  if (originalDts && typeof originalDts === 'string') {
    let updated = originalDts

    // Ensure all required #include headers are present
    const missingHeaders = requiredHeaders.filter(h => !updated.includes(h))
    if (missingHeaders.length > 0) {
      const includeMatches = [...updated.matchAll(/^#include\s+<[^>]+>.*$/gm)]
      if (includeMatches.length > 0) {
        const lastInclude = includeMatches[includeMatches.length - 1]
        const insertPos = lastInclude.index + lastInclude[0].length
        updated =
          updated.slice(0, insertPos) +
          '\n' +
          missingHeaders.join('\n') +
          updated.slice(insertPos)
      } else {
        updated = `#include <behaviors.dtsi>\n${missingHeaders.join('\n')}\n\n${updated}`
      }
    }

    const block = findKeymapBlock(updated)
    if (block) {
      const replacement = `keymap {\n        compatible = "zmk,keymap";\n\n${layersBlock}\n    }`
      return updated.slice(0, block.start) + replacement + updated.slice(block.closeBrace + 1)
    }
  }

  return [
    '/*',
    ' * Copyright (c) 2024 The ZMK Contributors',
    ' *',
    ' * SPDX-License-Identifier: MIT',
    ' */',
    '',
    '#include <behaviors.dtsi>',
    ...requiredHeaders,
    '',
    '/ {',
    '    keymap {',
    '        compatible = "zmk,keymap";',
    '',
    layersBlock,
    '    };',
    '};',
    ''
  ].join('\n')
}

/**
 * Generate formatted `keymap.json` content.
 * @param {Array} layout
 * @param {Object} keymap
 * @returns {string}
 */
export function generateKeymapJson (layout, keymap) {
  const encodedLayers = keymap.layers.map(layer => layer.map(encodeKeyBinding))
  const base = JSON.stringify({ ...keymap, layers: null }, null, 2)
  const renderedLayers = encodedLayers.map(layer => {
    const rendered = renderTable(layout, layer, {
      useQuotes: true,
      linePrefix: '      ',
      columnSeparator: ','
    })
    return `[\n${rendered}\n    ]`
  })

  return base.replace('"layers": null', `"layers": [\n    ${renderedLayers.join(', ')}\n  ]`)
}
