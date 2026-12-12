import { call_rpc, create_rpc_connection } from '@zmkfirmware/zmk-studio-ts-client'
import { LockState } from '@zmkfirmware/zmk-studio-ts-client/core'

const ZMK_STUDIO_SERVICE_UUID = '00000000-0196-6107-c967-c5cfb1c2482a'
const ZMK_STUDIO_RPC_CHRC_UUID = '00000001-0196-6107-c967-c5cfb1c2482a'

export function isWebSerialSupported () {
  return typeof navigator !== 'undefined' && 'serial' in navigator
}

export function isWebBluetoothSupported () {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

const DISPLAY_NAME_TO_CODE = {
  'key press': '&kp',
  key_press: '&kp',
  kp: '&kp',
  'momentary layer': '&mo',
  momentary_layer: '&mo',
  mo: '&mo',
  'layer-tap': '&lt',
  'layer tap': '&lt',
  layer_tap: '&lt',
  lt: '&lt',
  'mod-tap': '&mt',
  'mod tap': '&mt',
  mod_tap: '&mt',
  mt: '&mt',
  transparent: '&trans',
  trans: '&trans',
  none: '&none',
  'to layer': '&to',
  to_layer: '&to',
  to: '&to',
  'toggle layer': '&tog',
  toggle_layer: '&tog',
  tog: '&tog',
  'sticky layer': '&sl',
  sticky_layer: '&sl',
  sl: '&sl',
  'sticky key': '&sk',
  sticky_key: '&sk',
  sk: '&sk',
  'key toggle': '&kt',
  key_toggle: '&kt',
  kt: '&kt',
  'caps word': '&caps_word',
  caps_word: '&caps_word',
  'key repeat': '&key_repeat',
  key_repeat: '&key_repeat',
  bluetooth: '&bt',
  bt: '&bt',
  'output selection': '&out',
  outputs: '&out',
  out: '&out',
  'external power': '&ext_power',
  ext_power: '&ext_power',
  'rgb underglow': '&rgb_ug',
  rgb_underglow: '&rgb_ug',
  rgb_ug: '&rgb_ug',
  backlight: '&bl',
  bl: '&bl',
  'system reset': '&sys_reset',
  sys_reset: '&sys_reset',
  reset: '&sys_reset',
  bootloader: '&bootloader',
  'soft off': '&soft_off',
  soft_off: '&soft_off',
  'zmk studio unlock': '&studio_unlock',
  studio_unlock: '&studio_unlock',
  'grave/escape': '&gresc',
  'grave escape': '&gresc',
  gresc: '&gresc',
  'mouse key press': '&mkp',
  mouse_key_press: '&mkp',
  'mouse button': '&mkp',
  mkp: '&mkp',
  'mouse move': '&mmv',
  'mouse movement': '&mmv',
  mouse_move: '&mmv',
  mmv: '&mmv',
  'mouse scroll': '&msc',
  'mouse wheel': '&msc',
  mouse_scroll: '&msc',
  msc: '&msc'
}

const BUILTIN_BEHAVIOR_CODES = new Set(Object.values(DISPLAY_NAME_TO_CODE))

const HID_KB_USAGE_TO_ZMK = {
  0x04: 'A', 0x05: 'B', 0x06: 'C', 0x07: 'D', 0x08: 'E', 0x09: 'F',
  0x0a: 'G', 0x0b: 'H', 0x0c: 'I', 0x0d: 'J', 0x0e: 'K', 0x0f: 'L',
  0x10: 'M', 0x11: 'N', 0x12: 'O', 0x13: 'P', 0x14: 'Q', 0x15: 'R',
  0x16: 'S', 0x17: 'T', 0x18: 'U', 0x19: 'V', 0x1a: 'W', 0x1b: 'X',
  0x1c: 'Y', 0x1d: 'Z',
  0x1e: 'N1', 0x1f: 'N2', 0x20: 'N3', 0x21: 'N4', 0x22: 'N5',
  0x23: 'N6', 0x24: 'N7', 0x25: 'N8', 0x26: 'N9', 0x27: 'N0',
  0x28: 'RET', 0x29: 'ESC', 0x2a: 'BSPC', 0x2b: 'TAB', 0x2c: 'SPACE',
  0x2d: 'MINUS', 0x2e: 'EQUAL', 0x2f: 'LBKT', 0x30: 'RBKT', 0x31: 'BSLH',
  0x33: 'SEMI', 0x34: 'SQT', 0x35: 'GRAVE', 0x36: 'COMMA', 0x37: 'DOT', 0x38: 'FSLH',
  0x39: 'CAPS',
  0x3a: 'F1', 0x3b: 'F2', 0x3c: 'F3', 0x3d: 'F4', 0x3e: 'F5', 0x3f: 'F6',
  0x40: 'F7', 0x41: 'F8', 0x42: 'F9', 0x43: 'F10', 0x44: 'F11', 0x45: 'F12',
  0x46: 'PSCRN', 0x47: 'SLCK', 0x48: 'PAUSE_BREAK',
  0x49: 'INS', 0x4a: 'HOME', 0x4b: 'PG_UP', 0x4c: 'DEL', 0x4d: 'END', 0x4e: 'PG_DN',
  0x4f: 'RIGHT', 0x50: 'LEFT', 0x51: 'DOWN', 0x52: 'UP',
  0x53: 'KP_NUM', 0x54: 'KP_DIVIDE', 0x55: 'KP_MULTIPLY', 0x56: 'KP_MINUS', 0x57: 'KP_PLUS',
  0x58: 'KP_ENTER', 0x59: 'KP_N1', 0x5a: 'KP_N2', 0x5b: 'KP_N3', 0x5c: 'KP_N4',
  0x5d: 'KP_N5', 0x5e: 'KP_N6', 0x5f: 'KP_N7', 0x60: 'KP_N8', 0x61: 'KP_N9',
  0x62: 'KP_N0', 0x63: 'KP_DOT',
  0x65: 'K_APP',
  0x68: 'F13', 0x69: 'F14', 0x6a: 'F15', 0x6b: 'F16', 0x6c: 'F17', 0x6d: 'F18',
  0x6e: 'F19', 0x6f: 'F20', 0x70: 'F21', 0x71: 'F22', 0x72: 'F23', 0x73: 'F24',
  0xe0: 'LCTRL', 0xe1: 'LSHFT', 0xe2: 'LALT', 0xe3: 'LGUI',
  0xe4: 'RCTRL', 0xe5: 'RSHFT', 0xe6: 'RALT', 0xe7: 'RGUI'
}

const CONSUMER_USAGE_TO_ZMK = {
  0x6f: 'C_BRI_UP',
  0x70: 'C_BRI_DN',
  0xb5: 'C_NEXT',
  0xb6: 'C_PREV',
  0xb7: 'C_STOP',
  0xcd: 'C_PP',
  0xe2: 'C_MUTE',
  0xe9: 'C_VOL_UP',
  0xea: 'C_VOL_DN'
}

const ZMK_TO_HID_KB_USAGE = Object.fromEntries(
  Object.entries(HID_KB_USAGE_TO_ZMK).map(([usage, code]) => [code, Number(usage)])
)

const ZMK_TO_CONSUMER_USAGE = Object.fromEntries(
  Object.entries(CONSUMER_USAGE_TO_ZMK).map(([usage, code]) => [code, Number(usage)])
)

const ZMK_KEYCODE_ALIASES = {
  ENTER: 'RET',
  RETURN: 'RET',
  ESCAPE: 'ESC',
  BACKSPACE: 'BSPC',
  DELETE: 'DEL',
  SPC: 'SPACE',
  LSHIFT: 'LSHFT',
  RSHIFT: 'RSHFT',
  LCTL: 'LCTRL',
  RCTL: 'RCTRL',
  LCMD: 'LGUI',
  LMETA: 'LGUI',
  RCMD: 'RGUI',
  RMETA: 'RGUI',
  NUMBER_0: 'N0',
  NUMBER_1: 'N1',
  NUMBER_2: 'N2',
  NUMBER_3: 'N3',
  NUMBER_4: 'N4',
  NUMBER_5: 'N5',
  NUMBER_6: 'N6',
  NUMBER_7: 'N7',
  NUMBER_8: 'N8',
  NUMBER_9: 'N9'
}

function makeCommandMap (idToCode, aliases = {}) {
  const codeToId = { ...aliases }
  for (const [id, code] of Object.entries(idToCode)) {
    codeToId[code] = Number(id)
  }
  return { idToCode, codeToId }
}

const MKP_COMMANDS = makeCommandMap(
  { 1: 'MB1', 2: 'MB2', 4: 'MB3', 8: 'MB4', 16: 'MB5' },
  { LCLK: 1, RCLK: 2, MCLK: 4 }
)

const BT_COMMANDS = makeCommandMap({
  0: 'BT_CLR',
  1: 'BT_NXT',
  2: 'BT_PRV',
  3: 'BT_SEL',
  4: 'BT_CLR_ALL',
  5: 'BT_DISC'
})

const OUT_COMMANDS = makeCommandMap({
  0: 'OUT_TOG',
  1: 'OUT_USB',
  2: 'OUT_BLE',
  3: 'OUT_NONE'
})

const RGB_COMMANDS = makeCommandMap({
  0: 'RGB_TOG',
  1: 'RGB_ON',
  2: 'RGB_OFF',
  3: 'RGB_HUI',
  4: 'RGB_HUD',
  5: 'RGB_SAI',
  6: 'RGB_SAD',
  7: 'RGB_BRI',
  8: 'RGB_BRD',
  9: 'RGB_SPI',
  10: 'RGB_SPD',
  11: 'RGB_EFF',
  12: 'RGB_EFR',
  13: 'RGB_EFS',
  14: 'RGB_COLOR_HSB'
})

const BL_COMMANDS = makeCommandMap({
  0: 'BL_ON',
  1: 'BL_OFF',
  2: 'BL_TOG',
  3: 'BL_INC',
  4: 'BL_DEC',
  5: 'BL_CYCLE',
  6: 'BL_SET'
})

const EP_COMMANDS = makeCommandMap({
  0: 'EP_OFF',
  1: 'EP_ON',
  2: 'EP_TOG'
})

const COMMAND_TABLES = {
  '&mkp': MKP_COMMANDS,
  '&bt': BT_COMMANDS,
  '&out': OUT_COMMANDS,
  '&rgb_ug': RGB_COMMANDS,
  '&bl': BL_COMMANDS,
  '&ext_power': EP_COMMANDS
}

const ZERO_PARAM_BEHAVIORS = new Set([
  '&trans', '&none', '&caps_word', '&key_repeat',
  '&studio_unlock', '&sys_reset', '&bootloader', '&soft_off', '&gresc'
])

const LAYER_ONLY_BEHAVIORS = new Set(['&mo', '&to', '&tog', '&sl'])
const SINGLE_KEYCODE_BEHAVIORS = new Set(['&kp', '&sk', '&kt'])
const SECOND_PARAM_COMMANDS = new Set(['BT_SEL', 'BT_DISC', 'BL_SET'])

const MOD_BIT_TO_WRAPPER = [
  [0x01, 'LC'],
  [0x02, 'LS'],
  [0x04, 'LA'],
  [0x08, 'LG'],
  [0x10, 'RC'],
  [0x20, 'RS'],
  [0x40, 'RA'],
  [0x80, 'RG']
]

const WRAPPER_TO_MOD_BIT = Object.fromEntries(MOD_BIT_TO_WRAPPER.map(([bit, code]) => [code, bit]))

export function hidUsageToZmkParam (rawParam) {
  const modMask = (rawParam >>> 24) & 0xff
  const page = (rawParam >>> 16) & 0xff
  const id = rawParam & 0xffff

  let baseCode = String(rawParam)
  if (page === 0x07 || page === 0x00) {
    baseCode = HID_KB_USAGE_TO_ZMK[id] || `0x${id.toString(16)}`
  } else if (page === 0x0c) {
    baseCode = CONSUMER_USAGE_TO_ZMK[id] || `C_${id}`
  }

  let node = { value: baseCode, params: [] }
  for (let i = MOD_BIT_TO_WRAPPER.length - 1; i >= 0; i--) {
    const [bit, wrapper] = MOD_BIT_TO_WRAPPER[i]
    if (modMask & bit) {
      node = { value: wrapper, params: [node] }
    }
  }
  return node
}

export function zmkParamToHidUsage (paramNode) {
  if (!paramNode) return 0
  let modMask = 0
  let current = paramNode
  while (current && WRAPPER_TO_MOD_BIT[current.value] && current.params?.length === 1) {
    modMask |= WRAPPER_TO_MOD_BIT[current.value]
    current = current.params[0]
  }
  const rawVal = String(current?.value ?? '')
  if (/^\d+$/.test(rawVal)) return Number(rawVal)
  const val = ZMK_KEYCODE_ALIASES[rawVal] || rawVal
  if (ZMK_TO_CONSUMER_USAGE[val] !== undefined) {
    return ((modMask & 0xff) << 24) | (0x0c << 16) | (ZMK_TO_CONSUMER_USAGE[val] & 0xffff)
  }
  if (/^C_\d+$/.test(val)) {
    const cid = Number(val.slice(2))
    return ((modMask & 0xff) << 24) | (0x0c << 16) | (cid & 0xffff)
  }
  const usageId = ZMK_TO_HID_KB_USAGE[val] ?? 0
  return ((modMask & 0xff) << 24) | (0x07 << 16) | (usageId & 0xffff)
}

export function unpackStudioPointingVector (rawParam) {
  const u32 = (Number(rawParam) || 0) >>> 0
  const x = (u32 >> 16)
  const y = ((u32 & 0xffff) << 16) >> 16
  return { x, y }
}

export function packStudioPointingVector (x, y) {
  return ((((x & 0xffff) << 16) | (y & 0xffff)) >>> 0)
}

export function decodeStudioPointingMove (rawParam, kind = 'mmv') {
  const { x, y } = unpackStudioPointingVector(rawParam)
  if (kind === 'msc') {
    if (x === 0 && y > 0) return 'SCRL_UP'
    if (x === 0 && y < 0) return 'SCRL_DOWN'
    if (x < 0 && y === 0) return 'SCRL_LEFT'
    if (x > 0 && y === 0) return 'SCRL_RIGHT'
    return (x === 0 && y === 0) ? String(rawParam || 0) : `SCRL(${x},${y})`
  }
  if (x === 0 && y < 0) return 'MOVE_UP'
  if (x === 0 && y > 0) return 'MOVE_DOWN'
  if (x < 0 && y === 0) return 'MOVE_LEFT'
  if (x > 0 && y === 0) return 'MOVE_RIGHT'
  return (x === 0 && y === 0) ? String(rawParam || 0) : `MOVE(${x},${y})`
}

export function encodeStudioPointingMove (code, speed = null) {
  const val = String(code || '').trim()
  if (/^\d+$/.test(val)) return Number(val)

  const moveSpeed = speed || 600
  const scrlSpeed = speed || 10
  switch (val) {
    case 'MOVE_UP': return packStudioPointingVector(0, -moveSpeed)
    case 'MOVE_DOWN': return packStudioPointingVector(0, moveSpeed)
    case 'MOVE_LEFT': return packStudioPointingVector(-moveSpeed, 0)
    case 'MOVE_RIGHT': return packStudioPointingVector(moveSpeed, 0)
    case 'SCRL_UP': return packStudioPointingVector(0, scrlSpeed)
    case 'SCRL_DOWN': return packStudioPointingVector(0, -scrlSpeed)
    case 'SCRL_LEFT': return packStudioPointingVector(-scrlSpeed, 0)
    case 'SCRL_RIGHT': return packStudioPointingVector(scrlSpeed, 0)
  }

  const vecMatch = val.match(/^(?:MOVE|SCRL)\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)$/)
  if (vecMatch) {
    return packStudioPointingVector(Number(vecMatch[1]), Number(vecMatch[2]))
  }
  return 0
}

