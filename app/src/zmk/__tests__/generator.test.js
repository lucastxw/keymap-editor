import { describe, expect, it } from 'vitest'
import { generateKeymapDts } from '../generator'
import { parseKeymapDts } from '../parser'

describe('generateKeymapDts', () => {
  const layout = [
    { row: 0, col: 0, x: 0, y: 0 },
    { row: 0, col: 1, x: 1, y: 0 },
    { row: 0, col: 2, x: 2, y: 0 }
  ]

  it('deduplicates required headers and emits display-name', () => {
    const keymap = {
      layer_names: ['Base', 'Mouse'],
      layers: [
        [
          { value: '&kp', params: [{ value: 'A', params: [] }] },
          { value: '&mt', params: [{ value: 'LSHFT', params: [] }, { value: 'B', params: [] }] },
          { value: '&bt', params: [{ value: 'BT_CLR_ALL', params: [] }] }
        ],
        [
          { value: '&mmv', params: [{ value: 'MOVE_UP', params: [] }] },
          { value: '&mkp', params: [{ value: 'LCLK', params: [] }] },
          { value: '&soft_off', params: [] }
        ]
      ]
    }

    const dts = generateKeymapDts(layout, keymap)
    expect(dts).toContain('display-name = "Base";')
    expect(dts).toContain('display-name = "Mouse";')
    expect(dts.match(/#include <dt-bindings\/zmk\/keys\.h>/g)).toHaveLength(1)
    expect(dts.match(/#include <dt-bindings\/zmk\/pointing\.h>/g)).toHaveLength(1)
    expect(dts.match(/#include <dt-bindings\/zmk\/bt\.h>/g)).toHaveLength(1)
  })

  it('preserves surrounding DTS nodes and comments when updating an existing keymap', () => {
    const originalDts = `
#include <behaviors.dtsi>
#include <dt-bindings/zmk/keys.h>

#define BASE 0

/ {
    combos { compatible = "zmk,combos"; };

    keymap {
        compatible = "zmk,keymap";

        default_layer {
            display-name = "Base";
            bindings = <
                &kp A &kp B &kp C
            >;
        };
    };

    conditional_layers { compatible = "zmk,conditional-layers"; };
};
`
    const { keymap } = parseKeymapDts(originalDts)
    keymap.layers[0][2] = { value: '&mmv', params: [{ value: 'MOVE_UP', params: [] }] }

    const updated = generateKeymapDts(layout, keymap, originalDts)
    expect(updated).toContain('#define BASE 0')
    expect(updated).toContain('combos { compatible = "zmk,combos"; };')
    expect(updated).toContain('conditional_layers { compatible = "zmk,conditional-layers"; };')
    expect(updated).toContain('#include <dt-bindings/zmk/pointing.h>')
    expect(updated).toContain('&mmv MOVE_UP')
  })

  it('emits combos, conditional_layers, behaviors, macros, sensors, and reserved slots when dirty', () => {
    const keymap = {
      layer_names: ['Base', 'Nav'],
      layer_node_names: ['base', 'nav'],
      layers: [
        [
          { value: '&kp', params: [{ value: 'A', params: [] }] },
          { value: '&kp', params: [{ value: 'B', params: [] }] },
          { value: '&mo', params: [{ value: '1', params: [] }] }
        ],
        [
          { value: '&trans', params: [] },
          { value: '&trans', params: [] },
          { value: '&trans', params: [] }
        ]
      ],
      layer_sensors: [
        [{ value: '&inc_dec_kp', params: [{ value: 'C_VOL_UP', params: [] }, { value: 'C_VOL_DN', params: [] }] }],
        []
      ],
      reserved_layers: ['extra1'],
      combos: [
        {
          name: 'combo_esc',
          keyPositions: [0, 1],
          binding: { value: '&kp', params: [{ value: 'ESC', params: [] }] },
          timeoutMs: 50,
          layers: [0]
        }
      ],
      conditionalLayers: [{ name: 'tri', ifLayers: [0, 1], thenLayer: 1 }],
      behaviors: [
        {
          bind: '&kt_on',
          node: 'kt_on',
          compatible: 'zmk,behavior-key-toggle',
          bindingCells: 1,
          props: { toggleMode: 'on' }
        }
      ],
      macros: [
        {
          bind: '&hi',
          node: 'hi_macro',
          compatible: 'zmk,behavior-macro',
          bindingCells: 0,
          bindings: [{ value: '&kp', params: [{ value: 'H', params: [] }] }]
        }
      ],
      reconfigurations: [
        { bind: '&mt', props: { tappingTermMs: 180 } }
      ]
    }

    const dts = generateKeymapDts(layout, keymap)
    expect(dts).toContain('sensor-bindings = <&inc_dec_kp C_VOL_UP C_VOL_DN>;')
    expect(dts).toContain('extra1 {\n            status = "reserved";\n        };')
    expect(dts).toContain('compatible = "zmk,combos";')
    expect(dts).toContain('compatible = "zmk,conditional-layers";')
    expect(dts).toContain('toggle-mode = "on";')
    expect(dts).toContain('compatible = "zmk,behavior-macro";')
    expect(dts).toContain('&mt {\n    tapping-term-ms = <180>;\n};')
  })
})
