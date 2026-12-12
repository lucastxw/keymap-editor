import zmkBehaviors from './data/zmk-behaviors.json'

const BEHAVIOR_SET = new Set(zmkBehaviors.map(b => b.code))

/**
 * Strip C-style line and block comments from devicetree source.
 * Preserves string literals so URLs or quotes inside strings are untouched.
 * @param {string} source
 * @returns {string}
 */
export function stripComments (source) {
  let out = ''
  let i = 0
  let inString = false

  while (i < source.length) {
    const ch = source[i]
    const next = source[i + 1]

    if (inString) {
      out += ch
      if (ch === '\\' && i + 1 < source.length) {
        out += source[i + 1]
        i += 2
        continue
      }
      if (ch === '"') {
        inString = false
      }
      i++
      continue
    }

    if (ch === '"') {
      inString = true
      out += ch
      i++
    } else if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i++
    } else if (ch === '/' && next === '*') {
      i += 2
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n'
        i++
      }
      i += 2
    } else {
      out += ch
      i++
    }
  }

  return out
}

/**
 * Split a string on top-level separator characters, ignoring separators inside parentheses.
 * @param {string} input
 * @param {RegExp} separatorPattern
 * @returns {string[]}
 */
export function splitTopLevel (input, separatorPattern) {
  const parts = []
  let depth = 0
  let current = ''

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (ch === '(') {
      depth++
      current += ch
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1)
      current += ch
    } else if (depth === 0 && separatorPattern.test(ch)) {
      if (current.trim().length > 0) {
        parts.push(current.trim())
      }
      current = ''
    } else {
      current += ch
    }
  }

  if (current.trim().length > 0) {
    parts.push(current.trim())
  }

  return parts
}

function splitCallExpression (code) {
  const openIdx = code.indexOf('(')
  if (openIdx === -1 || !code.endsWith(')')) {
    return { value: code.trim(), inner: '' }
  }

  let depth = 0
  for (let i = openIdx; i < code.length; i++) {
    if (code[i] === '(') depth++
    else if (code[i] === ')') depth--
    if (depth === 0 && i < code.length - 1) {
      return { value: code.trim(), inner: '' }
    }
  }

  return {
    value: code.slice(0, openIdx).trim(),
    inner: code.slice(openIdx + 1, -1)
  }
}

/**
 * Normalize legacy ZMK behavior aliases (e.g. &reset -> &sys_reset).
 * @param {string} code
 * @returns {string}
 */
export function normalizeBehaviorCode (code) {
  if (code === '&reset' && !BEHAVIOR_SET.has('&reset')) {
    return '&sys_reset'
  }
  return code
}

/**
 * Parse a single ZMK binding string (e.g. "&mt LSHFT A" or "&kp LA(LC(TAB))")
 * into a tree of { value, params }.
 * @param {string} binding
 * @param {Record<string, number>} [defines]
 * @returns {{ value: string, params: Array }}
 */
export function parseKeyBinding (binding, defines = {}) {
  function resolveDefine (val) {
    if (Object.prototype.hasOwnProperty.call(defines, val)) {
      return String(defines[val])
    }
    return val
  }

  function parseParam (code) {
    const { value, inner } = splitCallExpression(code)
    const params = inner
      ? splitTopLevel(inner, /,/).map(parseParam)
      : []

    return {
      value: params.length === 0 ? resolveDefine(value) : value,
      params
    }
  }

  const trimmed = String(binding || '').trim()
  const match = trimmed.match(/^(&[A-Za-z0-9_-]+)/)
  if (!match) {
    return { value: trimmed || '&none', params: [] }
  }

  const value = normalizeBehaviorCode(match[1])
  const rest = trimmed.slice(match[1].length).trim()
  const params = rest ? splitTopLevel(rest, /\s/).map(parseParam) : []

  return { value, params }
}

/**
 * Encode a parsed parameter node back to ZMK devicetree syntax.
 * @param {{ value: string|number, params?: Array }} parsed
 * @returns {string}
 */
export function encodeBindValue (parsed) {
  const params = (parsed?.params || []).map(encodeBindValue)
  const paramString = params.length > 0 ? `(${params.join(',')})` : ''
  return `${parsed?.value ?? ''}${paramString}`
}

/**
 * Encode a parsed binding object back to a ZMK binding string.
 * @param {{ value: string, params?: Array }} parsed
 * @returns {string}
 */
