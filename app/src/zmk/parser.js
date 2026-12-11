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
 * Locate the `keymap { ... }` node containing `compatible = "zmk,keymap";`.
 * @param {string} cleanDts
 * @returns {{ start: number, openBrace: number, closeBrace: number, body: string } | null}
 */
export function findKeymapBlock (cleanDts) {
  const nodeRegex = /\b([A-Za-z0-9_-]+)\s*\{/g
  let match

  while ((match = nodeRegex.exec(cleanDts)) !== null) {
    const openBrace = match.index + match[0].length - 1
    const closeBrace = findMatchingBrace(cleanDts, openBrace)
    if (closeBrace === -1) continue

    const body = cleanDts.slice(openBrace + 1, closeBrace)
    if (/compatible\s*=\s*"zmk,keymap"\s*;/.test(body)) {
      return {
        start: match.index,
        openBrace,
        closeBrace,
        body
      }
    }
  }

  return null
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

function parseCustomBehaviors (cleanDts) {
  const custom = {}
  const blockRegex = /\b([A-Za-z0-9_-]+)\s*(?::\s*[A-Za-z0-9_-]+\s*)?\{/g
  let match

  while ((match = blockRegex.exec(cleanDts)) !== null) {
    const openBrace = match.index + match[0].length - 1
    const closeBrace = findMatchingBrace(cleanDts, openBrace)
    if (closeBrace === -1) continue
    const body = cleanDts.slice(openBrace + 1, closeBrace)
    const cellsMatch = body.match(/#binding-cells\s*=\s*<(\d+)>\s*;/)
    if (cellsMatch) {
      const cells = Number(cellsMatch[1])
      custom[`&${match[1]}`] = {
        code: `&${match[1]}`,
        name: match[1],
        params: Array.from({ length: cells }, (_, idx) => `param${idx + 1}`)
      }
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
 * @returns {{ keymap: { layer_names: string[], layer_node_names: string[], layers: Array[], customBehaviors: Object }, rawDts: string }}
 */
export function parseKeymapDts (dtsText) {
  const cleanDts = stripComments(dtsText)
  const keymapBlock = findKeymapBlock(cleanDts)

  if (!keymapBlock) {
    throw new Error('Could not find a `zmk,keymap` node in the .keymap file.')
  }

  const defines = parseDefines(cleanDts)
  const customBehaviors = parseCustomBehaviors(cleanDts)
  const body = keymapBlock.body

  const layerNames = []
  const layerNodeNames = []
  const layers = []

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

      layerNames.push(layerName)
      layerNodeNames.push(nodeName)
      layers.push(parsedLayer)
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
      customBehaviors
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
    layers
  }
}

/**
 * Parse a ZMK `info.json` or `<keyboard>.json` layout definition into a key array.
 * @param {Object|Array} layoutJson
 * @returns {Array}
 */
export function parseLayoutJson (layoutJson) {
  let rawLayout = null

  if (Array.isArray(layoutJson)) {
    rawLayout = layoutJson
  } else if (layoutJson && typeof layoutJson === 'object' && layoutJson.layouts) {
    const layouts = layoutJson.layouts
    const selected =
      layouts.default ||
      layouts.default_layout ||
      layouts.LAYOUT ||
      Object.values(layouts)[0]
    rawLayout = selected?.layout
  }

  if (!Array.isArray(rawLayout) || rawLayout.length === 0) {
    throw new Error('Invalid layout JSON: could not find a non-empty `layouts.*.layout` array.')
  }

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
