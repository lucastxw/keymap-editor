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
})