export function encodeKeyBinding (parsed) {
  const { value = '&none', params = [] } = parsed || {}
  return `${value} ${params.map(encodeBindValue).join(' ')}`.trim()
}

/**
 * Find the matching closing brace index for an opening '{' at startIdx.
 * @param {string} text
 * @param {number} startIdx
 * @returns {number}
 */
export function findMatchingBrace (text, startIdx) {
  let depth = 0
  let inString = false

  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
    } else if (ch === '{') {
      depth++
    } else if (ch === '}') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/**
 * Locate the first node block `{ ... }` whose direct properties match `predicate`.
 * @param {string} cleanDts
 * @param {(body: string, nodeName: string) => boolean} predicate
 * @returns {{ start: number, openBrace: number, closeBrace: number, body: string, nodeName: string } | null}
 */
export function findBlockByPredicate (cleanDts, predicate) {
  const nodeRegex = /\b([A-Za-z0-9_-]+)\s*\{/g
  let match

  while ((match = nodeRegex.exec(cleanDts)) !== null) {
    const openBrace = match.index + match[0].length - 1
    const closeBrace = findMatchingBrace(cleanDts, openBrace)
    if (closeBrace === -1) continue

    const body = cleanDts.slice(openBrace + 1, closeBrace)
    if (predicate(body, match[1])) {
      return {
        start: match.index,
        openBrace,
        closeBrace,
        body,
        nodeName: match[1]
      }
    }
  }

  return null
}

/**
 * Locate the `keymap { ... }` node containing `compatible = "zmk,keymap";`.
 * @param {string} cleanDts
 * @returns {{ start: number, openBrace: number, closeBrace: number, body: string } | null}
 */
export function findKeymapBlock (cleanDts) {
  return findBlockByPredicate(cleanDts, body => /compatible\s*=\s*"zmk,keymap"\s*;/.test(body))
}

function parseDefines (cleanDts) {
  const defines = {}
  const defineRegex = /^\s*#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+(\d+)\b/gm
  let match
  while ((match = defineRegex.exec(cleanDts)) !== null) {
    defines[match[1]] = Number(match[2])
  }
  return defines
}

/**
 * Iterate direct child nodes inside a devicetree block body without descending into grandchildren.
 */
function parseDirectChildNodes (body) {
  const children = []
  const childRegex = /(?:([A-Za-z0-9_-]+)\s*:\s*)?([A-Za-z0-9_-]+)\s*\{/g
  let pos = 0

  while (pos < body.length) {
    childRegex.lastIndex = pos
    const match = childRegex.exec(body)
    if (!match) break

    const alias = match[1] || null
    const nodeName = match[2]
    const openBrace = match.index + match[0].length - 1
    const closeBrace = findMatchingBrace(body, openBrace)
    if (closeBrace === -1) break

    children.push({
      alias,
      nodeName,
      start: match.index,
      openBrace,
      closeBrace,
      body: body.slice(openBrace + 1, closeBrace)
    })

    pos = closeBrace + 1
  }

  return children
}

function parseNumberList (raw, defines = {}) {
  return String(raw || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(tok => {
      const resolved = Object.prototype.hasOwnProperty.call(defines, tok) ? defines[tok] : tok
      const n = Number(resolved)
      return Number.isFinite(n) ? n : null
    })
    .filter(n => n !== null)
}

function parseSingleNumberProp (body, propName, defines = {}) {
  const m = body.match(new RegExp(`${propName}\\s*=\\s*<([^>]+)>\\s*;`))
  if (!m) return null
  const nums = parseNumberList(m[1], defines)
  return nums.length > 0 ? nums[0] : null
}

function parseStringProp (body, propName) {
  const m = body.match(new RegExp(`${propName}\\s*=\\s*"([^"]*)"\\s*;`))
  return m ? m[1] : null
}

function parseAngleBindings (raw, defines = {}) {
  const cleaned = String(raw || '').replace(/>\s*,\s*</g, ' ')
  return tokenizeBindingsBlock(cleaned).map(b => parseKeyBinding(b, defines))
}

function parseCombos (cleanDts, defines = {}) {
  const block = findBlockByPredicate(cleanDts, body => /compatible\s*=\s*"zmk,combos"\s*;/.test(body))
  if (!block) return []

  return parseDirectChildNodes(block.body).map((child, idx) => {
    const keyPosMatch = child.body.match(/key-positions\s*=\s*<([\s\S]*?)>\s*;/)
    const bindingsMatch = child.body.match(/bindings\s*=\s*<([\s\S]*?)>\s*;/)
    const layersMatch = child.body.match(/layers\s*=\s*<([\s\S]*?)>\s*;/)
    const parsedBindings = bindingsMatch ? parseAngleBindings(bindingsMatch[1], defines) : []

    return {
      id: `combo-${idx}-${child.nodeName}`,
      name: child.nodeName,
      keyPositions: keyPosMatch ? parseNumberList(keyPosMatch[1], defines) : [],
      binding: parsedBindings[0] || { value: '&none', params: [] },
      timeoutMs: parseSingleNumberProp(child.body, 'timeout-ms', defines),
      requirePriorIdleMs: parseSingleNumberProp(child.body, 'require-prior-idle-ms', defines),
      slowRelease: /\bslow-release\s*;/.test(child.body),
      layers: layersMatch ? parseNumberList(layersMatch[1], defines) : []
    }
  })
}

function parseConditionalLayers (cleanDts, defines = {}) {
  const block = findBlockByPredicate(cleanDts, body => /compatible\s*=\s*"zmk,conditional-layers"\s*;/.test(body))
  if (!block) return []

  return parseDirectChildNodes(block.body).map((child, idx) => {
    const ifMatch = child.body.match(/if-layers\s*=\s*<([\s\S]*?)>\s*;/)
    const thenLayer = parseSingleNumberProp(child.body, 'then-layer', defines)

    return {
      id: `cond-${idx}-${child.nodeName}`,
      name: child.nodeName,
      ifLayers: ifMatch ? parseNumberList(ifMatch[1], defines) : [],
      thenLayer: thenLayer !== null ? thenLayer : 0
    }
  })
}

function parseBehaviorsAndMacros (cleanDts, defines = {}) {
  const macros = []
  const behaviors = []
  const block = findBlockByPredicate(cleanDts, (_, nodeName) => nodeName === 'behaviors')
  if (!block) return { macros, behaviors }

  parseDirectChildNodes(block.body).forEach((child, idx) => {
    const compatible = parseStringProp(child.body, 'compatible') || ''
    const cells = parseSingleNumberProp(child.body, '#binding-cells', defines) ?? 0
    const bindName = child.alias || child.nodeName
    const bind = `&${bindName}`
    const label = parseStringProp(child.body, 'label') || parseStringProp(child.body, 'display-name') || ''
    const bindingsMatch = child.body.match(/bindings\s*=\s*<([\s\S]*?)>\s*;/)
    const parsedBindings = bindingsMatch ? parseAngleBindings(bindingsMatch[1], defines) : []

    if (compatible.startsWith('zmk,behavior-macro')) {
      macros.push({
        id: `macro-${idx}-${bindName}`,
        bind,
        node: child.nodeName,
        label,
        compatible,
        bindingCells: cells,
        waitMs: parseSingleNumberProp(child.body, 'wait-ms', defines),
        tapMs: parseSingleNumberProp(child.body, 'tap-ms', defines),
        bindings: parsedBindings
      })
      return
    }

    if (!compatible) return

    const holdTriggerMatch = child.body.match(/hold-trigger-key-positions\s*=\s*<([\s\S]*?)>\s*;/)
    const continueMatch = child.body.match(/continue-list\s*=\s*<([\s\S]*?)>\s*;/)
    const modsMatch = child.body.match(/mods\s*=\s*<([\s\S]*?)>\s*;/)
    const keepModsMatch = child.body.match(/keep-mods\s*=\s*<([\s\S]*?)>\s*;/)

    behaviors.push({
      id: `behavior-${idx}-${bindName}`,
      bind,
      node: child.nodeName,
      label,
      compatible,
      bindingCells: cells,
      props: {
        bindings: parsedBindings,
        tappingTermMs: parseSingleNumberProp(child.body, 'tapping-term-ms', defines),
        quickTapMs: parseSingleNumberProp(child.body, 'quick-tap-ms', defines),
        requirePriorIdleMs: parseSingleNumberProp(child.body, 'require-prior-idle-ms', defines),
        flavor: parseStringProp(child.body, 'flavor'),
        holdWhileUndecided: /\bhold-while-undecided\s*;/.test(child.body),
        holdWhileUndecidedLinger: /\bhold-while-undecided-linger\s*;/.test(child.body),
        retroTap: /\bretro-tap\s*;/.test(child.body),
        holdTriggerKeyPositions: holdTriggerMatch ? parseNumberList(holdTriggerMatch[1], defines) : [],
        holdTriggerOnRelease: /\bhold-trigger-on-release\s*;/.test(child.body),
        mods: modsMatch ? modsMatch[1].trim() : '',
        keepMods: keepModsMatch ? keepModsMatch[1].trim() : '',
        releaseAfterMs: parseSingleNumberProp(child.body, 'release-after-ms', defines),
        quickRelease: /\bquick-release\s*;/.test(child.body),
        lazy: /\blazy\s*;/.test(child.body),
        ignoreModifiers: /\bignore-modifiers\s*;/.test(child.body),
        continueList: continueMatch ? continueMatch[1].trim().split(/\s+/).filter(Boolean) : [],
        tapMs: parseSingleNumberProp(child.body, 'tap-ms', defines),
        toggleMode: parseStringProp(child.body, 'toggle-mode') || ''
      }
    })
  })

  return { macros, behaviors }
}

function parseReconfigurations (cleanDts, defines = {}) {
  const reconfigurations = []
  const inputListeners = []
  const refRegex = /(?:^|[\s;}])(&[A-Za-z0-9_-]+)\s*\{/g
  let match

  while ((match = refRegex.exec(cleanDts)) !== null) {
    const bind = match[1]
    const openBrace = match.index + match[0].length - 1
    const closeBrace = findMatchingBrace(cleanDts, openBrace)
    if (closeBrace === -1) continue

    const body = cleanDts.slice(openBrace + 1, closeBrace)
    const inputProcMatch = body.match(/input-processors\s*=\s*<([\s\S]*?)>\s*;/)
    if (inputProcMatch) {
      const processors = tokenizeBindingsBlock(inputProcMatch[1]).map(p => parseKeyBinding(p, defines))
      inputListeners.push({
        id: `listener-${inputListeners.length}-${bind.slice(1)}`,
        listener: bind,
        processors
      })
      continue
    }

    const props = {}
    const tappingTerm = parseSingleNumberProp(body, 'tapping-term-ms', defines)
    if (tappingTerm !== null) props.tappingTermMs = tappingTerm
    const quickTap = parseSingleNumberProp(body, 'quick-tap-ms', defines)
    if (quickTap !== null) props.quickTapMs = quickTap
    const requirePriorIdle = parseSingleNumberProp(body, 'require-prior-idle-ms', defines)
    if (requirePriorIdle !== null) props.requirePriorIdleMs = requirePriorIdle
    const releaseAfter = parseSingleNumberProp(body, 'release-after-ms', defines)
    if (releaseAfter !== null) props.releaseAfterMs = releaseAfter
    const flavor = parseStringProp(body, 'flavor')
    if (flavor) props.flavor = flavor
    const toggleMode = parseStringProp(body, 'toggle-mode')
    if (toggleMode) props.toggleMode = toggleMode
    if (/\bquick-release\s*;/.test(body)) props.quickRelease = true
    if (/\blazy\s*;/.test(body)) props.lazy = true
    if (/\bignore-modifiers\s*;/.test(body)) props.ignoreModifiers = true
    if (/\bretro-tap\s*;/.test(body)) props.retroTap = true
    if (/\bhold-while-undecided\s*;/.test(body)) props.holdWhileUndecided = true

    reconfigurations.push({
      id: `reconfig-${reconfigurations.length}-${bind.slice(1)}`,
      bind,
      props,
      rawBody: body.trim()
    })
  }

  return { reconfigurations, inputListeners }
}

export function buildCustomBehaviorsMap (behaviors = [], macros = []) {
  const custom = {}

  for (const b of behaviors) {
    const cells = Number(b.bindingCells ?? 0)
    let params = Array.from({ length: cells }, (_, idx) => `param${idx + 1}`)
    if (b.compatible === 'zmk,behavior-hold-tap' && cells === 2) {
      params = ['code', 'code']
    } else if (b.compatible === 'zmk,behavior-sticky-key' && cells === 1) {
      params = ['code']
    } else if (b.compatible === 'zmk,behavior-toggle-layer' && cells === 1) {
      params = ['layer']
    }
    custom[b.bind] = {
      code: b.bind,
      name: b.label || b.node || b.bind.slice(1),
      params
    }
  }

  for (const m of macros) {
    const cells = Number(m.bindingCells ?? 0)
    custom[m.bind] = {
      code: m.bind,
      name: m.label || m.node || m.bind.slice(1),
      params: Array.from({ length: cells }, () => 'code')
    }
  }

  return custom
}

/**
 * Split a `bindings = < ... >` body into individual `&behavior ...` strings.
 * @param {string} bindingsContent
 * @returns {string[]}
 */
export function tokenizeBindingsBlock (bindingsContent) {
  const tokens = []
  let depth = 0
  let current = ''
  const normalized = bindingsContent.replace(/\s+/g, ' ').trim()

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]
    if (ch === '(') {
      depth++
      current += ch
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1)
      current += ch
    } else if (ch === '&' && depth === 0) {
      if (current.trim()) {
        tokens.push(current.trim())
      }
      current = '&'
    } else {
      current += ch
    }
  }

  if (current.trim()) {
    tokens.push(current.trim())
  }

  return tokens
}

