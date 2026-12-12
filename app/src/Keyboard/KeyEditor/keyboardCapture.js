const CODE_MAP = {
  // Letters
  KeyA: 'A',
  KeyB: 'B',
  KeyC: 'C',
  KeyD: 'D',
  KeyE: 'E',
  KeyF: 'F',
  KeyG: 'G',
  KeyH: 'H',
  KeyI: 'I',
  KeyJ: 'J',
  KeyK: 'K',
  KeyL: 'L',
  KeyM: 'M',
  KeyN: 'N',
  KeyO: 'O',
  KeyP: 'P',
  KeyQ: 'Q',
  KeyR: 'R',
  KeyS: 'S',
  KeyT: 'T',
  KeyU: 'U',
  KeyV: 'V',
  KeyW: 'W',
  KeyX: 'X',
  KeyY: 'Y',
  KeyZ: 'Z',
  // Digits
  Digit0: 'N0',
  Digit1: 'N1',
  Digit2: 'N2',
  Digit3: 'N3',
  Digit4: 'N4',
  Digit5: 'N5',
  Digit6: 'N6',
  Digit7: 'N7',
  Digit8: 'N8',
  Digit9: 'N9',
  // Function keys
  F1: 'F1',
  F2: 'F2',
  F3: 'F3',
  F4: 'F4',
  F5: 'F5',
  F6: 'F6',
  F7: 'F7',
  F8: 'F8',
  F9: 'F9',
  F10: 'F10',
  F11: 'F11',
  F12: 'F12',
  F13: 'F13',
  F14: 'F14',
  F15: 'F15',
  F16: 'F16',
  F17: 'F17',
  F18: 'F18',
  F19: 'F19',
  F20: 'F20',
  F21: 'F21',
  F22: 'F22',
  F23: 'F23',
  F24: 'F24',
  // Navigation & Editing
  Enter: 'RET',
  Escape: 'ESC',
  Backspace: 'BSPC',
  Tab: 'TAB',
  Space: 'SPACE',
  CapsLock: 'CAPS',
  Insert: 'INS',
  Delete: 'DEL',
  Home: 'HOME',
  End: 'END',
  PageUp: 'PG_UP',
  PageDown: 'PG_DN',
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  PrintScreen: 'PSCRN',
  ScrollLock: 'SLCK',
  Pause: 'PAUSE_BREAK',
  ContextMenu: 'K_APP',
  // Punctuation
  Minus: 'MINUS',
  Equal: 'EQUAL',
  BracketLeft: 'LBKT',
  BracketRight: 'RBKT',
  Backslash: 'BSLH',
  Semicolon: 'SEMI',
  Quote: 'SQT',
  Backquote: 'GRAVE',
  Comma: 'COMMA',
  Period: 'DOT',
  Slash: 'FSLH',
  // Numpad
  NumLock: 'KP_NUM',
  NumpadDivide: 'KP_DIVIDE',
  NumpadMultiply: 'KP_MULTIPLY',
  NumpadSubtract: 'KP_MINUS',
  NumpadAdd: 'KP_PLUS',
  NumpadEnter: 'KP_ENTER',
  NumpadDecimal: 'KP_DOT',
  Numpad0: 'KP_N0',
  Numpad1: 'KP_N1',
  Numpad2: 'KP_N2',
  Numpad3: 'KP_N3',
  Numpad4: 'KP_N4',
  Numpad5: 'KP_N5',
  Numpad6: 'KP_N6',
  Numpad7: 'KP_N7',
  Numpad8: 'KP_N8',
  Numpad9: 'KP_N9',
  // Modifiers
  ShiftLeft: 'LSHFT',
  ShiftRight: 'RSHFT',
  ControlLeft: 'LCTRL',
  ControlRight: 'RCTRL',
  AltLeft: 'LALT',
  AltRight: 'RALT',
  MetaLeft: 'LGUI',
  MetaRight: 'RGUI'
}

