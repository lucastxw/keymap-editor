import { generateFallbackLayout, parseKeymapDts, parseLayoutJson } from './parser'

const CORNE_LAYOUT_JSON = {
  id: 'corne',
  name: 'Corne / crkbd (42-key)',
  layouts: {
    default_layout: {
      layout: [
        { row: 0, col: 0, x: 0, y: 0.3 },
        { row: 0, col: 1, x: 1, y: 0.2 },
        { row: 0, col: 2, x: 2, y: 0.05 },
        { row: 0, col: 3, x: 3, y: 0 },
        { row: 0, col: 4, x: 4, y: 0.1 },
        { row: 0, col: 5, x: 5, y: 0.2 },
        { row: 0, col: 6, x: 8, y: 0.2 },
        { row: 0, col: 7, x: 9, y: 0.1 },
        { row: 0, col: 8, x: 10, y: 0 },
        { row: 0, col: 9, x: 11, y: 0.05 },
        { row: 0, col: 10, x: 12, y: 0.2 },
        { row: 0, col: 11, x: 13, y: 0.3 },

        { row: 1, col: 0, x: 0, y: 1.3 },
        { row: 1, col: 1, x: 1, y: 1.2 },
        { row: 1, col: 2, x: 2, y: 1.05 },
        { row: 1, col: 3, x: 3, y: 1 },
        { row: 1, col: 4, x: 4, y: 1.1 },
        { row: 1, col: 5, x: 5, y: 1.2 },
        { row: 1, col: 6, x: 8, y: 1.2 },
        { row: 1, col: 7, x: 9, y: 1.1 },
        { row: 1, col: 8, x: 10, y: 1 },
        { row: 1, col: 9, x: 11, y: 1.05 },
        { row: 1, col: 10, x: 12, y: 1.2 },
        { row: 1, col: 11, x: 13, y: 1.3 },

        { row: 2, col: 0, x: 0, y: 2.3 },
        { row: 2, col: 1, x: 1, y: 2.2 },
        { row: 2, col: 2, x: 2, y: 2.05 },
        { row: 2, col: 3, x: 3, y: 2 },
        { row: 2, col: 4, x: 4, y: 2.1 },
        { row: 2, col: 5, x: 5, y: 2.2 },
        { row: 2, col: 6, x: 8, y: 2.2 },
        { row: 2, col: 7, x: 9, y: 2.1 },
        { row: 2, col: 8, x: 10, y: 2 },
        { row: 2, col: 9, x: 11, y: 2.05 },
        { row: 2, col: 10, x: 12, y: 2.2 },
        { row: 2, col: 11, x: 13, y: 2.3 },

        { row: 3, col: 3, x: 3.5, y: 3.3 },
        { row: 3, col: 4, x: 4.5, y: 3.4, r: 12, rx: 4.5, ry: 3.4 },
        { row: 3, col: 5, x: 5.6, y: 3.6, h: 1.5, r: 24, rx: 5.6, ry: 3.6 },
        { row: 3, col: 6, x: 7.4, y: 3.6, h: 1.5, r: -24, rx: 7.4, ry: 3.6 },
        { row: 3, col: 7, x: 8.5, y: 3.4, r: -12, rx: 8.5, ry: 3.4 },
        { row: 3, col: 8, x: 9.5, y: 3.3 }
      ]
    }
  }
}

