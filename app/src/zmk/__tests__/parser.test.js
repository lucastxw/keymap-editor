import { describe, expect, it } from 'vitest'
import {
  detectDeprecations,
  encodeKeyBinding,
  generateFallbackLayout,
  parseKeyBinding,
  parseKeymapDts,
  parseLayoutJson,
  remapLayerIndices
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

describe('extended ZMK DTS parsing, remapping, and deprecation checks', () => {
  it('parses combos, conditional layers, macros, custom behaviors, sensors, and Studio reserved slots', () => {
    const dts = `
      / {
        behaviors {
          hm: homerow_mods {
            compatible = "zmk,behavior-hold-tap";
            #binding-cells = <2>;
            tapping-term-ms = <200>;
            flavor = "balanced";
            hold-trigger-key-positions = <0 1 2>;
            bindings = <&kp>, <&kp>;
          };
          kt_on: kt_on {
            compatible = "zmk,behavior-key-toggle";
            #binding-cells = <1>;
            toggle-mode = "on";
          };
          hi: hi_macro {
            compatible = "zmk,behavior-macro";
            #binding-cells = <0>;
            wait-ms = <10>;
            tap-ms = <15>;
            bindings = <&kp H &kp I>;
          };
        };

        combos {
          compatible = "zmk,combos";
          combo_esc {
            timeout-ms = <40>;
            key-positions = <0 1>;
            bindings = <&kp ESC>;
            layers = <0 1>;
          };
        };

        conditional_layers {
          compatible = "zmk,conditional-layers";
          tri {
            if-layers = <1 2>;
            then-layer = <3>;
          };
        };

        keymap {
          compatible = "zmk,keymap";
          base {
            display-name = "Base";
            bindings = <&kp A &mo 1>;
            sensor-bindings = <&inc_dec_kp C_VOL_UP C_VOL_DN>;
          };
          lower {
            display-name = "Lower";
            bindings = <&trans &trans>;
          };
          raise {
            display-name = "Raise";
            bindings = <&trans &trans>;
          };
          adjust {
            display-name = "Adjust";
            bindings = <&trans &trans>;
          };
          extra1 {
            status = "reserved";
          };
        };
      };
    `

    const { keymap } = parseKeymapDts(dts)
    expect(keymap.behaviors).toHaveLength(2)
    expect(keymap.behaviors[0].props.holdTriggerKeyPositions).toEqual([0, 1, 2])
    expect(keymap.behaviors[1].props.toggleMode).toBe('on')
    expect(keymap.macros).toHaveLength(1)
    expect(keymap.macros[0].waitMs).toBe(10)
    expect(keymap.combos).toHaveLength(1)
    expect(keymap.combos[0].layers).toEqual([0, 1])
    expect(keymap.conditionalLayers).toEqual([
      expect.objectContaining({ name: 'tri', ifLayers: [1, 2], thenLayer: 3 })
    ])
    expect(keymap.layer_sensors[0]).toHaveLength(1)
    expect(keymap.reserved_layers).toEqual(['extra1'])

    const remapped = remapLayerIndices(keymap, { 0: 0, 1: 2, 2: 1, 3: 3 })
    expect(remapped.layers[0][1].params[0].value).toBe('2')
    expect(remapped.combos[0].layers).toEqual([0, 2])
    expect(remapped.conditionalLayers[0].ifLayers).toEqual([2, 1])
  })

  it('detects legacy &reset, global-quick-tap, and layer label deprecations', () => {
    const legacyDts = `
      / {
        behaviors {
          hm: hm {
            compatible = "zmk,behavior-hold-tap";
            #binding-cells = <2>;
            global-quick-tap;
            bindings = <&kp>, <&kp>;
          };
        };
        keymap {
          compatible = "zmk,keymap";
          base {
            label = "Base";
            bindings = <&reset &bt BT_SEL>;
          };
        };
      };
    `
    const { keymap } = parseKeymapDts(legacyDts)
    const warnings = detectDeprecations(legacyDts, keymap)
    const ids = warnings.map(w => w.id)
    expect(ids).toContain('legacy-reset')
    expect(ids).toContain('global-quick-tap')
    expect(ids).toContain('layer-label-prop')
    expect(ids).toContain('bt-missing-index')
  })
})
