import zmkBehaviors from './data/zmk-behaviors.json'
import { encodeKeyBinding, findBlockByPredicate, findKeymapBlock, findMatchingBrace } from './parser'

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

  const addBinding = binding => {
    const behavior = BEHAVIORS_BY_CODE[binding?.value]
    if (!behavior?.includes) return
    for (const inc of behavior.includes) {
      if (!seen.has(inc)) {
        seen.add(inc)
        headers.push(inc)
      }
    }
  }

  for (const layer of keymap.layers || []) {
    for (const binding of layer) addBinding(binding)
  }
  for (const sensors of keymap.layer_sensors || []) {
    for (const binding of sensors || []) addBinding(binding)
  }
  for (const combo of keymap.combos || []) {
    addBinding(combo.binding)
  }
  for (const macro of keymap.macros || []) {
    for (const binding of macro.bindings || []) addBinding(binding)
  }
  for (const beh of keymap.behaviors || []) {
    for (const binding of beh.props?.bindings || []) addBinding(binding)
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
  const sensors = keymap.layer_sensors || []
  const reservedLayers = keymap.reserved_layers || []
  const nameProp = preferDisplayName ? 'display-name' : 'label'

  const layerBlocks = encodedLayers
    .map((layer, i) => {
      const displayName = names[i] || `Layer ${i}`
      const nodeName = nodeNames[i] || (i === 0 ? 'default_layer' : sanitizeNodeName(displayName, i))
      const rendered = renderTable(layout, layer, {
        linePrefix: '                ',
        columnSeparator: ' '
      })

      const layerSensors = sensors[i] || []
      const sensorLine = layerSensors.length > 0
        ? `            sensor-bindings = <${layerSensors.map(encodeKeyBinding).join(' ')}>;`
        : null

      return [
        `        ${nodeName} {`,
        `            ${nameProp} = "${escapeDtsString(displayName)}";`,
        '            bindings = <',
        rendered,
        '            >;',
        ...(sensorLine ? [sensorLine] : []),
        '        };'
      ].join('\n')
    })

  const reservedBlocks = reservedLayers.map(nodeName => [
    `        ${sanitizeNodeName(nodeName, 0)} {`,
    '            status = "reserved";',
    '        };'
  ].join('\n'))

  return [...layerBlocks, ...reservedBlocks].join('\n\n')
}

function renderCombosBlock (combos = []) {
  if (!combos.length) return ''
  const children = combos.map((combo, idx) => {
    const nodeName = sanitizeNodeName(combo.name || `combo_${idx}`, idx)
    const lines = [
      `        ${nodeName} {`,
      `            key-positions = <${(combo.keyPositions || []).join(' ')}>;`,
      `            bindings = <${encodeKeyBinding(combo.binding)}>;`
    ]
    if (combo.timeoutMs !== null && combo.timeoutMs !== undefined && combo.timeoutMs !== '') {
      lines.push(`            timeout-ms = <${Number(combo.timeoutMs)}>;`)
    }
    if (combo.requirePriorIdleMs !== null && combo.requirePriorIdleMs !== undefined && combo.requirePriorIdleMs !== '') {
      lines.push(`            require-prior-idle-ms = <${Number(combo.requirePriorIdleMs)}>;`)
    }
    if (combo.slowRelease) {
      lines.push('            slow-release;')
    }
    if (combo.layers?.length > 0) {
      lines.push(`            layers = <${combo.layers.join(' ')}>;`)
    }
    lines.push('        };')
    return lines.join('\n')
  })

  return [
    '    combos {',
    '        compatible = "zmk,combos";',
    '',
    children.join('\n\n'),
    '    };'
  ].join('\n')
}

