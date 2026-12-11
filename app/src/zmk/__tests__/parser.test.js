import { describe, expect, it } from 'vitest'
import {
  encodeKeyBinding,
  generateFallbackLayout,
  parseKeyBinding,
  parseKeymapDts,
  parseLayoutJson
} from '../parser'
import { DEMO_PRESETS, loadPreset } from '../presets'

describe('parseKeyBinding & encodeKeyBinding', () => {
  it('parses nested modifier calls and encodes them back identically', () => {
    const parsed = parseKeyBinding('&kp LA(LC(TAB))')
    expect(parsed).toEqual({
      value: '&kp',
      params: [
        {
          value: 'LA',
          params: [
            {
              value: 'LC',
              params: [{ value: 'TAB', params: [] }]
            }
          ]
        }
      ]
    })
    expect(encodeKeyBinding(parsed)).toBe('&kp LA(LC(TAB))')
  })

  it('normalizes legacy &reset to &sys_reset and handles hyphenated/underscored behaviors', () => {
    expect(parseKeyBinding('&reset').value).toBe('&sys_reset')
    expect(parseKeyBinding('&soft_off')).toEqual({ value: '&soft_off', params: [] })
    expect(parseKeyBinding('&studio_unlock')).toEqual({ value: '&studio_unlock', params: [] })
    expect(parseKeyBinding('&mmv MOVE_UP')).toEqual({
      value: '&mmv',
      params: [{ value: 'MOVE_UP', params: [] }]
    })
  })
})

describe('parseKeymapDts', () => {
  it('parses comments, #define macros, display-name, legacy label, and custom behaviors', () => {
    const dts = `
      // Top comment
      #include <behaviors.dtsi>
      #define NAV 1

      / {
        behaviors {
          hm: homerow_mods {
            compatible = "zmk,behavior-hold-tap";
            #binding-cells = <2>;
          };
        };

        keymap {
          compatible = "zmk,keymap";

          base_layer {
            display-name = "BASE";
            bindings = <
              &kp Q  &hm LALT A  &mo NAV
            >;
          };

          nav_layer {
            bindings = <
              &sys_reset  &soft_off  &studio_unlock
            >;
            label = "NAVI";
          };

          unnamed_layer {
            bindings = <
              &trans  &none  &mmv MOVE_UP
            >;
          };
        };
      };
    `

    const { keymap } = parseKeymapDts(dts)
    expect(keymap.layer_names).toEqual(['BASE', 'NAVI', 'unnamed_layer'])
    expect(keymap.layer_node_names).toEqual(['base_layer', 'nav_layer', 'unnamed_layer'])
    expect(keymap.customBehaviors['&hm']).toBeDefined()
    expect(keymap.customBehaviors['&hm'].params).toHaveLength(2)

    expect(keymap.layers[0]).toEqual([
      { value: '&kp', params: [{ value: 'Q', params: [] }] },
      { value: '&hm', params: [{ value: 'LALT', params: [] }, { value: 'A', params: [] }] },
      { value: '&mo', params: [{ value: '1', params: [] }] }
    ])
    expect(keymap.layers[1].map(b => b.value)).toEqual(['&sys_reset', '&soft_off', '&studio_unlock'])
  })
})

describe('parseLayoutJson & generateFallbackLayout', () => {
  it('extracts layout array from info.json or keyboard.json', () => {
    const layout = parseLayoutJson({
      layouts: {
        default_layout: {
          layout: [{ row: 0, col: 0, x: 0, y: 0, w: 1.5 }]
        }
      }
    })
    expect(layout).toEqual([{ row: 0, col: 0, x: 0, y: 0, w: 1.5, u: 1.5, h: 1 }])
  })

  it('generates a clean grid fallback layout for arbitrary key counts', () => {
    const layout = generateFallbackLayout(38)
    expect(layout).toHaveLength(38)
    expect(layout[0]).toMatchObject({ row: 0, col: 0, x: 0, y: 0 })
  })
})

describe('DEMO_PRESETS', () => {
  it('loads all built-in neutral presets cleanly', () => {
    expect(DEMO_PRESETS.length).toBeGreaterThanOrEqual(2)
    for (const preset of DEMO_PRESETS) {
      const loaded = loadPreset(preset.id)
      expect(loaded.layout.length).toBeGreaterThan(0)
      expect(loaded.keymap.layers.length).toBeGreaterThan(0)
      expect(loaded.keymap.layers[0].length).toBe(loaded.layout.length)
    }
  })
})