/**
 * Parse a ZMK `.keymap` devicetree file into editor keymap state.
 * @param {string} dtsText
 * @returns {{ keymap: Object, rawDts: string }}
 */
export function parseKeymapDts (dtsText) {
  const cleanDts = stripComments(dtsText)
  const keymapBlock = findKeymapBlock(cleanDts)

  if (!keymapBlock) {
    throw new Error('Could not find a `zmk,keymap` node in the .keymap file.')
  }

  const defines = parseDefines(cleanDts)
  const combos = parseCombos(cleanDts, defines)
  const conditionalLayers = parseConditionalLayers(cleanDts, defines)
  const { macros, behaviors } = parseBehaviorsAndMacros(cleanDts, defines)
  const { reconfigurations, inputListeners } = parseReconfigurations(cleanDts, defines)
  const customBehaviors = buildCustomBehaviorsMap(behaviors, macros)
  const body = keymapBlock.body

  const layerNames = []
  const layerNodeNames = []
  const layers = []
  const layerSensors = []
  const reservedLayers = []

  const childNodeRegex = /\b([A-Za-z0-9_-]+)\s*\{/g
  let pos = 0

  while (pos < body.length) {
    childNodeRegex.lastIndex = pos
    const match = childNodeRegex.exec(body)
    if (!match) break

    const nodeName = match[1]
    const openBrace = match.index + match[0].length - 1
    const closeBrace = findMatchingBrace(body, openBrace)
    if (closeBrace === -1) break

    const nodeBody = body.slice(openBrace + 1, closeBrace)
    const bindingsMatch = nodeBody.match(/bindings\s*=\s*<([\s\S]*?)>\s*;/)

    if (bindingsMatch) {
      const displayNameMatch =
        nodeBody.match(/display-name\s*=\s*"([^"]*)"\s*;/) ||
        nodeBody.match(/label\s*=\s*"([^"]*)"\s*;/)

      const layerName = displayNameMatch ? displayNameMatch[1] : nodeName
      const rawBindings = tokenizeBindingsBlock(bindingsMatch[1])
      const parsedLayer = rawBindings.map(b => parseKeyBinding(b, defines))

      const sensorsMatch = nodeBody.match(/sensor-bindings\s*=\s*<([\s\S]*?)>\s*;/)
      const parsedSensors = sensorsMatch
        ? tokenizeBindingsBlock(sensorsMatch[1]).map(b => parseKeyBinding(b, defines))
        : []

      layerNames.push(layerName)
      layerNodeNames.push(nodeName)
      layers.push(parsedLayer)
      layerSensors.push(parsedSensors)
    } else if (/status\s*=\s*"reserved"\s*;/.test(nodeBody)) {
      reservedLayers.push(nodeName)
    }

    pos = closeBrace + 1
  }

  if (layers.length === 0) {
    throw new Error('No layers with `bindings = < ... >;` were found inside `zmk,keymap`.')
  }

  return {
    keymap: {
      layer_names: layerNames,
      layer_node_names: layerNodeNames,
      layers,
      layer_sensors: layerSensors,
      reserved_layers: reservedLayers,
      combos,
      conditionalLayers,
      macros,
      behaviors,
      reconfigurations,
      inputListeners,
      customBehaviors,
      dirtySections: {}
    },
    rawDts: dtsText
  }
}

