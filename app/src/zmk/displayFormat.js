import { DEFAULT_SETTINGS, resolvePlatform } from '../settings'

const PLATFORM_MOD_SYMBOLS = {
  macos: {
    LGUI: '⌘',
    LEFT_GUI: '⌘',
    LWIN: '⌘',
    LEFT_WIN: '⌘',
    LCMD: '⌘',
    LEFT_COMMAND: '⌘',
    LMETA: '⌘',
    LEFT_META: '⌘',
    RGUI: '⌘',
    RIGHT_GUI: '⌘',
    RWIN: '⌘',
    RIGHT_WIN: '⌘',
    RCMD: '⌘',
    RIGHT_COMMAND: '⌘',
    RMETA: '⌘',
    RIGHT_META: '⌘',
    LG: '⌘',
    RG: '⌘',
    LALT: '⌥',
    LEFT_ALT: '⌥',
    RALT: '⌥',
    RIGHT_ALT: '⌥',
    LA: '⌥',
    RA: '⌥',
    LCTRL: '⌃',
    LEFT_CONTROL: '⌃',
    RCTRL: '⌃',
    RIGHT_CONTROL: '⌃',
    LC: '⌃',
    RC: '⌃',
    LSHFT: '⇧',
    LEFT_SHIFT: '⇧',
    RSHFT: '⇧',
    RIGHT_SHIFT: '⇧',
    LS: '⇧',
    RS: '⇧'
  },
  windows: {
    LGUI: 'Win',
    LEFT_GUI: 'Win',
    LWIN: 'Win',
    LEFT_WIN: 'Win',
    LCMD: 'Win',
    LEFT_COMMAND: 'Win',
    LMETA: 'Win',
    LEFT_META: 'Win',
    RGUI: 'Win',
    RIGHT_GUI: 'Win',
    RWIN: 'Win',
    RIGHT_WIN: 'Win',
    RCMD: 'Win',
    RIGHT_COMMAND: 'Win',
    RMETA: 'Win',
    RIGHT_META: 'Win',
    LG: 'Win',
    RG: 'Win',
    LALT: 'Alt',
    LEFT_ALT: 'Alt',
    RALT: 'AltGr',
    RIGHT_ALT: 'AltGr',
    LA: 'Alt',
    RA: 'AltGr',
    LCTRL: 'Ctrl',
    LEFT_CONTROL: 'Ctrl',
    RCTRL: 'Ctrl',
    RIGHT_CONTROL: 'Ctrl',
    LC: 'Ctrl',
    RC: 'Ctrl',
    LSHFT: '⇧',
    LEFT_SHIFT: '⇧',
    RSHFT: '⇧',
    RIGHT_SHIFT: '⇧',
    LS: '⇧',
    RS: '⇧'
  },
  linux: {
    LGUI: 'Super',
    LEFT_GUI: 'Super',
    LWIN: 'Super',
    LEFT_WIN: 'Super',
    LCMD: 'Super',
    LEFT_COMMAND: 'Super',
    LMETA: 'Super',
    LEFT_META: 'Super',
    RGUI: 'Super',
    RIGHT_GUI: 'Super',
    RWIN: 'Super',
    RIGHT_WIN: 'Super',
    RCMD: 'Super',
    RIGHT_COMMAND: 'Super',
    RMETA: 'Super',
    RIGHT_META: 'Super',
    LG: 'Super',
    RG: 'Super',
    LALT: 'Alt',
    LEFT_ALT: 'Alt',
    RALT: 'AltGr',
    RIGHT_ALT: 'AltGr',
    LA: 'Alt',
    RA: 'AltGr',
    LCTRL: 'Ctrl',
    LEFT_CONTROL: 'Ctrl',
    RCTRL: 'Ctrl',
    RIGHT_CONTROL: 'Ctrl',
    LC: 'Ctrl',
    RC: 'Ctrl',
    LSHFT: '⇧',
    LEFT_SHIFT: '⇧',
    RSHFT: '⇧',
    RIGHT_SHIFT: '⇧',
    LS: '⇧',
    RS: '⇧'
  }
}

const MOD_FN_FAMILY = {
  LC: 'ctrl',
  RC: 'ctrl',
  LS: 'shift',
  RS: 'shift',
  LA: 'alt',
  RA: 'alt',
  LG: 'gui',
  RG: 'gui'
}

const FA_ICON_LABELS = {
  'volume-mute': 'MUTE',
  'volume-up': 'VOL+',
  'volume-down': 'VOL-'
}

/**
 * Return true when a behavior with 2 parameters represents a hold-tap style binding
 * (slot 0 = Hold, slot 1 = Tap), such as &mt, &lt, or custom hold-tap behaviors.
 * @param {string} behaviorCode
 * @param {number} [paramCount]
 * @returns {boolean}
 */
export function isHoldTapBehavior (behaviorCode, paramCount = 2) {
  return paramCount === 2 && behaviorCode !== '&inc_dec_kp'
}

/**
 * Determine whether the top-left behavior badge should be shown for a behavior code.
 * @param {string} behaviorCode
 * @param {Object} [settings]
 * @returns {boolean}
 */