const CORNE_KEYMAP_DTS = `
#include <behaviors.dtsi>
#include <dt-bindings/zmk/keys.h>
#include <dt-bindings/zmk/bt.h>
#include <dt-bindings/zmk/outputs.h>
#include <dt-bindings/zmk/pointing.h>

/ {
    behaviors {
        hm: homerow_mods {
            compatible = "zmk,behavior-hold-tap";
            #binding-cells = <2>;
            tapping-term-ms = <200>;
            quick-tap-ms = <125>;
            require-prior-idle-ms = <100>;
            flavor = "balanced";
            bindings = <&kp>, <&kp>;
        };

        greeting: greeting_macro {
            compatible = "zmk,behavior-macro";
            #binding-cells = <0>;
            wait-ms = <20>;
            tap-ms = <20>;
            bindings = <&kp H &kp I>;
        };
    };

    combos {
        compatible = "zmk,combos";

        combo_esc {
            timeout-ms = <50>;
            key-positions = <1 2>;
            bindings = <&kp ESC>;
        };
    };

    conditional_layers {
        compatible = "zmk,conditional-layers";

        tri_layer {
            if-layers = <1 2>;
            then-layer = <3>;
        };
    };

    keymap {
        compatible = "zmk,keymap";

        default_layer {
            display-name = "Base";
            bindings = <
&kp TAB    &kp Q  &kp W  &kp E     &kp R  &kp T      &kp Y    &kp U  &kp I      &kp O    &kp P     &kp BSPC
&kp LCTRL  &kp A  &kp S  &kp D     &kp F  &kp G      &kp H    &kp J  &kp K      &kp L    &kp SEMI  &kp SQT
&kp LSHFT  &kp Z  &kp X  &kp C     &kp V  &kp B      &kp N    &kp M  &kp COMMA  &kp DOT  &kp FSLH  &gresc
                         &kp LGUI  &mo 1  &kp SPACE  &kp RET  &mo 2  &kp RALT
            >;
            sensor-bindings = <&inc_dec_kp C_VOL_UP C_VOL_DN>;
        };

        lower_layer {
            display-name = "Lower";
            bindings = <
&kp TAB     &kp N1        &kp N2        &kp N3        &kp N4        &kp N5        &kp N6    &kp N7    &kp N8    &kp N9     &kp N0   &kp BSPC
&bt BT_CLR  &bt BT_SEL 0  &bt BT_SEL 1  &bt BT_SEL 2  &bt BT_SEL 3  &bt BT_SEL 4  &kp LEFT  &kp DOWN  &kp UP    &kp RIGHT  &trans   &trans
&kp LSHFT   &bt BT_CLR_ALL &out OUT_TOG &trans        &studio_unlock &sys_reset   &trans    &trans    &trans    &trans     &mo 3    &soft_off
                                        &kp LGUI      &trans        &kp SPACE     &kp RET   &trans    &kp RALT
            >;
        };

        raise_layer {
            display-name = "Raise";
            bindings = <
&kp TAB    &kp EXCL  &kp AT  &kp HASH  &kp DLLR  &kp PRCNT  &kp CARET  &kp AMPS   &kp ASTRK  &kp LPAR  &kp RPAR  &kp BSPC
&kp LCTRL  &trans    &trans  &trans    &trans    &trans     &kp MINUS  &kp EQUAL  &kp LBKT   &kp RBKT  &kp BSLH  &kp GRAVE
&kp LSHFT  &trans    &trans  &trans    &trans    &trans     &kp UNDER  &kp PLUS   &kp LBRC   &kp RBRC  &kp PIPE  &kp TILDE
                             &kp LGUI  &mo 3     &kp SPACE  &kp RET    &trans     &kp RALT
            >;
        };

        adjust_layer {
            display-name = "Adjust";
            bindings = <
&sys_reset  &bootloader  &studio_unlock &soft_off &trans &trans  &msc SCRL_UP    &mmv MOVE_UP    &msc SCRL_DOWN  &trans     &trans  &trans
&bt BT_CLR  &bt BT_PRV   &bt BT_NXT     &trans    &trans &trans  &mmv MOVE_LEFT  &mmv MOVE_DOWN  &mmv MOVE_RIGHT &mkp LCLK  &mkp RCLK &trans
&trans      &trans       &trans         &trans    &trans &trans  &trans          &mkp MCLK       &mkp MB4        &mkp MB5   &trans  &trans
                                        &trans    &trans &trans  &trans          &trans          &trans
            >;
        };
    };
};
`