/**
 * Parse a legacy `keymap.json` object into editor keymap state.
 * @param {Object} keymapJson
 */
export function parseKeymapJson (keymapJson) {
  if (!keymapJson || !Array.isArray(keymapJson.layers)) {
    throw new Error('Invalid keymap.json: missing "layers" array.')
  }

  const layers = keymapJson.layers.map(layer =>
    layer.map(binding => (typeof binding === 'string' ? parseKeyBinding(binding) : binding))
  )

  return {
    ...keymapJson,
    layer_names: keymapJson.layer_names || layers.map((_, i) => `Layer ${i}`),
    layers,
    layer_sensors: keymapJson.layer_sensors || layers.map(() => []),
    reserved_layers: keymapJson.reserved_layers || [],
    combos: keymapJson.combos || [],
    conditionalLayers: keymapJson.conditionalLayers || [],
    macros: keymapJson.macros || [],
    behaviors: keymapJson.behaviors || [],
    reconfigurations: keymapJson.reconfigurations || [],
    customBehaviors: keymapJson.customBehaviors || {},
    dirtySections: keymapJson.dirtySections || {}
  }
}

function normalizeLayoutArray (rawLayout) {
  return rawLayout.map((key, idx) => {
    if (typeof key.x !== 'number' || typeof key.y !== 'number') {
      throw new Error(`Invalid layout key at index ${idx}: missing numeric x/y position.`)
    }
    return {
      ...key,
      u: key.u ?? key.w ?? 1,
      h: key.h ?? 1
    }
  })
}

