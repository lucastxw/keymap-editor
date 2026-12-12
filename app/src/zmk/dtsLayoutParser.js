/**
 * Parse `zmk,physical-layout` `key-physical-attrs` from DTS/overlay source.
 * @param {string} dtsText
 * @returns {Array | null}
 */
export function parsePhysicalLayoutDts (dtsText) {
  const text = String(dtsText || '')
  if (!/compatible\s*=\s*"zmk,physical-layout"/.test(text)) return null

  const attrsMatch = text.match(/keys\s*=\s*<([\s\S]*?)>\s*;/)
  if (!attrsMatch) return null

  const tupleRegex = /&key_physical_attrs\s+([-\d]+)\s+([-\d]+)\s+([-\d]+)\s+([-\d]+)\s+([-\d]+)\s+([-\d]+)\s+([-\d]+)/g
  const keys = []
  let match
  while ((match = tupleRegex.exec(attrsMatch[1])) !== null) {
    keys.push({
      row: 0,
      col: keys.length,
      u: Number(match[1]) / 100,
      h: Number(match[2]) / 100,
      x: Number(match[3]) / 100,
      y: Number(match[4]) / 100,
      r: Number(match[5]) / 100,
      rx: Number(match[6]) / 100,
      ry: Number(match[7]) / 100
    })
  }

  return keys.length > 0 ? keys : null
}

/**
 * Parse `zmk,matrix-transform` `RC(row,col)` coordinates into a grid layout.
 * @param {string} dtsText
 * @returns {Array | null}
 */
export function parseMatrixTransformDts (dtsText) {
  const text = String(dtsText || '')
  if (!/compatible\s*=\s*"zmk,matrix-transform"/.test(text)) return null

  const mapMatch = text.match(/map\s*=\s*<([\s\S]*?)>\s*;/)
  if (!mapMatch) return null

  const rcRegex = /RC\(\s*(\d+)\s*,\s*(\d+)\s*\)/g
  const keys = []
  let match
  while ((match = rcRegex.exec(mapMatch[1])) !== null) {
    const row = Number(match[1])
    const col = Number(match[2])
    keys.push({ row, col, x: col, y: row, u: 1, h: 1 })
  }

  return keys.length > 0 ? keys : null
}

/**
 * Parse `compatible = "zmk,keymap-sensors"; sensors = <&enc1 &enc2>;` from overlay/dtsi.
 * @param {string} dtsText
 * @returns {string[]}
 */
export function parseKeymapSensorsDts (dtsText) {
  const text = String(dtsText || '')
  if (!/compatible\s*=\s*"zmk,keymap-sensors"/.test(text)) return []
  const sensorsMatch = text.match(/sensors\s*=\s*<([\s\S]*?)>\s*;/)
  if (!sensorsMatch) return []
  return [...sensorsMatch[1].matchAll(/&([A-Za-z0-9_-]+)/g)].map(m => m[1])
}