export function inferPointingBehaviorFromBindings (bindingsForBehavior, metadata = []) {
  const hasHidOrLayer = (metadata || []).some(set =>
    [...(set.param1 || []), ...(set.param2 || [])].some(d => d?.hidUsage || d?.layerId)
  )
  if (hasHidOrLayer) return null

  const nonZero = (bindingsForBehavior || []).filter(b => (b?.param1 || 0) !== 0 && (b?.param2 || 0) === 0)
  if (nonZero.length === 0) return null

  let hasNegativeOrHighShiftedX = false
  let maxMag = 0

  for (const b of nonZero) {
    const { x, y } = unpackStudioPointingVector(b.param1)
    if (Math.abs(x) > 5000 || Math.abs(y) > 5000) return null
    if (x !== 0 && y !== 0) return null
    if (x < 0 || y < 0 || (x !== 0 && y === 0)) {
      hasNegativeOrHighShiftedX = true
    }
    maxMag = Math.max(maxMag, Math.abs(x), Math.abs(y))
  }

  if (!hasNegativeOrHighShiftedX || maxMag === 0) return null
  return {
    code: maxMag >= 100 ? '&mmv' : '&msc',
    speed: maxMag
  }
}

export function resolveBehaviorCode (displayName, id, inferredCode = null, usedCodes = null) {
  const key = String(displayName || '').trim().toLowerCase()
  if (DISPLAY_NAME_TO_CODE[key]) {
    return DISPLAY_NAME_TO_CODE[key]
  }
  if (inferredCode) {
    return inferredCode
  }
  if (key) {
    const stripped = key.startsWith('&') ? key.slice(1) : key
    const slug = stripped.replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
    if (slug) {
      const candidate = `&${slug}`
      if (usedCodes?.has(candidate)) {
        return `${candidate}_${id}`
      }
      return candidate
    }
  }
  return `&studio_${id}`
}