/**
 * Parse all physical layouts from a ZMK `info.json` or `<keyboard>.json`.
 * @param {Object|Array} layoutJson
 * @returns {{ layoutNames: string[], layouts: Record<string, Array>, defaultLayoutName: string }}
 */
export function parseLayoutJsonAll (layoutJson) {
  if (Array.isArray(layoutJson)) {
    const normalized = normalizeLayoutArray(layoutJson)
    return {
      layoutNames: ['default'],
      layouts: { default: normalized },
      defaultLayoutName: 'default'
    }
  }

  if (layoutJson && typeof layoutJson === 'object' && layoutJson.layouts) {
    const layouts = {}
    const layoutNames = []
    for (const [name, entry] of Object.entries(layoutJson.layouts)) {
      if (Array.isArray(entry?.layout) && entry.layout.length > 0) {
        layouts[name] = normalizeLayoutArray(entry.layout)
        layoutNames.push(name)
      }
    }
    if (layoutNames.length > 0) {
      const defaultLayoutName =
        (layouts.default && 'default') ||
        (layouts.default_layout && 'default_layout') ||
        (layouts.LAYOUT && 'LAYOUT') ||
        layoutNames[0]
      return { layoutNames, layouts, defaultLayoutName }
    }
  }

  throw new Error('Invalid layout JSON: could not find a non-empty `layouts.*.layout` array.')
}

