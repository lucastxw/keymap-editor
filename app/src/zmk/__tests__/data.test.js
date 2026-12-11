import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

import appBehaviors from '../data/zmk-behaviors.json'
import appKeycodes from '../data/zmk-keycodes.json'

const repoRoot = path.resolve(import.meta.dirname, '../../../..')
const apiBehaviors = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'api/services/zmk/data/zmk-behaviors.json'), 'utf8')
)
const apiKeycodes = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'api/services/zmk/data/zmk-keycodes.json'), 'utf8')
)

describe('ZMK data definitions', () => {
  it('keeps frontend and backend ZMK behavior and keycode definitions in sync', () => {
    expect(appBehaviors).toEqual(apiBehaviors)
    expect(appKeycodes).toEqual(apiKeycodes)
  })

  it('includes modern ZMK behaviors and replaces &reset with &sys_reset', () => {
    const byCode = Object.fromEntries(appBehaviors.map(b => [b.code, b]))

    expect(byCode['&reset']).toBeUndefined()
    for (const code of ['&sys_reset', '&soft_off', '&studio_unlock', '&kt', '&gresc', '&mkp', '&mmv', '&msc']) {
      expect(byCode[code]).toBeDefined()
    }

    expect(byCode['&mkp'].includes).toContain('#include <dt-bindings/zmk/pointing.h>')
    expect(byCode['&mmv'].includes).toContain('#include <dt-bindings/zmk/pointing.h>')
    expect(byCode['&msc'].includes).toContain('#include <dt-bindings/zmk/pointing.h>')
  })

  it('includes updated &bt, &out, and &rgb_ug commands and corrected descriptions', () => {
    const byCode = Object.fromEntries(appBehaviors.map(b => [b.code, b]))

    const btCommands = byCode['&bt'].commands.map(c => c.code)
    expect(btCommands).toEqual(expect.arrayContaining(['BT_CLR', 'BT_CLR_ALL', 'BT_NXT', 'BT_PRV', 'BT_SEL', 'BT_DISC']))

    const outByCode = Object.fromEntries(byCode['&out'].commands.map(c => [c.code, c]))
    expect(outByCode.OUT_BLE.description).toMatch(/Bluetooth/i)
    expect(outByCode.OUT_USB.description).toMatch(/USB/i)
    expect(outByCode.OUT_NONE).toBeDefined()

    const rgbCommands = byCode['&rgb_ug'].commands.map(c => c.code)
    expect(rgbCommands).toEqual(expect.arrayContaining(['RGB_TOG', 'RGB_ON', 'RGB_OFF']))
  })

  it('includes modern ZMK keycodes like GLOBE, C_SUBTITLES, and SYSTEM_POWER', () => {
    const names = new Set(appKeycodes.flatMap(k => k.names))
    for (const code of ['GLOBE', 'C_AC_NEXT_KEYBOARD_LAYOUT_SELECT', 'C_SUBTITLES', 'SYSTEM_POWER', 'SYSTEM_SLEEP', 'SYSTEM_WAKE_UP']) {
      expect(names.has(code)).toBe(true)
    }
  })
})