const SPLIT_36_LAYOUT_JSON = {
  id: 'split36',
  name: '36-key Split (3x5+3)',
  layouts: {
    default_layout: {
      layout: [
        { row: 0, col: 0, x: 0, y: 0.2 },
        { row: 0, col: 1, x: 1, y: 0.1 },
        { row: 0, col: 2, x: 2, y: 0 },
        { row: 0, col: 3, x: 3, y: 0.08 },
        { row: 0, col: 4, x: 4, y: 0.18 },
        { row: 0, col: 5, x: 6.5, y: 0.18 },
        { row: 0, col: 6, x: 7.5, y: 0.08 },
        { row: 0, col: 7, x: 8.5, y: 0 },
        { row: 0, col: 8, x: 9.5, y: 0.1 },
        { row: 0, col: 9, x: 10.5, y: 0.2 },

        { row: 1, col: 0, x: 0, y: 1.2 },
        { row: 1, col: 1, x: 1, y: 1.1 },
        { row: 1, col: 2, x: 2, y: 1 },
        { row: 1, col: 3, x: 3, y: 1.08 },
        { row: 1, col: 4, x: 4, y: 1.18 },
        { row: 1, col: 5, x: 6.5, y: 1.18 },
        { row: 1, col: 6, x: 7.5, y: 1.08 },
        { row: 1, col: 7, x: 8.5, y: 1 },
        { row: 1, col: 8, x: 9.5, y: 1.1 },
        { row: 1, col: 9, x: 10.5, y: 1.2 },

        { row: 2, col: 0, x: 0, y: 2.2 },
        { row: 2, col: 1, x: 1, y: 2.1 },
        { row: 2, col: 2, x: 2, y: 2 },
        { row: 2, col: 3, x: 3, y: 2.08 },
        { row: 2, col: 4, x: 4, y: 2.18 },
        { row: 2, col: 5, x: 6.5, y: 2.18 },
        { row: 2, col: 6, x: 7.5, y: 2.08 },
        { row: 2, col: 7, x: 8.5, y: 2 },
        { row: 2, col: 8, x: 9.5, y: 2.1 },
        { row: 2, col: 9, x: 10.5, y: 2.2 },

        { row: 3, col: 2, x: 2.5, y: 3.2 },
        { row: 3, col: 3, x: 3.5, y: 3.3 },
        { row: 3, col: 4, x: 4.5, y: 3.4 },
        { row: 3, col: 5, x: 6.0, y: 3.4 },
        { row: 3, col: 6, x: 7.0, y: 3.3 },
        { row: 3, col: 7, x: 8.0, y: 3.2 }
      ]
    }
  }
}