/**
 * Parse a ZMK `info.json` or `<keyboard>.json` layout definition into a key array.
 * @param {Object|Array} layoutJson
 * @returns {Array}
 */
export function parseLayoutJson (layoutJson) {
  const { layouts, defaultLayoutName } = parseLayoutJsonAll(layoutJson)
  return layouts[defaultLayoutName]
}

const LAYER_PARAM_BEHAVIORS = new Set(['&mo', '&lt', '&to', '&tog', '&sl'])

/**
 * Remap layer index references across layers, combos, and conditional layers after reordering/deleting layers.
 * @param {Object} keymap
 * @param {Record<number, number>} indexMap
 */
export function remapLayerIndices (keymap, indexMap) {
  const remapVal = val => {
    const num = Number(val)
    if (Number.isInteger(num) && Object.prototype.hasOwnProperty.call(indexMap, num)) {
      return String(indexMap[num])
    }
    return val
  }

  const remapBinding = binding => {
    if (!binding || !LAYER_PARAM_BEHAVIORS.has(binding.value)) return binding
    const params = [...(binding.params || [])]
    if (params.length > 0) {
      params[0] = { ...params[0], value: remapVal(params[0].value) }
    }
    return { ...binding, params }
  }

  const layers = (keymap.layers || []).map(layer => layer.map(remapBinding))
  const combos = (keymap.combos || []).map(c => ({
    ...c,
    binding: remapBinding(c.binding),
    layers: (c.layers || [])
      .map(l => (Object.prototype.hasOwnProperty.call(indexMap, l) ? indexMap[l] : l))
      .filter(l => l !== null && l !== undefined)
  }))
  const conditionalLayers = (keymap.conditionalLayers || []).map(cl => ({
    ...cl,
    ifLayers: (cl.ifLayers || [])
      .map(l => (Object.prototype.hasOwnProperty.call(indexMap, l) ? indexMap[l] : l))
      .filter(l => l !== null && l !== undefined),
    thenLayer: Object.prototype.hasOwnProperty.call(indexMap, cl.thenLayer)
      ? indexMap[cl.thenLayer]
      : cl.thenLayer
  }))

  return {
    ...keymap,
    layers,
    combos,
    conditionalLayers
  }
}