function renderConditionalLayersBlock (conditionalLayers = []) {
  if (!conditionalLayers.length) return ''
  const children = conditionalLayers.map((cl, idx) => {
    const nodeName = sanitizeNodeName(cl.name || `cond_layer_${idx}`, idx)
    return [
      `        ${nodeName} {`,
      `            if-layers = <${(cl.ifLayers || []).join(' ')}>;`,
      `            then-layer = <${Number(cl.thenLayer ?? 0)}>;`,
      '        };'
    ].join('\n')
  })

  return [
    '    conditional_layers {',
    '        compatible = "zmk,conditional-layers";',
    '',
    children.join('\n\n'),
    '    };'
  ].join('\n')
}

function renderMacroNode (macro, idx) {
  const bindName = (macro.bind || '').replace(/^&/, '') || `macro_${idx}`
  const nodeName = sanitizeNodeName(macro.node || bindName, idx)
  const header = bindName === nodeName ? `        ${nodeName} {` : `        ${bindName}: ${nodeName} {`
  const lines = [
    header,
    `            compatible = "${escapeDtsString(macro.compatible || 'zmk,behavior-macro')}";`,
    `            #binding-cells = <${Number(macro.bindingCells ?? 0)}>;`
  ]
  if (macro.label) {
    lines.push(`            label = "${escapeDtsString(macro.label)}";`)
  }
  if (macro.waitMs !== null && macro.waitMs !== undefined && macro.waitMs !== '') {
    lines.push(`            wait-ms = <${Number(macro.waitMs)}>;`)
  }
  if (macro.tapMs !== null && macro.tapMs !== undefined && macro.tapMs !== '') {
    lines.push(`            tap-ms = <${Number(macro.tapMs)}>;`)
  }
  const bindingsStr = (macro.bindings || []).map(encodeKeyBinding).join(' ')
  lines.push(`            bindings = <${bindingsStr}>;`)
  lines.push('        };')
  return lines.join('\n')
}

function renderBehaviorNode (beh, idx) {
  const bindName = (beh.bind || '').replace(/^&/, '') || `behavior_${idx}`
  const nodeName = sanitizeNodeName(beh.node || bindName, idx)
  const header = bindName === nodeName ? `        ${nodeName} {` : `        ${bindName}: ${nodeName} {`
  const p = beh.props || {}
  const lines = [
    header,
    `            compatible = "${escapeDtsString(beh.compatible || 'zmk,behavior-hold-tap')}";`,
    `            #binding-cells = <${Number(beh.bindingCells ?? 0)}>;`
  ]
  if (beh.label) {
    lines.push(`            label = "${escapeDtsString(beh.label)}";`)
  }
  if (p.bindings?.length > 0) {
    const formatted = p.bindings.map(b => `<${encodeKeyBinding(b)}>`).join(', ')
    lines.push(`            bindings = ${formatted};`)
  }
  if (p.tappingTermMs !== null && p.tappingTermMs !== undefined && p.tappingTermMs !== '') {
    lines.push(`            tapping-term-ms = <${Number(p.tappingTermMs)}>;`)
  }
  if (p.quickTapMs !== null && p.quickTapMs !== undefined && p.quickTapMs !== '') {
    lines.push(`            quick-tap-ms = <${Number(p.quickTapMs)}>;`)
  }
  if (p.requirePriorIdleMs !== null && p.requirePriorIdleMs !== undefined && p.requirePriorIdleMs !== '') {
    lines.push(`            require-prior-idle-ms = <${Number(p.requirePriorIdleMs)}>;`)
  }
  if (p.flavor) {
    lines.push(`            flavor = "${escapeDtsString(p.flavor)}";`)
  }
  if (p.holdWhileUndecided) lines.push('            hold-while-undecided;')
  if (p.holdWhileUndecidedLinger) lines.push('            hold-while-undecided-linger;')
  if (p.retroTap) lines.push('            retro-tap;')
  if (p.holdTriggerKeyPositions?.length > 0) {
    lines.push(`            hold-trigger-key-positions = <${p.holdTriggerKeyPositions.join(' ')}>;`)
  }
  if (p.holdTriggerOnRelease) lines.push('            hold-trigger-on-release;')
  if (p.mods) lines.push(`            mods = <${p.mods}>;`)
  if (p.keepMods) lines.push(`            keep-mods = <${p.keepMods}>;`)
  if (p.releaseAfterMs !== null && p.releaseAfterMs !== undefined && p.releaseAfterMs !== '') {
    lines.push(`            release-after-ms = <${Number(p.releaseAfterMs)}>;`)
  }
  if (p.quickRelease) lines.push('            quick-release;')
  if (p.lazy) lines.push('            lazy;')
  if (p.ignoreModifiers) lines.push('            ignore-modifiers;')
  if (p.continueList?.length > 0) {
    lines.push(`            continue-list = <${p.continueList.join(' ')}>;`)
  }
  if (p.tapMs !== null && p.tapMs !== undefined && p.tapMs !== '') {
    lines.push(`            tap-ms = <${Number(p.tapMs)}>;`)
  }
  if (p.toggleMode) {
    lines.push(`            toggle-mode = "${escapeDtsString(p.toggleMode)}";`)
  }
  lines.push('        };')
  return lines.join('\n')
}