const SPLIT_36_KEYMAP_DTS = `
#include <behaviors.dtsi>
#include <dt-bindings/zmk/keys.h>
#include <dt-bindings/zmk/bt.h>
#include <dt-bindings/zmk/outputs.h>
#include <dt-bindings/zmk/pointing.h>

/ {
    keymap {
        compatible = "zmk,keymap";

        base_layer {
            display-name = "QWERTY";
            bindings = <
&kp Q       &kp W       &kp E        &kp R        &kp T      &kp Y    &kp U        &kp I        &kp O       &kp P
&mt LGUI A  &mt LALT S  &mt LCTRL D  &mt LSHFT F  &kp G      &kp H    &mt RSHFT J  &mt RCTRL K  &mt RALT L  &mt RGUI SEMI
&kp Z       &kp X       &kp C        &kp V        &kp B      &kp N    &kp M        &kp COMMA    &kp DOT     &kp FSLH
                        &lt 1 ESC    &lt 2 SPACE  &kp TAB    &kp DEL  &lt 3 BSPC   &kp RET
            >;
        };

        nav_layer {
            display-name = "Nav";
            bindings = <
&kp INS   &kp HOME  &kp UP    &kp END    &kp PG_UP    &none   &kp N7  &kp N8  &kp N9  &kp BSPC
&kp CAPS  &kp LEFT  &kp DOWN  &kp RIGHT  &kp PG_DN    &none   &kp N4  &kp N5  &kp N6  &kp SEMI
&kp LC(Z) &kp LC(X) &kp LC(C) &kp LC(V)  &kp LC(Y)    &kp N0  &kp N1  &kp N2  &kp N3  &kp DOT
                    &trans    &trans     &trans       &trans  &trans  &trans
            >;
        };

        sys_layer {
            display-name = "Media & BT";
            bindings = <
&studio_unlock &out OUT_BLE &out OUT_USB &bt BT_CLR   &bt BT_CLR_ALL  &none       &kp C_PREV    &kp C_VOL_DN  &kp C_VOL_UP  &kp C_NEXT
&bt BT_SEL 0   &bt BT_SEL 1 &bt BT_SEL 2 &bt BT_SEL 3 &bt BT_SEL 4    &none       &kp C_MUTE    &kp C_PP      &kp C_STOP    &none
&sys_reset     &bootloader  &soft_off    &none        &none           &none       &none         &none         &none         &none
                            &trans       &trans       &trans          &trans      &trans        &trans
            >;
        };

        mouse_layer {
            display-name = "Mouse";
            bindings = <
&none  &none  &msc SCRL_UP    &none            &none            &none      &none           &mmv MOVE_UP    &none            &none
&none  &none  &msc SCRL_LEFT  &msc SCRL_DOWN   &msc SCRL_RIGHT  &none      &mmv MOVE_LEFT  &mmv MOVE_DOWN  &mmv MOVE_RIGHT  &none
&none  &none  &none           &none            &none            &none      &mkp MB4        &mkp MCLK       &mkp MB5         &none
              &trans          &trans           &trans           &mkp LCLK  &mkp RCLK       &trans
            >;
        };
    };
};
`

export const DEMO_PRESETS = [
  {
    id: 'corne',
    name: 'Corne / crkbd (42-key split)',
    layoutJson: CORNE_LAYOUT_JSON,
    keymapDts: CORNE_KEYMAP_DTS
  },
  {
    id: 'split36',
    name: '36-key Split (3x5+3)',
    layoutJson: SPLIT_36_LAYOUT_JSON,
    keymapDts: SPLIT_36_KEYMAP_DTS
  }
]

export const KEYBOARD_LAYOUT_PRESETS = [
  { id: 'corne', name: 'Corne / crkbd (42 keys)', layout: parseLayoutJson(CORNE_LAYOUT_JSON) },
  { id: 'split36', name: '36-key Split (3x5+3)', layout: parseLayoutJson(SPLIT_36_LAYOUT_JSON) },
  { id: 'totem', name: 'Totem (38 keys)', layout: generateFallbackLayout(38) },
  { id: 'planck', name: 'Planck / 40% Ortho (48 keys)', layout: generateFallbackLayout(48) },
  { id: 'kyria', name: 'Kyria (50 keys)', layout: generateFallbackLayout(50) },
  { id: 'lily58', name: 'Lily58 (58 keys)', layout: generateFallbackLayout(58) },
  { id: 'sofle', name: 'Sofle (60 keys)', layout: generateFallbackLayout(60) },
  { id: 'ansi60', name: '60% ANSI (61 keys)', layout: generateFallbackLayout(61) },
  { id: 'glove80', name: 'Glove80 (80 keys)', layout: generateFallbackLayout(80) }
]

export function loadPreset (presetId) {
  const preset = DEMO_PRESETS.find(p => p.id === presetId) || DEMO_PRESETS[0]
  const layout = parseLayoutJson(preset.layoutJson)
  const { keymap, rawDts } = parseKeymapDts(preset.keymapDts)

  return {
    keyboardName: preset.name,
    fileName: `${preset.id}.keymap`,
    layout,
    keymap,
    rawDts
  }
}