export function shouldShowBehaviorBadge (behaviorCode, settings = DEFAULT_SETTINGS) {
  const mode = settings?.showBehaviorBadges || 'all'
  if (mode === 'none') return false
  if (mode === 'non-kp' && behaviorCode === '&kp') return false
  return true
}

/**
 * Walk nested modifier function wrappers (LC/LS/LA/LG/RC/RS/RA/RG) and return the modifier nodes and inner node.
 * @param {Object} node
 * @returns {{ modNodes: Array, innerNode: Object }}
 */
export function unwrapModifierChain (node) {
  const modNodes = []
  let current = node

  while (
    current &&
    typeof current.value === 'string' &&
    MOD_FN_FAMILY[current.value] &&
    Array.isArray(current.params) &&
    current.params.length === 1
  ) {
    modNodes.push(current)
    current = current.params[0]
  }

  return { modNodes, innerNode: current }
}

/**
 * Format an ordered list of modifier wrapper nodes as a compact prefix string (e.g. 'Alt+Ctrl' or '⌥⌃').
 * @param {Array} modNodes
 * @param {Object} [settings]
 * @returns {string}
 */
export function formatModifierPrefix (modNodes, settings = DEFAULT_SETTINGS) {
  const s = { ...DEFAULT_SETTINGS, ...settings }
  const platform = resolvePlatform(s.platform)
  const parts = (modNodes || [])
    .map(m => formatParamValue({ value: m.value, param: 'code', source: m.source }, s))
    .filter(Boolean)
  return platform === 'macos' ? parts.join('') : parts.join('+')
}

/**
 * Unwrap nested modifier functions (LC/LS/LA/LG/RC/RS/RA/RG) to detect HYPER / MEH chords.
 * @param {Object} node
 * @returns {{ chord: 'HYPER' | 'MEH' | null, innerNode: Object }}
 */
export function detectModifierChord (node) {
  const { modNodes, innerNode } = unwrapModifierChain(node)
  const mods = new Set(modNodes.map(m => MOD_FN_FAMILY[m.value]))

  if (mods.size === 4 && mods.has('ctrl') && mods.has('shift') && mods.has('alt') && mods.has('gui')) {
    return { chord: 'HYPER', innerNode }
  }
  if (mods.size === 3 && mods.has('ctrl') && mods.has('shift') && mods.has('alt') && !mods.has('gui')) {
    return { chord: 'MEH', innerNode }
  }

  return { chord: null, innerNode: node }
}

/**
 * Format a single leaf parameter value according to user settings.
 * @param {{ value: any, param?: any, source?: Object }} info
 * @param {Object} [settings]
 * @returns {string}
 */
export function formatParamValue ({ value, param, source }, settings = DEFAULT_SETTINGS) {
  const s = { ...DEFAULT_SETTINGS, ...settings }

  if (param === 'layer') {
    if (s.resolveLayerNames && source?.description) {
      return source.description
    }
    return value !== undefined && value !== null ? String(value) : ''
  }

  if (s.displayMode === 'raw') {
    if (value !== undefined && value !== null) return String(value)
    if (source?.code !== undefined) return String(source.code)
    return ''
  }

  const platform = resolvePlatform(s.platform)
  const platformMap = PLATFORM_MOD_SYMBOLS[platform] || PLATFORM_MOD_SYMBOLS.linux
  const codeKey = String(value ?? source?.code ?? '')
  if (platformMap[codeKey]) {
    return platformMap[codeKey]
  }

  if (source?.faIcon && FA_ICON_LABELS[source.faIcon]) {
    return FA_ICON_LABELS[source.faIcon]
  }
  if (source?.symbol) {
    return source.symbol
  }
  if (source?.code !== undefined) {
    return String(source.code)
  }
  return value !== undefined && value !== null ? String(value) : ''
}

/**
 * Recursively format a hydrated parameter node tree (for exports & previews).
 * @param {Object} node
 * @param {any} paramType
 * @param {Object} [settings]
 * @returns {string}
 */
export function formatHydratedNode (node, paramType, settings = DEFAULT_SETTINGS) {
  if (!node) return ''
  const s = { ...DEFAULT_SETTINGS, ...settings }

  if (s.displayMode !== 'raw') {
    if (s.compactModChords) {
      const { chord, innerNode } = detectModifierChord(node)
      if (chord) {
        const innerText = formatHydratedNode(innerNode, 'code', s)
        return innerText ? `${chord}+${innerText}` : chord
      }
    }

    const { modNodes, innerNode } = unwrapModifierChain(node)
    if (modNodes.length > 0 && innerNode) {
      const prefix = formatModifierPrefix(modNodes, s)
      const innerText = formatHydratedNode(innerNode, 'code', s)
      const platform = resolvePlatform(s.platform)
      if (!innerText) return prefix
      return platform === 'macos' ? `${prefix}${innerText}` : `${prefix}+${innerText}`
    }
  }

  const label = formatParamValue({ value: node.value, param: paramType, source: node.source }, s)
  if (node.params && node.params.length > 0) {
    const inner = node.params
      .map((child, idx) => formatHydratedNode(child, node.source?.params?.[idx] || 'code', s))
      .filter(Boolean)
      .join(', ')
    if (inner) {
      return `${label}(${inner})`
    }
  }

  return label
}