const MODIFIER_EVENT_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight'
])

const CHAR_TO_ZMK = {
  ' ': 'SPACE',
  '!': 'EXCL',
  '@': 'AT',
  '#': 'HASH',
  '$': 'DLLR',
  '%': 'PRCNT',
  '^': 'CARET',
  '&': 'AMPS',
  '*': 'ASTRK',
  '(': 'LPAR',
  ')': 'RPAR',
  '-': 'MINUS',
  '_': 'UNDER',
  '=': 'EQUAL',
  '+': 'PLUS',
  '[': 'LBKT',
  ']': 'RBKT',
  '{': 'LBRC',
  '}': 'RBRC',
  '\\': 'BSLH',
  '|': 'PIPE',
  ';': 'SEMI',
  ':': 'COLON',
  "'": 'SQT',
  '"': 'DQT',
  '`': 'GRAVE',
  '~': 'TILDE',
  ',': 'COMMA',
  '<': 'LT',
  '.': 'DOT',
  '>': 'GT',
  '/': 'FSLH',
  '?': 'QMARK',
  '\n': 'RET',
  '\t': 'TAB'
}

/**
 * Map a single typed character (or digit/letter) to an exact ZMK keycode for smart search.
 * @param {string} query
 * @returns {string | null}
 */
export function queryToExactZmkKeycode (query) {
  if (typeof query !== 'string' || query.length !== 1) return null
  if (/^[a-zA-Z]$/.test(query)) return query.toUpperCase()
  if (/^[0-9]$/.test(query)) return `N${query}`
  return CHAR_TO_ZMK[query] || null
}

/**
 * Convert a browser KeyboardEvent into `{ code, mods, isModifierOnly }`.
 * `mods` uses ZMK modifier function wrappers (`LC`, `LS`, `LA`, `LG`).
 * @param {KeyboardEvent} event
 */
export function keyboardEventToZmkKeycode (event) {
  if (!event) return null
  const eventCode = event.code || ''
  const isModifierOnly = MODIFIER_EVENT_CODES.has(eventCode)

  let zmkCode = CODE_MAP[eventCode] || null
  if (!zmkCode && event.key) {
    if (event.key.length === 1) {
      zmkCode = queryToExactZmkKeycode(event.key)
    } else if (event.key === 'Enter') zmkCode = 'RET'
    else if (event.key === 'Escape') zmkCode = 'ESC'
    else if (event.key === 'Backspace') zmkCode = 'BSPC'
    else if (event.key === 'Tab') zmkCode = 'TAB'
    else if (event.key === 'ArrowUp') zmkCode = 'UP'
    else if (event.key === 'ArrowDown') zmkCode = 'DOWN'
    else if (event.key === 'ArrowLeft') zmkCode = 'LEFT'
    else if (event.key === 'ArrowRight') zmkCode = 'RIGHT'
  }

  if (!zmkCode) return null

  const mods = []
  if (!isModifierOnly) {
    if (event.ctrlKey) mods.push('LC')
    if (event.shiftKey) mods.push('LS')
    if (event.altKey) mods.push('LA')
    if (event.metaKey) mods.push('LG')
  }

  return {
    code: zmkCode,
    mods,
    isModifierOnly
  }
}

/**
 * Convert a string into an array of `&kp` ZMK bindings for macro string sequences.
 * @param {string} text
 * @returns {Array<{ value: string, params: Array }>}
 */
export function stringToKeySequence (text) {
  const result = []
  for (const ch of String(text || '')) {
    if (/^[A-Z]$/.test(ch)) {
      result.push({
        value: '&kp',
        params: [{ value: 'LS', params: [{ value: ch, params: [] }] }]
      })
      continue
    }
    const zmk = queryToExactZmkKeycode(ch)
    if (zmk) {
      result.push({
        value: '&kp',
        params: [{ value: zmk, params: [] }]
      })
    }
  }
  return result
}
