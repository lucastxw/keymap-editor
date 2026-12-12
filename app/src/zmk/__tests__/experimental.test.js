import { describe, expect, it, vi } from 'vitest'
import {
  callRpcWithTimeout,
  checkStudioReadiness,
  closeSerialPort,
  decodeStudioBinding,
  decodeStudioPointingMove,
  disconnectZmkStudio,
  encodeStudioBindingParams,
  encodeStudioPointingMove,
  hidUsageToZmkParam,
  inferPointingBehaviorFromBindings,
  openSerialTransport,
  resolveBehaviorCode,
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

  it('decodes and round-trips packed ZMK Studio pointing move and scroll vectors', () => {
    expect(decodeStudioPointingMove(64536, 'mmv')).toBe('MOVE_UP')
    expect(decodeStudioPointingMove(1000, 'mmv')).toBe('MOVE_DOWN')
    expect(decodeStudioPointingMove(4229431296, 'mmv')).toBe('MOVE_LEFT')
    expect(decodeStudioPointingMove(65536000, 'mmv')).toBe('MOVE_RIGHT')

    expect(decodeStudioPointingMove(15, 'msc')).toBe('SCRL_UP')
    expect(decodeStudioPointingMove(65521, 'msc')).toBe('SCRL_DOWN')
    expect(decodeStudioPointingMove(4293984256, 'msc')).toBe('SCRL_LEFT')
    expect(decodeStudioPointingMove(983040, 'msc')).toBe('SCRL_RIGHT')

    expect(encodeStudioPointingMove('MOVE_UP', 1000)).toBe(64536)
    expect(encodeStudioPointingMove('MOVE_DOWN', 1000)).toBe(1000)
    expect(encodeStudioPointingMove('MOVE_LEFT', 1000)).toBe(4229431296)
    expect(encodeStudioPointingMove('MOVE_RIGHT', 1000)).toBe(65536000)

    expect(encodeStudioPointingMove('SCRL_UP', 15)).toBe(15)
    expect(encodeStudioPointingMove('SCRL_DOWN', 15)).toBe(65521)
    expect(encodeStudioPointingMove('SCRL_LEFT', 15)).toBe(4293984256)
    expect(encodeStudioPointingMove('SCRL_RIGHT', 15)).toBe(983040)
  })

  it('infers &mmv and &msc from layer bindings when displayName is empty', () => {
    const mmvBindings = [
      { behaviorId: 2, param1: 64536, param2: 0 },
      { behaviorId: 2, param1: 1000, param2: 0 },
      { behaviorId: 2, param1: 4229431296, param2: 0 },
      { behaviorId: 2, param1: 65536000, param2: 0 }
    ]
    const mscBindings = [
      { behaviorId: 3, param1: 15, param2: 0 },
      { behaviorId: 3, param1: 65521, param2: 0 },
      { behaviorId: 3, param1: 4293984256, param2: 0 },
      { behaviorId: 3, param1: 983040, param2: 0 }
    ]

    expect(inferPointingBehaviorFromBindings(mmvBindings)).toEqual({ code: '&mmv', speed: 1000 })
    expect(inferPointingBehaviorFromBindings(mscBindings)).toEqual({ code: '&msc', speed: 15 })
    expect(resolveBehaviorCode('', 2, '&mmv')).toBe('&mmv')
    expect(resolveBehaviorCode('', 3, '&msc')).toBe('&msc')
    expect(resolveBehaviorCode('mouse_move', 2)).toBe('&mmv')
    expect(resolveBehaviorCode('mouse_scroll', 3)).toBe('&msc')
    expect(resolveBehaviorCode('Home Row Mod', 9)).toBe('&home_row_mod')
  })

  it('decodes and round-trips &mkp, &bt, &out, &rgb_ug, &bl, and &ext_power commands', () => {
    const mkpIds = [1, 2, 4, 8, 16]
    const mkpCodes = ['MB1', 'MB2', 'MB3', 'MB4', 'MB5']
    mkpIds.forEach((id, i) => {
      const decoded = decodeStudioBinding('&mkp', { param1: id, param2: 0 })
      expect(decoded).toEqual({ value: '&mkp', params: [{ value: mkpCodes[i], params: [] }] })
      expect(encodeStudioBindingParams('&mkp', decoded.params)).toEqual({ param1: id, param2: 0 })
    })
    expect(encodeStudioBindingParams('&mkp', [{ value: 'LCLK', params: [] }])).toEqual({ param1: 1, param2: 0 })
    expect(encodeStudioBindingParams('&mkp', [{ value: 'RCLK', params: [] }])).toEqual({ param1: 2, param2: 0 })
    expect(encodeStudioBindingParams('&mkp', [{ value: 'MCLK', params: [] }])).toEqual({ param1: 4, param2: 0 })

    expect(decodeStudioBinding('&bt', { param1: 0, param2: 0 })).toEqual({
      value: '&bt',
      params: [{ value: 'BT_CLR', params: [] }]
    })
    expect(decodeStudioBinding('&bt', { param1: 3, param2: 2 })).toEqual({
      value: '&bt',
      params: [{ value: 'BT_SEL', params: [] }, { value: '2', params: [] }]
    })
    expect(encodeStudioBindingParams('&bt', [{ value: 'BT_SEL', params: [] }, { value: '2', params: [] }])).toEqual({
      param1: 3,
      param2: 2
    })
    expect(decodeStudioBinding('&bt', { param1: 5, param2: 1 })).toEqual({
      value: '&bt',
      params: [{ value: 'BT_DISC', params: [] }, { value: '1', params: [] }]
    })
    expect(decodeStudioBinding('&bt', { param1: 4, param2: 0 })).toEqual({
      value: '&bt',
      params: [{ value: 'BT_CLR_ALL', params: [] }]
    })

    for (const [id, cmd] of [[0, 'OUT_TOG'], [1, 'OUT_USB'], [2, 'OUT_BLE']]) {
      const dec = decodeStudioBinding('&out', { param1: id, param2: 0 })
      expect(dec).toEqual({ value: '&out', params: [{ value: cmd, params: [] }] })
      expect(encodeStudioBindingParams('&out', dec.params)).toEqual({ param1: id, param2: 0 })
    }

    expect(decodeStudioBinding('&rgb_ug', { param1: 0, param2: 0 })).toEqual({
      value: '&rgb_ug',
      params: [{ value: 'RGB_TOG', params: [] }]
    })
    expect(encodeStudioBindingParams('&rgb_ug', [{ value: 'RGB_EFF', params: [] }])).toEqual({
      param1: 11,
      param2: 0
    })

    expect(decodeStudioBinding('&bl', { param1: 2, param2: 0 })).toEqual({
      value: '&bl',
      params: [{ value: 'BL_TOG', params: [] }]
    })
    expect(decodeStudioBinding('&bl', { param1: 6, param2: 50 })).toEqual({
      value: '&bl',
      params: [{ value: 'BL_SET', params: [] }, { value: '50', params: [] }]
    })
    expect(encodeStudioBindingParams('&bl', [{ value: 'BL_SET', params: [] }, { value: '50', params: [] }])).toEqual({
      param1: 6,
      param2: 50
    })

    for (const [id, cmd] of [[0, 'EP_OFF'], [1, 'EP_ON'], [2, 'EP_TOG']]) {
      const dec = decodeStudioBinding('&ext_power', { param1: id, param2: 0 })
      expect(dec).toEqual({ value: '&ext_power', params: [{ value: cmd, params: [] }] })
      expect(encodeStudioBindingParams('&ext_power', dec.params)).toEqual({ param1: id, param2: 0 })
    }
  })

  it('decodes and encodes metadata-driven custom hold-tap behaviors and consumer/alias HID usages', () => {
    const customMeta = {
      id: 9,
      displayName: 'Home Row Mod',
      metadata: [{
        param1: [{ name: 'Hold Key', hidUsage: { keyboardMax: 0xe7, consumerMax: 0 } }],
        param2: [{ name: 'Tap Key', hidUsage: { keyboardMax: 0xe7, consumerMax: 0 } }]
      }]
    }
    const studioMeta = {
      codeToBehaviorId: { '&home_row_mod': 9 },
      studioBehaviors: { 9: customMeta }
    }

    const decoded = decodeStudioBinding('&home_row_mod', {
      param1: (0x07 << 16) | 0xe1,
      param2: (0x07 << 16) | 0x04
    }, customMeta)
    expect(decoded).toEqual({
      value: '&home_row_mod',
      params: [
        { value: 'LSHFT', params: [] },
        { value: 'A', params: [] }
      ]
    })
    expect(encodeStudioBindingParams('&home_row_mod', decoded.params, studioMeta)).toEqual({
      param1: (0x07 << 16) | 0xe1,
      param2: (0x07 << 16) | 0x04
    })

    const volUpHid = zmkParamToHidUsage({ value: 'C_VOL_UP', params: [] })
    expect(hidUsageToZmkParam(volUpHid)).toEqual({ value: 'C_VOL_UP', params: [] })

    const ppHid = zmkParamToHidUsage({ value: 'C_PP', params: [] })
    expect(hidUsageToZmkParam(ppHid)).toEqual({ value: 'C_PP', params: [] })

    expect(hidUsageToZmkParam(zmkParamToHidUsage({ value: 'ENTER', params: [] }))).toEqual({ value: 'RET', params: [] })
    expect(hidUsageToZmkParam(zmkParamToHidUsage({ value: 'BACKSPACE', params: [] }))).toEqual({ value: 'BSPC', params: [] })
  })

  it('closeSerialPort and disconnectZmkStudio tolerate stream errors and always close port', async () => {
    const port = {
      readable: {
        locked: true,
        cancel: vi.fn().mockRejectedValue(new Error('cancel failed'))
      },
      writable: {
        locked: true,
        abort: vi.fn().mockRejectedValue(new Error('abort failed'))
      },
      close: vi.fn().mockResolvedValue(undefined)
    }

    // Unlock streams shortly after disconnect begins
    setTimeout(() => {
      port.readable.locked = false
      port.writable.locked = false
    }, 25)

    const sessionAbort = new AbortController()
    const transportAbort = new AbortController()
    const session = {
      abortController: sessionAbort,
      notificationDone: Promise.resolve(),
      transport: {
        abortController: transportAbort,
        close: () => closeSerialPort(port)
      }
    }

    await disconnectZmkStudio(session)
    // Calling disconnectZmkStudio again is idempotent
    await disconnectZmkStudio(session)

    expect(sessionAbort.signal.aborted).toBe(true)
    expect(transportAbort.signal.aborted).toBe(true)
    expect(port.writable.abort).toHaveBeenCalledTimes(1)
    expect(port.readable.cancel).toHaveBeenCalledTimes(1)
    expect(port.close).toHaveBeenCalledTimes(1)
  })

  it('openSerialTransport closes an already-open port before reopening', async () => {
    const callOrder = []
    const port = {
      readable: { locked: false, cancel: vi.fn(async () => { callOrder.push('cancel') }) },
      writable: { locked: false, abort: vi.fn(async () => { callOrder.push('abort') }) },
      close: vi.fn(async () => { callOrder.push('close') }),
      open: vi.fn(async () => { callOrder.push('open') }),
      getInfo: () => ({ usbVendorId: 0x1d50, usbProductId: 0x615e })
    }
    const serialApi = {
      requestPort: vi.fn().mockResolvedValue(port)
    }

    const transport = await openSerialTransport(serialApi)
    expect(callOrder).toEqual(['abort', 'cancel', 'close', 'open'])
    expect(port.open).toHaveBeenCalledWith({ baudRate: 12500 })
    expect(transport.label).toContain(':')

    await transport.close()
    expect(port.close).toHaveBeenCalledTimes(2)
  })

  it('disconnectZmkStudio stops BLE notifications and disconnects GATT', async () => {
    const closeSpy = vi.fn().mockResolvedValue(undefined)
    const session = {
      abortController: new AbortController(),
      notificationDone: Promise.resolve(),
      transport: {
        abortController: new AbortController(),
        close: closeSpy
      }
    }

    await disconnectZmkStudio(session)
    expect(closeSpy).toHaveBeenCalledTimes(1)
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