function collectParamDescriptors (metadata, slot) {
  const list = []
  for (const set of metadata || []) {
    for (const d of set?.[slot] || []) {
      list.push(d)
    }
  }
  return list
}

function decodeByMetadata (rawVal, descriptors) {
  if (!descriptors || descriptors.length === 0) {
    return { value: String(rawVal), params: [] }
  }
  if (descriptors.some(d => d?.hidUsage)) {
    return hidUsageToZmkParam(rawVal || 0)
  }
  if (descriptors.some(d => d?.layerId)) {
    return { value: String(rawVal || 0), params: [] }
  }
  const matchedConst = descriptors.find(d => d?.constant !== undefined && d.constant === rawVal && d.name)
  if (matchedConst) {
    return { value: matchedConst.name, params: [] }
  }
  return { value: String(rawVal), params: [] }
}

function encodeByMetadata (paramNode, descriptors) {
  if (!paramNode) return 0
  if (descriptors?.some(d => d?.hidUsage)) {
    return zmkParamToHidUsage(paramNode)
  }
  const val = String(paramNode.value ?? '')
  const matchedConst = descriptors?.find(d => d?.constant !== undefined && d.name === val)
  if (matchedConst) return matchedConst.constant
  return Number(val) || 0
}

export function decodeStudioBinding (code, rawBinding, behaviorMeta = null) {
  const param1 = rawBinding?.param1 || 0
  const param2 = rawBinding?.param2 || 0

  if (ZERO_PARAM_BEHAVIORS.has(code)) {
    return { value: code, params: [] }
  }
  if (LAYER_ONLY_BEHAVIORS.has(code)) {
    return { value: code, params: [{ value: String(param1), params: [] }] }
  }
  if (code === '&lt') {
    return {
      value: code,
      params: [
        { value: String(param1), params: [] },
        hidUsageToZmkParam(param2)
      ]
    }
  }
  if (code === '&mt') {
    return {
      value: code,
      params: [
        hidUsageToZmkParam(param1),
        hidUsageToZmkParam(param2)
      ]
    }
  }
  if (SINGLE_KEYCODE_BEHAVIORS.has(code)) {
    return {
      value: code,
      params: [hidUsageToZmkParam(param1)]
    }
  }
  if (code === '&mmv' || code === '&msc') {
    return {
      value: code,
      params: [{ value: decodeStudioPointingMove(param1, code.slice(1)), params: [] }]
    }
  }
  if (COMMAND_TABLES[code]) {
    const cmdCode = COMMAND_TABLES[code].idToCode[param1] ?? String(param1)
    const params = [{ value: cmdCode, params: [] }]
    if (SECOND_PARAM_COMMANDS.has(cmdCode)) {
      params.push({ value: String(param2), params: [] })
    }
    return { value: code, params }
  }

  const metadata = behaviorMeta?.metadata
  if (metadata?.length) {
    const p1Descs = collectParamDescriptors(metadata, 'param1')
    const p2Descs = collectParamDescriptors(metadata, 'param2')
    const p1HasValue = p1Descs.some(d => !d.nil)
    const p2HasValue = p2Descs.some(d => !d.nil)
    const params = []
    if (p1HasValue || param1) {
      params.push(decodeByMetadata(param1, p1Descs))
    }
    if (p2HasValue || param2) {
      params.push(decodeByMetadata(param2, p2Descs))
    }
    return { value: code, params }
  }

  return {
    value: code,
    params: [
      ...(param1 ? [{ value: String(param1), params: [] }] : []),
      ...(param2 ? [{ value: String(param2), params: [] }] : [])
    ]
  }
}