function renderBehaviorsBlock (behaviors = [], macros = []) {
  if (!behaviors.length && !macros.length) return ''
  const children = [
    ...behaviors.map((b, i) => renderBehaviorNode(b, i)),
    ...macros.map((m, i) => renderMacroNode(m, i))
  ]
  return [
    '    behaviors {',
    children.join('\n\n'),
    '    };'
  ].join('\n')
}

function renderInputListenersBlock (inputListeners = []) {
  if (!inputListeners.length) return ''
  return inputListeners.map(item => {
    const procs = (item.processors || []).map(encodeKeyBinding).join(' ')
    return [
      `${item.listener} {`,
      `    input-processors = <${procs}>;`,
      '};'
    ].join('\n')
  }).join('\n\n')
}

function renderReconfigurationsBlock (reconfigurations = [], inputListeners = []) {
  const reconfBlocks = reconfigurations.map(rec => {
    const p = rec.props || {}
    const lines = [`${rec.bind} {`]
    if (p.tappingTermMs !== null && p.tappingTermMs !== undefined && p.tappingTermMs !== '') {
      lines.push(`    tapping-term-ms = <${Number(p.tappingTermMs)}>;`)
    }
    if (p.quickTapMs !== null && p.quickTapMs !== undefined && p.quickTapMs !== '') {
      lines.push(`    quick-tap-ms = <${Number(p.quickTapMs)}>;`)
    }
    if (p.requirePriorIdleMs !== null && p.requirePriorIdleMs !== undefined && p.requirePriorIdleMs !== '') {
      lines.push(`    require-prior-idle-ms = <${Number(p.requirePriorIdleMs)}>;`)
    }
    if (p.releaseAfterMs !== null && p.releaseAfterMs !== undefined && p.releaseAfterMs !== '') {
      lines.push(`    release-after-ms = <${Number(p.releaseAfterMs)}>;`)
    }
    if (p.flavor) lines.push(`    flavor = "${escapeDtsString(p.flavor)}";`)
    if (p.toggleMode) lines.push(`    toggle-mode = "${escapeDtsString(p.toggleMode)}";`)
    if (p.quickRelease) lines.push('    quick-release;')
    if (p.lazy) lines.push('    lazy;')
    if (p.ignoreModifiers) lines.push('    ignore-modifiers;')
    if (p.retroTap) lines.push('    retro-tap;')
    if (p.holdWhileUndecided) lines.push('    hold-while-undecided;')
    if (lines.length === 1 && rec.rawBody) {
      lines.push(`    ${rec.rawBody}`)
    }
    lines.push('};')
    return lines.join('\n')
  })
  const listenerBlock = renderInputListenersBlock(inputListeners)
  return [...reconfBlocks, ...(listenerBlock ? [listenerBlock] : [])].join('\n\n')
}

