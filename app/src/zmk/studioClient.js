import { call_rpc, create_rpc_connection } from '@zmkfirmware/zmk-studio-ts-client'
import { LockState } from '@zmkfirmware/zmk-studio-ts-client/core'
import { connect as connectSerial } from '@zmkfirmware/zmk-studio-ts-client/transport/serial'
import { connect as connectGatt } from '@zmkfirmware/zmk-studio-ts-client/transport/gatt'

export function isWebSerialSupported () {
  return typeof navigator !== 'undefined' && 'serial' in navigator
}

export function isWebBluetoothSupported () {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

const DISPLAY_NAME_TO_CODE = {
  'key press': '&kp',
  'momentary layer': '&mo',
  'layer-tap': '&lt',
  'layer tap': '&lt',
  'mod-tap': '&mt',
  'mod tap': '&mt',
  transparent: '&trans',
  none: '&none',
  'to layer': '&to',
  'toggle layer': '&tog',
  'sticky layer': '&sl',
  'sticky key': '&sk',
  'key toggle': '&kt',
  'caps word': '&caps_word',
  'key repeat': '&key_repeat',
  bluetooth: '&bt',
  'output selection': '&out',
  'external power': '&ext_power',
  'rgb underglow': '&rgb_ug',
  backlight: '&bl',
  'system reset': '&sys_reset',
  bootloader: '&bootloader',
  'soft off': '&soft_off',
  'zmk studio unlock': '&studio_unlock',
  'grave/escape': '&gresc',
  'mouse key press': '&mkp',
  'mouse move': '&mmv',
  'mouse scroll': '&msc'
}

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
  0x49: 'INS', 0x4a: 'HOME', 0x4b: 'PG_UP', 0x4c: 'DEL', 0x4d: 'END', 0x4e: 'PG_DN',
  0x4f: 'RIGHT', 0x50: 'LEFT', 0x51: 'DOWN', 0x52: 'UP',
  0xe0: 'LCTRL', 0xe1: 'LSHFT', 0xe2: 'LALT', 0xe3: 'LGUI',
  0xe4: 'RCTRL', 0xe5: 'RSHFT', 0xe6: 'RALT', 0xe7: 'RGUI'
}

const ZMK_TO_HID_KB_USAGE = Object.fromEntries(
  Object.entries(HID_KB_USAGE_TO_ZMK).map(([usage, code]) => [code, Number(usage)])
)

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
    baseCode = id === 0xe9 ? 'C_VOL_UP' : id === 0xea ? 'C_VOL_DN' : id === 0xe2 ? 'C_MUTE' : id === 0xcd ? 'C_PP' : `C_${id}`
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
  const val = String(current?.value ?? '')
  if (/^\d+$/.test(val)) return Number(val)
  const usageId = ZMK_TO_HID_KB_USAGE[val] ?? 0
  return ((modMask & 0xff) << 24) | (0x07 << 16) | (usageId & 0xffff)
}