export function encodeStudioBindingParams (code, params = [], studioMeta = null) {
  let param1 = 0
  let param2 = 0

  if (ZERO_PARAM_BEHAVIORS.has(code)) {
    return { param1: 0, param2: 0 }
  }
  if (LAYER_ONLY_BEHAVIORS.has(code)) {
    param1 = Number(params[0]?.value || 0)
    return { param1, param2: 0 }
  }
  if (code === '&lt') {
    param1 = Number(params[0]?.value || 0)
    param2 = zmkParamToHidUsage(params[1])
    return { param1, param2 }
  }
  if (code === '&mt') {
    param1 = zmkParamToHidUsage(params[0])
    param2 = zmkParamToHidUsage(params[1])
    return { param1, param2 }
  }
  if (SINGLE_KEYCODE_BEHAVIORS.has(code)) {
    param1 = zmkParamToHidUsage(params[0])
    return { param1, param2: 0 }
  }
  if (code === '&mmv' || code === '&msc') {
    const speed = code === '&mmv'
      ? (studioMeta?.pointingSpeeds?.moveSpeed || 600)
      : (studioMeta?.pointingSpeeds?.scrlSpeed || 10)
    param1 = encodeStudioPointingMove(params[0]?.value, speed)
    return { param1, param2: 0 }
  }
  if (COMMAND_TABLES[code]) {
    const cmdVal = String(params[0]?.value ?? '')
    const mapped = COMMAND_TABLES[code].codeToId[cmdVal]
    param1 = mapped !== undefined ? mapped : (Number(cmdVal) || 0)
    if (SECOND_PARAM_COMMANDS.has(cmdVal)) {
      param2 = Number(params[1]?.value || 0) || 0
    }
    return { param1, param2 }
  }

  const behaviorId = studioMeta?.codeToBehaviorId?.[code]
  const metadata = studioMeta?.studioBehaviors?.[behaviorId]?.metadata
  if (metadata?.length) {
    const p1Descs = collectParamDescriptors(metadata, 'param1')
    const p2Descs = collectParamDescriptors(metadata, 'param2')
    param1 = encodeByMetadata(params[0], p1Descs)
    param2 = encodeByMetadata(params[1], p2Descs)
    return { param1, param2 }
  }

  param1 = Number(params[0]?.value || 0) || 0
  param2 = Number(params[1]?.value || 0) || 0
  return { param1, param2 }
}

