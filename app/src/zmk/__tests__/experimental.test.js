import { describe, expect, it } from 'vitest'
import {
  callRpcWithTimeout,
  checkStudioReadiness,
  hidUsageToZmkParam,
  zmkParamToHidUsage
} from '../studioClient'
import {
  parseKeymapSensorsDts,
  parseMatrixTransformDts,
  parsePhysicalLayoutDts
} from '../dtsLayoutParser'
import {
  generateWakeupOverlaySnippet,
  parseKconfig,
  parseWestYml,
  setKconfigOption
} from '../configFiles'
import { parseKeymapDts } from '../parser'
import { generateKeymapDts } from '../generator'

describe('ZMK Studio client helpers', () => {
  it('round-trips HID usage parameters with modifier masks', () => {
    const node = { value: 'LC', params: [{ value: 'LS', params: [{ value: 'A', params: [] }] }] }
    const hid = zmkParamToHidUsage(node)
    expect(hidUsageToZmkParam(hid)).toEqual(node)
  })

  it('checks ZMK Studio readiness from keymap and .conf', () => {
    const keymap = {
      layers: [[{ value: '&kp', params: [{ value: 'A', params: [] }] }]],
      reserved_layers: ['extra1']
    }
    const res = checkStudioReadiness(keymap, 'CONFIG_ZMK_SLEEP=y\n')
    expect(res.hasUnlockKey).toBe(false)
    expect(res.reservedCount).toBe(1)
    expect(res.hasConfigFlag).toBe(false)
    expect(res.issues.length).toBe(2)
  })

  it('detects Studio readiness via build.yaml, central-specific .conf, physical layout, and locking=n', () => {
    const res = checkStudioReadiness({
      keymap: { layers: [[{ value: '&kp', params: [{ value: 'A', params: [] }] }]] },
      buildYamlText: `
        include:
          - board: nice_nano_v2
            shield: split_left
            snippet: studio-rpc-usb-uart
            cmake-args: -DCONFIG_ZMK_STUDIO=y
      `,
      allConfFiles: [{ name: 'split_left.conf', text: 'CONFIG_ZMK_STUDIO_LOCKING=n\n' }],
      overlayText: `
        / {
          chosen { zmk,physical-layout = &phys0; };
          phys0: phys0 {
            compatible = "zmk,physical-layout";
            keys = <&key_physical_attrs 100 100 0 0 0 0 0>;
          };
        };
      `
    })

    expect(res.studioEnabled).toBe(true)
    expect(res.studioEnabledSource).toBe('build.yaml')
    expect(res.hasUsbRpcSnippet).toBe(true)
    expect(res.hasPhysicalLayout).toBe(true)
    expect(res.hasChosenPhysicalLayout).toBe(true)
    expect(res.lockingDisabled).toBe(true)
    expect(res.issues).toEqual([])
  })

  it('rejects hung RPC calls cleanly with callRpcWithTimeout', async () => {
    const neverResolves = () => new Promise(() => {})
    await expect(
      callRpcWithTimeout({}, { core: { getDeviceInfo: true } }, 30, 'Test handshake', neverResolves)
    ).rejects.toThrow(/Test handshake timed out/)
  })
})

describe('Devicetree layout, matrix-transform, and sensor parsers', () => {
  it('parses zmk,physical-layout key-physical-attrs', () => {
    const dts = `
      physical_layout0: physical_layout_0 {
        compatible = "zmk,physical-layout";
        keys = <
          &key_physical_attrs 100 100 0 0 0 0 0
          &key_physical_attrs 150 100 100 25 1200 100 25
        >;
      };
    `
    const layout = parsePhysicalLayoutDts(dts)
    expect(layout).toEqual([
      { row: 0, col: 0, u: 1, h: 1, x: 0, y: 0, r: 0, rx: 0, ry: 0 },
      { row: 0, col: 1, u: 1.5, h: 1, x: 1, y: 0.25, r: 12, rx: 1, ry: 0.25 }
    ])
  })

  it('parses zmk,matrix-transform RC coordinates and zmk,keymap-sensors', () => {
    const overlay = `
      default_transform: keymap_transform_0 {
        compatible = "zmk,matrix-transform";
        map = <RC(0,0) RC(0,1) RC(1,0)>;
      };
      sensors: sensors {
        compatible = "zmk,keymap-sensors";
        sensors = <&left_encoder &right_encoder>;
      };
    `
    expect(parseMatrixTransformDts(overlay)).toHaveLength(3)
    expect(parseKeymapSensorsDts(overlay)).toEqual(['left_encoder', 'right_encoder'])
  })
})

describe('Kconfig, west.yml, and soft-off wakeup helpers', () => {
  it('parses and updates Kconfig .conf options cleanly', () => {
    const conf = 'CONFIG_ZMK_SLEEP=y\nCONFIG_ZMK_IDLE_SLEEP_TIMEOUT=900000\n'
    expect(parseKconfig(conf)).toEqual({
      CONFIG_ZMK_SLEEP: true,
      CONFIG_ZMK_IDLE_SLEEP_TIMEOUT: 900000
    })

    const updated = setKconfigOption(conf, 'CONFIG_ZMK_STUDIO', true)
    expect(updated).toContain('CONFIG_ZMK_STUDIO=y')
    expect(setKconfigOption(updated, 'CONFIG_ZMK_SLEEP', false)).toContain('CONFIG_ZMK_SLEEP=n')
  })

  it('parses west.yml projects and generates wakeup overlay snippet', () => {
    const west = `
      manifest:
        projects:
          - name: zmk
            remote: zmkfirmware
            revision: main
    `
    expect(parseWestYml(west)).toEqual([{ name: 'zmk', remote: 'zmkfirmware', revision: 'main' }])
    expect(generateWakeupOverlaySnippet([0, 5])).toContain('zmk,kscan-wakeup-source')
  })
})

describe('Pointing input-processors parsing and generation', () => {
  it('parses and emits input-processors listener overrides', () => {
    const dts = `
      / {
        keymap {
          compatible = "zmk,keymap";
          base {
            display-name = "Base";
            bindings = <&kp A &kp B>;
          };
        };
      };

      &mmv_input_listener {
        input-processors = <&zip_xy_scaler 3 2 &zip_temp_layer 1 2000>;
      };
    `
    const { keymap } = parseKeymapDts(dts)
    expect(keymap.inputListeners).toHaveLength(1)
    expect(keymap.inputListeners[0].listener).toBe('&mmv_input_listener')
    expect(keymap.inputListeners[0].processors).toHaveLength(2)

    const emitted = generateKeymapDts([{ row: 0, col: 0, x: 0, y: 0 }, { row: 0, col: 1, x: 1, y: 0 }], keymap)
    expect(emitted).toContain('&mmv_input_listener {')
    expect(emitted).toContain('input-processors = <&zip_xy_scaler 3 2 &zip_temp_layer 1 2000>;')
  })
})