function resolveBehaviorCode (displayName, id) {
  const key = String(displayName || '').trim().toLowerCase()
  return DISPLAY_NAME_TO_CODE[key] || `&studio_${id}`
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

export async function connectZmkStudio (transportType = 'serial') {
  const transport = transportType === 'ble' ? await connectGatt() : await connectSerial()
  const conn = create_rpc_connection(transport)
  return { conn, transport }
}

export async function fetchStudioSnapshot (conn) {
  const [infoResp, lockResp, physResp, keymapResp, listBehResp] = await Promise.all([
    call_rpc(conn, { core: { getDeviceInfo: true } }),
    call_rpc(conn, { core: { getLockState: true } }),
    call_rpc(conn, { keymap: { getPhysicalLayouts: true } }),
    call_rpc(conn, { keymap: { getKeymap: true } }),
    call_rpc(conn, { behaviors: { listAllBehaviors: true } })
  ])

  const behaviorIds = listBehResp?.behaviors?.listAllBehaviors?.behaviors || []
  const detailsList = await Promise.all(
    behaviorIds.map(id =>
      call_rpc(conn, { behaviors: { getBehaviorDetails: { behaviorId: id } } })
        .then(r => r?.behaviors?.getBehaviorDetails)
        .catch(() => null)
    )
  )

  const studioBehaviors = {}
  const codeToBehaviorId = {}
  for (const det of detailsList) {
    if (!det) continue
    const code = resolveBehaviorCode(det.displayName, det.id)
    studioBehaviors[det.id] = { ...det, code }
    codeToBehaviorId[code] = det.id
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

  const km = keymapResp?.keymap?.getKeymap
  const studioLayers = km?.layers || []
  const layerIds = studioLayers.map(l => l.id)
  const layerNames = studioLayers.map((l, i) => l.name || `Layer ${i}`)

  const layers = studioLayers.map(layer =>
    (layer.bindings || []).map(b => {
      const meta = studioBehaviors[b.behaviorId]
      const code = meta?.code || '&none'
      if (code === '&trans' || code === '&none' || code === '&caps_word' || code === '&key_repeat' || code === '&studio_unlock' || code === '&sys_reset' || code === '&bootloader' || code === '&soft_off' || code === '&gresc') {
        return { value: code, params: [] }
      }
      if (code === '&mo' || code === '&to' || code === '&tog' || code === '&sl') {
        return { value: code, params: [{ value: String(b.param1 || 0), params: [] }] }
      }
      if (code === '&lt') {
        return {
          value: code,
          params: [
            { value: String(b.param1 || 0), params: [] },
            hidUsageToZmkParam(b.param2 || 0)
          ]
        }
      }
      if (code === '&mt') {
        return {
          value: code,
          params: [
            hidUsageToZmkParam(b.param1 || 0),
            hidUsageToZmkParam(b.param2 || 0)
          ]
        }
      }
      if (code === '&kp' || code === '&sk' || code === '&kt') {
        return {
          value: code,
          params: [hidUsageToZmkParam(b.param1 || 0)]
        }
      }
      return {
        value: code,
        params: [
          ...(b.param1 ? [{ value: String(b.param1), params: [] }] : []),
          ...(b.param2 ? [{ value: String(b.param2), params: [] }] : [])
        ]
      }
    })
  )

  return {
    keyboardName: infoResp?.core?.getDeviceInfo?.name || 'ZMK Studio Device',
    deviceInfo: infoResp?.core?.getDeviceInfo || null,
    isUnlocked: lockResp?.core?.getLockState === LockState.ZMK_STUDIO_CORE_LOCK_STATE_UNLOCKED,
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
      customBehaviors: {},
      dirtySections: {}
    },
    studioMeta: {
      layerIds,
      studioBehaviors,
      codeToBehaviorId,
      availableLayers: km?.availableLayers || 0
    }
  }
}

export async function setStudioLayerBinding (conn, layerId, keyPosition, binding, codeToBehaviorId) {
  const behaviorId = codeToBehaviorId?.[binding?.value]
  if (behaviorId === undefined) {
    throw new Error(`Behavior ${binding?.value} is not available in this keyboard's Studio firmware.`)
  }

  let param1 = 0
  let param2 = 0
  const p = binding?.params || []
  if (binding.value === '&mo' || binding.value === '&to' || binding.value === '&tog' || binding.value === '&sl') {
    param1 = Number(p[0]?.value || 0)
  } else if (binding.value === '&lt') {
    param1 = Number(p[0]?.value || 0)
    param2 = zmkParamToHidUsage(p[1])
  } else if (binding.value === '&mt') {
    param1 = zmkParamToHidUsage(p[0])
    param2 = zmkParamToHidUsage(p[1])
  } else if (binding.value === '&kp' || binding.value === '&sk' || binding.value === '&kt') {
    param1 = zmkParamToHidUsage(p[0])
  } else {
    param1 = Number(p[0]?.value || 0) || 0
    param2 = Number(p[1]?.value || 0) || 0
  }

  return call_rpc(conn, {
    keymap: {
      setLayerBinding: {
        layerId,
        keyPosition,
        binding: { behaviorId, param1, param2 }
      }
    }
  })
}

export async function saveStudioKeymap (conn) {
  return call_rpc(conn, { keymap: { saveChanges: true } })
}

export async function discardStudioKeymap (conn) {
  return call_rpc(conn, { keymap: { discardChanges: true } })
}

export function checkStudioReadiness (keymap, confText = '') {
  const hasUnlockKey = (keymap?.layers || []).some(layer =>
    layer.some(b => b?.value === '&studio_unlock')
  )
  const reservedCount = keymap?.reserved_layers?.length || 0
  const hasConfigFlag = /(?:^|\n)\s*CONFIG_ZMK_STUDIO\s*=\s*y\b/.test(confText || '')

  const issues = []
  if (!hasUnlockKey) {
    issues.push('Add &studio_unlock to at least one layer so you can unlock ZMK Studio on your keyboard.')
  }
  if (confText && !hasConfigFlag) {
    issues.push('Enable CONFIG_ZMK_STUDIO=y in your keyboard .conf file.')
  }

  return { hasUnlockKey, reservedCount, hasConfigFlag, issues }
}