function buildStudioCustomBehavior (code, det) {
  const p1Descs = collectParamDescriptors(det.metadata, 'param1')
  const p2Descs = collectParamDescriptors(det.metadata, 'param2')
  const params = []
  const mapSlot = (descs) => {
    if (!descs.some(d => !d.nil)) return null
    if (descs.some(d => d.layerId)) return 'layer'
    if (descs.some(d => d.hidUsage)) return 'keycode'
    return {
      name: descs.find(d => d.name)?.name || 'Value',
      type: 'number',
      min: descs.find(d => d.range)?.range?.min ?? 0,
      max: descs.find(d => d.range)?.range?.max ?? 65535
    }
  }
  const slot1 = mapSlot(p1Descs)
  const slot2 = mapSlot(p2Descs)
  if (slot1) params.push(slot1)
  if (slot2) params.push(slot2)

  return {
    code,
    name: det.displayName || code,
    description: det.displayName ? `ZMK Studio behavior (${det.displayName})` : `ZMK Studio behavior #${det.id}`,
    params
  }
}

function mapPhysicalLayout (physLayout) {
  return (physLayout?.keys || []).map((k, idx) => ({
    row: 0,
    col: idx,
    x: (k.x || 0) / 100,
    y: (k.y || 0) / 100,
    u: (k.width || 100) / 100,
    h: (k.height || 100) / 100,
    r: (k.r || 0) / 100,
    rx: (k.rx || 0) / 100,
    ry: (k.ry || 0) / 100
  }))
}