/**
 * Detect deprecated or incomplete ZMK devicetree syntax.
 * @param {string|null} dtsText
 * @param {Object|null} keymap
 * @returns {Array<{ id: string, severity: 'warning'|'error', title: string, description: string, autoFixable: boolean }>}
 */
export function detectDeprecations (dtsText, keymap) {
  const warnings = []
  const clean = dtsText ? stripComments(dtsText) : ''

  if (clean && /(^|[\s<])&reset\b/.test(clean)) {
    warnings.push({
      id: 'legacy-reset',
      severity: 'warning',
      title: 'Deprecated &reset behavior',
      description: 'ZMK removed &reset in Zephyr 3.2+. Replace &reset with &sys_reset.',
      autoFixable: true
    })
  }

  if (clean && /\bglobal-quick-tap\s*;/.test(clean)) {
    warnings.push({
      id: 'global-quick-tap',
      severity: 'warning',
      title: 'Deprecated global-quick-tap property',
      description: 'global-quick-tap was replaced by require-prior-idle-ms = <...> in hold-tap behaviors.',
      autoFixable: false
    })
  }

  if (clean) {
    const keymapBlock = findKeymapBlock(clean)
    if (keymapBlock && /\blabel\s*=\s*"[^"]*"\s*;/.test(keymapBlock.body)) {
      warnings.push({
        id: 'layer-label-prop',
        severity: 'warning',
        title: 'Legacy layer label property',
        description: 'Keymap layers should use display-name = "..." instead of label = "..." in modern ZMK.',
        autoFixable: true
      })
    }
  }

  if (keymap?.layers) {
    let missingBtArg = false
    for (const layer of keymap.layers) {
      for (const b of layer) {
        if (
          b?.value === '&bt' &&
          (b.params?.[0]?.value === 'BT_SEL' || b.params?.[0]?.value === 'BT_DISC') &&
          b.params.length < 2
        ) {
          missingBtArg = true
        }
      }
    }
    if (missingBtArg) {
      warnings.push({
        id: 'bt-missing-index',
        severity: 'error',
        title: 'BT_SEL / BT_DISC missing profile index',
        description: 'ZMK requires a 0-indexed profile number (e.g. &bt BT_SEL 0).',
        autoFixable: true
      })
    }
  }

  return warnings
}

/**
 * Generate a clean grid layout when a `.keymap` is loaded without a layout JSON.
 * @param {number} keyCount
 * @returns {Array}
 */
export function generateFallbackLayout (keyCount) {
  let cols = 12
  if (keyCount <= 38) cols = 10
  else if (keyCount <= 48) cols = 12
  else if (keyCount <= 64) cols = 14
  else cols = 15

  const fullRows = Math.floor(keyCount / cols)
  const remainder = keyCount % cols
  const layout = []

  for (let r = 0; r < fullRows; r++) {
    for (let c = 0; c < cols; c++) {
      layout.push({ row: r, col: c, x: c, y: r, u: 1, h: 1 })
    }
  }

  if (remainder > 0) {
    const startX = (cols - remainder) / 2
    for (let c = 0; c < remainder; c++) {
      layout.push({ row: fullRows, col: c, x: startX + c, y: fullRows, u: 1, h: 1 })
    }
  }

  return layout
}
