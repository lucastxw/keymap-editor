export const COMMON_KCONFIG_OPTIONS = [
  { key: 'CONFIG_ZMK_SLEEP', label: 'Deep Sleep Support', type: 'bool', description: 'Enable deep sleep after idle timeout.' },
  { key: 'CONFIG_ZMK_IDLE_SLEEP_TIMEOUT', label: 'Idle Sleep Timeout (ms)', type: 'int', placeholder: '900000', description: 'Milliseconds of inactivity before deep sleep (900000 = 15 min).' },
  { key: 'CONFIG_ZMK_STUDIO', label: 'ZMK Studio', type: 'bool', description: 'Enable live keymap editing over USB/BLE with ZMK Studio.' },
  { key: 'CONFIG_ZMK_POINTING', label: 'ZMK Pointing / Mouse', type: 'bool', description: 'Enable mouse movement, scrolling, and pointing devices.' },
  { key: 'CONFIG_BT_CTLR_TX_PWR_PLUS_8', label: 'BLE TX Power +8 dBm', type: 'bool', description: 'Boost Bluetooth radio transmit power for better range.' },
  { key: 'CONFIG_ZMK_RGB_UNDERGLOW', label: 'RGB Underglow', type: 'bool', description: 'Enable WS2812 RGB underglow support.' },
  { key: 'CONFIG_ZMK_BACKLIGHT', label: 'Key Backlight', type: 'bool', description: 'Enable single-color LED key backlighting.' },
  { key: 'CONFIG_ZMK_DISPLAY', label: 'OLED / ePaper Display', type: 'bool', description: 'Enable ZMK status screen display driver.' },
  { key: 'CONFIG_ZMK_BATTERY_REPORTING', label: 'Battery Reporting', type: 'bool', description: 'Report battery percentage to connected hosts.' }
]

export function parseKconfig (text) {
  const values = {}
  for (const line of String(text || '').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).trim()
    const rawVal = trimmed.slice(eqIdx + 1).trim()
    if (rawVal === 'y') values[key] = true
    else if (rawVal === 'n') values[key] = false
    else if (/^\d+$/.test(rawVal)) values[key] = Number(rawVal)
    else values[key] = rawVal.replace(/^"|"$/g, '')
  }
  return values
}

export function setKconfigOption (text, key, value) {
  const formatted = typeof value === 'boolean'
    ? `${key}=${value ? 'y' : 'n'}`
    : `${key}=${value}`

  const lines = String(text || '').split('\n')
  const regex = new RegExp(`^\\s*#?\\s*${key}(=|\\s+is not set)`)
  const idx = lines.findIndex(l => regex.test(l))

  if (value === '' || value === null || value === undefined) {
    if (idx !== -1) lines.splice(idx, 1)
    return lines.join('\n').replace(/\n{3,}/g, '\n\n')
  }

  if (idx !== -1) {
    lines[idx] = formatted
    return lines.join('\n')
  }

  return `${String(text || '').trimEnd()}\n${formatted}\n`.replace(/^\n+/, '')
}

export function parseWestYml (text) {
  const projects = []
  const lines = String(text || '').split('\n')
  let current = null

  for (const line of lines) {
    const nameMatch = line.match(/^\s*-\s*name:\s*(\S+)/)
    if (nameMatch) {
      if (current) projects.push(current)
      current = { name: nameMatch[1], remote: '', revision: '' }
      continue
    }
    if (!current) continue
    const remoteMatch = line.match(/^\s*remote:\s*(\S+)/)
    if (remoteMatch) current.remote = remoteMatch[1]
    const revMatch = line.match(/^\s*revision:\s*(\S+)/)
    if (revMatch) current.revision = revMatch[1]
  }
  if (current) projects.push(current)
  return projects
}

export function generateWakeupOverlaySnippet (keyPositions = []) {
  const posList = keyPositions.length > 0 ? keyPositions : [0]
  return [
    '/ {',
    '    wakeup_source: wakeup_source {',
    '        compatible = "zmk,kscan-wakeup-source";',
    '        kscan = <&kscan0>;',
    `        /* Trigger key positions: ${posList.join(', ')} */`,
    '    };',
    '',
    '    soft_off_wakers {',
    '        compatible = "zmk,soft-off-wakeup-sources";',
    '        wakeup-sources = <&wakeup_source>;',
    '    };',
    '};'
  ].join('\n')
}