export async function callRpcWithTimeout (conn, req, timeoutMs = 4000, stepName = 'RPC request', rpcFn = call_rpc) {
  let timer = null
  try {
    return await Promise.race([
      rpcFn(conn, req),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${stepName} timed out after ${Math.round(timeoutMs / 1000)}s without a response from the keyboard.`))
        }, timeoutMs)
      })
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function sleep (ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function closeSerialPort (port) {
  if (!port) return
  if (port._closingPromise) return port._closingPromise

  port._closingPromise = (async () => {
    const deadline = Date.now() + 300
    while ((port.readable?.locked || port.writable?.locked) && Date.now() < deadline) {
      await sleep(15)
    }

    if (port.writable && !port.writable.locked) {
      try {
        await port.writable.abort()
      } catch {
        // Ignore stream abort errors on close
      }
    }
    if (port.readable && !port.readable.locked) {
      try {
        await port.readable.cancel()
      } catch {
        // Ignore stream cancel errors on close
      }
    }
    try {
      await port.close()
    } catch {
      // Port may already be closed
    }
  })()

  try {
    await port._closingPromise
  } finally {
    delete port._closingPromise
  }
}

export async function openSerialTransport (serialApi = typeof navigator !== 'undefined' ? navigator.serial : null) {
  if (!serialApi?.requestPort) {
    throw new Error('Web Serial API is not supported in this browser.')
  }
  const port = await serialApi.requestPort({})

  // If the same port was left open from an interrupted session, close it cleanly first.
  if (port.readable || port.writable) {
    await closeSerialPort(port)
  }

  try {
    await port.open({ baudRate: 12500 })
  } catch (err) {
    if (err?.name === 'NetworkError') {
      throw new Error(
        'Failed to open the serial port. Check the permissions of the device and verify it is not in use by another process.',
        { cause: err }
      )
    }
    throw err
  }

  const info = port.getInfo?.() || {}
  const label = `${info.usbVendorId?.toLocaleString() || ''}:${info.usbProductId?.toLocaleString() || ''}`
  const abortController = new AbortController()
  const close = () => closeSerialPort(port)

  abortController.signal.addEventListener('abort', () => {
    close()
  }, { once: true })

  return {
    label,
    abortController,
    readable: port.readable,
    writable: port.writable,
    port,
    close
  }
}

export async function openGattTransport (bluetoothApi = typeof navigator !== 'undefined' ? navigator.bluetooth : null) {
  if (!bluetoothApi?.requestDevice) {
    throw new Error('Web Bluetooth API is not supported in this browser.')
  }

  let dev
  try {
    dev = await bluetoothApi.requestDevice({
      filters: [{ services: [ZMK_STUDIO_SERVICE_UUID] }],
      optionalServices: [ZMK_STUDIO_SERVICE_UUID]
    })
  } catch (err) {
    if (err?.name === 'NotFoundError') {
      const cancelErr = new Error('User cancelled the connection attempt', { cause: err })
      cancelErr.name = 'NotFoundError'
      throw cancelErr
    }
    throw err
  }

  if (!dev.gatt) {
    throw new Error('Selected Bluetooth device does not expose a GATT server.')
  }

  const abortController = new AbortController()
  const label = dev.name || 'Unknown'
  if (!dev.gatt.connected) {
    await dev.gatt.connect()
  }

  const svc = await dev.gatt.getPrimaryService(ZMK_STUDIO_SERVICE_UUID)
  const char = await svc.getCharacteristic(ZMK_STUDIO_RPC_CHRC_UUID)

  let valueChangedHandler = null
  let disconnectedHandler = null

  const readable = new ReadableStream({
    async start (controller) {
      // Reconnect to the same device will lose notifications if we don't first force a stop before starting again.
      try {
        await char.stopNotifications()
      } catch {
        // Ignore if not currently notifying
      }
      await char.startNotifications()

      valueChangedHandler = (ev) => {
        const buf = ev?.target?.value?.buffer
        if (!buf) return
        controller.enqueue(new Uint8Array(buf))
      }
      char.addEventListener('characteristicvaluechanged', valueChangedHandler)

      disconnectedHandler = () => {
        if (valueChangedHandler) {
          char.removeEventListener('characteristicvaluechanged', valueChangedHandler)
          valueChangedHandler = null
        }
        if (disconnectedHandler) {
          dev.removeEventListener('gattserverdisconnected', disconnectedHandler)
          disconnectedHandler = null
        }
        try {
          controller.close()
        } catch {
          // Stream may already be closed
        }
      }
      dev.addEventListener('gattserverdisconnected', disconnectedHandler)
    }
  })

  const writable = new WritableStream({
    write (chunk) {
      return char.writeValueWithoutResponse(chunk)
    }
  })

  let closed = false
  const close = async () => {
    if (closed) return
    closed = true
    if (valueChangedHandler) {
      try {
        char.removeEventListener('characteristicvaluechanged', valueChangedHandler)
      } catch {
        // Ignore
      }
      valueChangedHandler = null
    }
    if (disconnectedHandler) {
      try {
        dev.removeEventListener('gattserverdisconnected', disconnectedHandler)
      } catch {
        // Ignore
      }
      disconnectedHandler = null
    }
    try {
      await char.stopNotifications()
    } catch {
      // Ignore if already disconnected
    }
    try {
      if (dev.gatt?.connected) {
        dev.gatt.disconnect()
      }
    } catch {
      // Ignore disconnect errors
    }
  }

  abortController.signal.addEventListener('abort', () => {
    close()
  }, { once: true })

  return {
    label,
    abortController,
    readable,
    writable,
    device: dev,
    close
  }
}

export async function disconnectZmkStudio (session) {
  if (!session) return
  if (session._disconnectPromise) return session._disconnectPromise

  session._disconnectPromise = (async () => {
    try {
      session.abortController?.abort()
    } catch {
      // Ignore abort errors
    }

    if (session.notificationDone) {
      await Promise.race([session.notificationDone, sleep(250)])
    }

    if (typeof session.transport?.close === 'function') {
      try {
        await session.transport.close()
      } catch {
        // Ignore transport close errors
      }
    }

    try {
      session.transport?.abortController?.abort()
    } catch {
      // Ignore transport abort errors
    }
  })()

  return session._disconnectPromise
}

function startNotificationLoop (notificationStream, signal, onLockStateChange, onDisconnect) {
  if (!notificationStream?.getReader) return Promise.resolve()
  const reader = notificationStream.getReader()
  const onAbort = () => {
    reader.cancel().catch(() => {})
  }
  signal?.addEventListener('abort', onAbort, { once: true })

  return (async () => {
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (value?.core?.lockStateChanged !== undefined) {
          const unlocked = value.core.lockStateChanged === LockState.ZMK_STUDIO_CORE_LOCK_STATE_UNLOCKED
          onLockStateChange?.(unlocked)
        }
      }
    } catch {
      // Stream closed or aborted
    } finally {
      signal?.removeEventListener('abort', onAbort)
      try {
        reader.releaseLock()
      } catch {
        // Ignore
      }
      if (!signal?.aborted) {
        onDisconnect?.()
      }
    }
  })()
}

export async function connectZmkStudio (transportType = 'serial', callbacks = {}) {
  const { onStatus, onLockStateChange, onDisconnect } = callbacks
  onStatus?.(transportType === 'ble' ? 'Waiting for Bluetooth pairing…' : 'Waiting for USB serial port selection…')

  const transport = transportType === 'ble' ? await openGattTransport() : await openSerialTransport()
  const abortController = new AbortController()
  const conn = create_rpc_connection(transport, { signal: abortController.signal })
  const notificationDone = startNotificationLoop(
    conn.notification_readable,
    abortController.signal,
    onLockStateChange,
    onDisconnect
  )
  const session = { conn, transport, abortController, notificationDone }

  try {
    onStatus?.('Handshaking with keyboard (getDeviceInfo)…')
    const infoResp = await callRpcWithTimeout(
      conn,
      { core: { getDeviceInfo: true } },
      3500,
      'Device handshake (getDeviceInfo)'
    )

    onStatus?.('Checking Studio lock state…')
    const lockResp = await callRpcWithTimeout(
      conn,
      { core: { getLockState: true } },
      3000,
      'Lock state check (getLockState)'
    )

    const deviceInfo = infoResp?.core?.getDeviceInfo || null
    const isUnlocked = lockResp?.core?.getLockState === LockState.ZMK_STUDIO_CORE_LOCK_STATE_UNLOCKED
    return { ...session, deviceInfo, isUnlocked }
  } catch (err) {
    await disconnectZmkStudio(session)
    throw err
  }
}

export async function getStudioLockState (conn) {
  const lockResp = await callRpcWithTimeout(
    conn,
    { core: { getLockState: true } },
    3000,
    'Lock state check (getLockState)'
  )
  return lockResp?.core?.getLockState === LockState.ZMK_STUDIO_CORE_LOCK_STATE_UNLOCKED
}

export async function fetchStudioKeymapData (conn, deviceInfo = null, { onStatus } = {}) {
  onStatus?.('Reading physical layouts…')
  const physResp = await callRpcWithTimeout(
    conn,
    { keymap: { getPhysicalLayouts: true } },
    5000,
    'Reading physical layouts (getPhysicalLayouts)'
  )

  onStatus?.('Reading keymap layers…')
  const keymapResp = await callRpcWithTimeout(
    conn,
    { keymap: { getKeymap: true } },
    5000,
    'Reading keymap layers (getKeymap)'
  )

  onStatus?.('Listing available behaviors…')
  const listBehResp = await callRpcWithTimeout(
    conn,
    { behaviors: { listAllBehaviors: true } },
    5000,
    'Listing behaviors (listAllBehaviors)'
  )

  const behaviorIds = listBehResp?.behaviors?.listAllBehaviors?.behaviors || []
  const detailsList = []
  for (let i = 0; i < behaviorIds.length; i++) {
    onStatus?.(`Loading behavior metadata (${i + 1}/${behaviorIds.length})…`)
    const id = behaviorIds[i]
    const det = await callRpcWithTimeout(
      conn,
      { behaviors: { getBehaviorDetails: { behaviorId: id } } },
      2500,
      `Behavior details (${id})`
    )
      .then(r => r?.behaviors?.getBehaviorDetails)
      .catch(() => null)
    if (det) detailsList.push(det)
  }

  const km = keymapResp?.keymap?.getKeymap
  const studioLayers = km?.layers || []

  const bindingsByBehaviorId = {}
  for (const layer of studioLayers) {
    for (const b of layer.bindings || []) {
      if (!bindingsByBehaviorId[b.behaviorId]) {
        bindingsByBehaviorId[b.behaviorId] = []
      }
      bindingsByBehaviorId[b.behaviorId].push(b)
    }
  }

  const studioBehaviors = {}
  const codeToBehaviorId = {}
  const customBehaviors = {}
  const usedCodes = new Set()
  const pointingSpeeds = { moveSpeed: 600, scrlSpeed: 10 }

  for (const det of detailsList) {
    const key = String(det.displayName || '').trim().toLowerCase()
    let inferredCode = null
    if (!DISPLAY_NAME_TO_CODE[key]) {
      const inferred = inferPointingBehaviorFromBindings(bindingsByBehaviorId[det.id], det.metadata)
      if (inferred && !usedCodes.has(inferred.code)) {
        inferredCode = inferred.code
        if (inferred.code === '&mmv') pointingSpeeds.moveSpeed = inferred.speed
        if (inferred.code === '&msc') pointingSpeeds.scrlSpeed = inferred.speed
      }
    }

    const code = resolveBehaviorCode(det.displayName, det.id, inferredCode, usedCodes)
    usedCodes.add(code)
    studioBehaviors[det.id] = { ...det, code }
    codeToBehaviorId[code] = det.id

    if (!BUILTIN_BEHAVIOR_CODES.has(code)) {
      customBehaviors[code] = buildStudioCustomBehavior(code, det)
    }
  }

  const physData = physResp?.keymap?.getPhysicalLayouts
  const layouts = {}
  const layoutNames = []
  ;(physData?.layouts || []).forEach((pl, idx) => {
    const name = pl.name || `Layout ${idx + 1}`
    layouts[name] = mapPhysicalLayout(pl)
    layoutNames.push(name)
  })
  const activeLayoutName = layoutNames[physData?.activeLayoutIndex || 0] || layoutNames[0] || 'default'
  const layout = layouts[activeLayoutName] || []

  const layerIds = studioLayers.map(l => l.id)
  const layerNames = studioLayers.map((l, i) => l.name || `Layer ${i}`)

  const layers = studioLayers.map(layer =>
    (layer.bindings || []).map(b => {
      const meta = studioBehaviors[b.behaviorId]
      const code = meta?.code || '&none'
      return decodeStudioBinding(code, b, meta)
    })
  )

  return {
    keyboardName: deviceInfo?.name || 'ZMK Studio Device',
    deviceInfo,
    isUnlocked: true,
    layout,
    layouts,
    layoutNames,
    activeLayoutName,
    keymap: {
      layer_names: layerNames,
      layer_node_names: layerNames.map((n, i) => n.toLowerCase().replace(/[^a-z0-9_]+/g, '_') || `layer_${i}`),
      layers,
      layer_sensors: layers.map(() => []),
      reserved_layers: [],
      combos: [],
      conditionalLayers: [],
      macros: [],
      behaviors: [],
      reconfigurations: [],
      customBehaviors,
      dirtySections: {}
    },
    studioMeta: {
      layerIds,
      studioBehaviors,
      codeToBehaviorId,
      pointingSpeeds,
      availableLayers: km?.availableLayers || 0
    }
  }
}

export async function setStudioLayerBinding (conn, layerId, keyPosition, binding, codeToBehaviorId, studioMeta = null) {
  const behaviorId = codeToBehaviorId?.[binding?.value]
  if (behaviorId === undefined) {
    throw new Error(`Behavior ${binding?.value} is not available in this keyboard's Studio firmware.`)
  }

  const { param1, param2 } = encodeStudioBindingParams(
    binding.value,
    binding?.params || [],
    studioMeta
  )

  return callRpcWithTimeout(conn, {
    keymap: {
      setLayerBinding: {
        layerId,
        keyPosition,
        binding: { behaviorId, param1, param2 }
      }
    }
  }, 4000, 'Set live key binding (setLayerBinding)')
}

export async function saveStudioKeymap (conn) {
  return callRpcWithTimeout(conn, { keymap: { saveChanges: true } }, 5000, 'Save changes to flash')
}

export async function discardStudioKeymap (conn) {
  return callRpcWithTimeout(conn, { keymap: { discardChanges: true } }, 5000, 'Discard changes')
}

export function checkStudioReadiness (input, legacyConfText = '') {
  const opts = (input && (Object.prototype.hasOwnProperty.call(input, 'keymap') || Object.prototype.hasOwnProperty.call(input, 'buildYamlText') || Object.prototype.hasOwnProperty.call(input, 'allConfFiles')))
    ? input
    : { keymap: input, confText: legacyConfText }

  const {
    keymap = null,
    confText = '',
    allConfFiles = [],
    buildYamlText = '',
    kconfigDefconfigText = '',
    overlayText = '',
    rawDts = ''
  } = opts

  const confEntries = [
    ...(confText ? [{ name: 'keymap.conf', text: confText }] : []),
    ...(allConfFiles || [])
  ]
  const combinedConfs = confEntries.map(f => f.text || '').join('\n')
  const combinedDts = [overlayText, rawDts].filter(Boolean).join('\n')

  // 1. Studio Enablement (build.yaml cmake-args, any *.conf, or Kconfig.defconfig)
  const inBuildYaml = /-DCONFIG_ZMK_STUDIO\s*=\s*y\b|CONFIG_ZMK_STUDIO\s*=\s*y\b/.test(buildYamlText)
  const matchedConf = confEntries.find(f => /(?:^|\n)\s*CONFIG_ZMK_STUDIO\s*=\s*y\b/.test(f.text || ''))
  const inKconfigDef = /\bconfig\s+ZMK_STUDIO\b[\s\S]*?\bdefault\s+y\b/.test(kconfigDefconfigText)

  const studioEnabled = Boolean(inBuildYaml || matchedConf || inKconfigDef)
  const studioEnabledSource = inBuildYaml
    ? 'build.yaml'
    : matchedConf
      ? matchedConf.name
      : inKconfigDef
        ? 'Kconfig.defconfig'
        : ''

  // 2. USB RPC Transport snippet
  const hasUsbRpcSnippet = /\bstudio-rpc-usb-uart\b/.test(buildYamlText)

  // 3. Physical Layout node + chosen reference
  const hasPhysicalLayout = /compatible\s*=\s*"zmk,physical-layout"/.test(combinedDts) &&
    /&key_physical_attrs\b/.test(combinedDts)
  const hasChosenPhysicalLayout = /zmk,physical-layout\s*=\s*&[A-Za-z0-9_-]+/.test(combinedDts)

  // 4. Unlock binding (&studio_unlock in layers or combos, or CONFIG_ZMK_STUDIO_LOCKING=n)
  const hasUnlockInLayer = (keymap?.layers || []).some(layer =>
    layer.some(b => b?.value === '&studio_unlock')
  )
  const hasUnlockInCombo = (keymap?.combos || []).some(c => c.binding?.value === '&studio_unlock')
  const hasUnlockKey = hasUnlockInLayer || hasUnlockInCombo

  const lockingDisabled =
    /CONFIG_ZMK_STUDIO_LOCKING\s*=\s*n\b/.test(buildYamlText) ||
    /(?:^|\n)\s*CONFIG_ZMK_STUDIO_LOCKING\s*=\s*n\b/.test(combinedConfs) ||
    /\bconfig\s+ZMK_STUDIO_LOCKING\b[\s\S]*?\bdefault\s+n\b/.test(kconfigDefconfigText)

  const reservedCount = keymap?.reserved_layers?.length || 0
  const hasAnyRepoConfig = Boolean(buildYamlText || confEntries.length > 0 || kconfigDefconfigText)

  const checks = [
    {
      id: 'studio-enabled',
      label: 'ZMK Studio Enabled (CONFIG_ZMK_STUDIO=y)',
      status: studioEnabled ? 'pass' : hasAnyRepoConfig ? 'warn' : 'info',
      detail: studioEnabled
        ? `Enabled via ${studioEnabledSource}`
        : 'Not detected in build.yaml (-DCONFIG_ZMK_STUDIO=y), *.conf, or Kconfig.defconfig.'
    },
    {
      id: 'usb-rpc',
      label: 'USB RPC Transport (studio-rpc-usb-uart)',
      status: hasUsbRpcSnippet ? 'pass' : buildYamlText ? 'info' : 'info',
      detail: hasUsbRpcSnippet
        ? 'Found snippet: studio-rpc-usb-uart in build.yaml'
        : 'Not found in build.yaml (required for USB Serial; optional for BLE-only).'
    },
    {
      id: 'physical-layout',
      label: 'Devicetree Physical Layout (zmk,physical-layout)',
      status: hasPhysicalLayout ? 'pass' : combinedDts ? 'info' : 'info',
      detail: hasPhysicalLayout
        ? (hasChosenPhysicalLayout ? 'Found zmk,physical-layout + chosen property' : 'Found zmk,physical-layout node')
        : 'Usually provided by your board/shield DTS (or custom .overlay).'
    },
    {
      id: 'unlock-key',
      label: 'Studio Unlock (&studio_unlock)',
      status: (hasUnlockKey || lockingDisabled) ? 'pass' : 'warn',
      detail: hasUnlockKey
        ? 'Found &studio_unlock in keymap'
        : lockingDisabled
          ? 'Locking disabled (CONFIG_ZMK_STUDIO_LOCKING=n)'
          : 'Add &studio_unlock to a layer/combo unless CONFIG_ZMK_STUDIO_LOCKING=n is set.'
    }
  ]

  const issues = []
  if (!hasUnlockKey && !lockingDisabled) {
    issues.push('Add &studio_unlock to at least one layer or combo so you can unlock ZMK Studio (unless CONFIG_ZMK_STUDIO_LOCKING=n).')
  }
  if (hasAnyRepoConfig && !studioEnabled) {
    issues.push('Enable CONFIG_ZMK_STUDIO=y in build.yaml (central target cmake-args), a *.conf file, or Kconfig.defconfig.')
  }
  if (buildYamlText && !hasUsbRpcSnippet) {
    issues.push('For USB connections, add snippet: studio-rpc-usb-uart to the central/dongle target in build.yaml.')
  }

  return {
    studioEnabled,
    studioEnabledSource,
    hasConfigFlag: studioEnabled,
    hasUsbRpcSnippet,
    hasPhysicalLayout,
    hasChosenPhysicalLayout,
    hasUnlockKey,
    lockingDisabled,
    reservedCount,
    checks,
    issues
  }
}