function replaceOrInsertRootChild (dts, predicate, renderedBlock) {
  const existing = findBlockByPredicate(dts, predicate)
  if (existing) {
    let end = existing.closeBrace + 1
    if (dts[end] === ';') end++
    if (!renderedBlock) {
      return dts.slice(0, existing.start).replace(/[ \t]+$/, '') + dts.slice(end).replace(/^\n+/, '\n')
    }
    return dts.slice(0, existing.start).replace(/[ \t]+$/, '') + renderedBlock + (dts[end] === '\n' ? '' : '\n') + dts.slice(end)
  }

  if (!renderedBlock) return dts

  const keymapBlock = findKeymapBlock(dts)
  if (keymapBlock) {
    const insertAt = keymapBlock.start
    return dts.slice(0, insertAt).replace(/[ \t]+$/, '') + renderedBlock + '\n\n    ' + dts.slice(insertAt)
  }
  return `${dts}\n${renderedBlock}\n`
}

function replaceReconfigurations (dts, reconfigurations = [], inputListeners = []) {
  let updated = dts
  const refRegex = /(?:^|\n)\s*(&[A-Za-z0-9_-]+)\s*\{/g
  const ranges = []
  let match
  while ((match = refRegex.exec(updated)) !== null) {
    const start = match.index + (match[0].startsWith('\n') ? 1 : 0)
    const openBrace = match.index + match[0].length - 1
    const closeBrace = findMatchingBrace(updated, openBrace)
    if (closeBrace !== -1) {
      let end = closeBrace + 1
      if (updated[end] === ';') end++
      ranges.push({ start, end })
    }
  }
  for (let i = ranges.length - 1; i >= 0; i--) {
    updated = updated.slice(0, ranges[i].start) + updated.slice(ranges[i].end)
  }
  const rendered = renderReconfigurationsBlock(reconfigurations, inputListeners)
  if (!rendered) return updated.trimEnd() + '\n'
  return `${updated.trimEnd()}\n\n${rendered}\n`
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
  const dirty = keymap.dirtySections || {}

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

    if (dirty.behaviors || dirty.macros) {
      updated = replaceOrInsertRootChild(
        updated,
        (_, nodeName) => nodeName === 'behaviors',
        renderBehaviorsBlock(keymap.behaviors || [], keymap.macros || [])
      )
    }

    if (dirty.combos) {
      updated = replaceOrInsertRootChild(
        updated,
        body => /compatible\s*=\s*"zmk,combos"\s*;/.test(body),
        renderCombosBlock(keymap.combos || [])
      )
    }

    if (dirty.conditionalLayers) {
      updated = replaceOrInsertRootChild(
        updated,
        body => /compatible\s*=\s*"zmk,conditional-layers"\s*;/.test(body),
        renderConditionalLayersBlock(keymap.conditionalLayers || [])
      )
    }

    if (dirty.reconfigurations || dirty.inputListeners) {
      updated = replaceReconfigurations(updated, keymap.reconfigurations || [], keymap.inputListeners || [])
    }

    const block = findKeymapBlock(updated)
    if (block) {
      const replacement = `keymap {\n        compatible = "zmk,keymap";\n\n${layersBlock}\n    }`
      return updated.slice(0, block.start) + replacement + updated.slice(block.closeBrace + 1)
    }
  }

  const extraSections = [
    renderBehaviorsBlock(keymap.behaviors || [], keymap.macros || []),
    renderCombosBlock(keymap.combos || []),
    renderConditionalLayersBlock(keymap.conditionalLayers || [])
  ].filter(Boolean)

  const reconfigBlock = renderReconfigurationsBlock(keymap.reconfigurations || [], keymap.inputListeners || [])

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
    ...extraSections.flatMap(sec => [sec, '']),
    '    keymap {',
    '        compatible = "zmk,keymap";',
    '',
    layersBlock,
    '    };',
    '};',
    ...(reconfigBlock ? ['', reconfigBlock] : []),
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
