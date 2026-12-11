import { parseKeymapDts, parseLayoutJson } from './parser'

const TOTEM_LAYOUT_JSON = {
  id: 'totem',
  name: 'TOTEM (38-key)',
  layouts: {
    default_layout: {
      layout: [
        { row: 0, col: 1, x: 1, y: 0 },
        { row: 0, col: 2, x: 2, y: 0 },
        { row: 0, col: 3, x: 3, y: 0 },
        { row: 0, col: 4, x: 4, y: 0 },
        { row: 0, col: 5, x: 5, y: 0 },
        { row: 0, col: 6, x: 6.5, y: 0 },
        { row: 0, col: 7, x: 7.5, y: 0 },
        { row: 0, col: 8, x: 8.5, y: 0 },
        { row: 0, col: 9, x: 9.5, y: 0 },
        { row: 0, col: 10, x: 10.5, y: 0 },

        { row: 1, col: 1, x: 1, y: 1 },
        { row: 1, col: 2, x: 2, y: 1 },
        { row: 1, col: 3, x: 3, y: 1 },
        { row: 1, col: 4, x: 4, y: 1 },
        { row: 1, col: 5, x: 5, y: 1 },
        { row: 1, col: 6, x: 6.5, y: 1 },
        { row: 1, col: 7, x: 7.5, y: 1 },
        { row: 1, col: 8, x: 8.5, y: 1 },
        { row: 1, col: 9, x: 9.5, y: 1 },
        { row: 1, col: 10, x: 10.5, y: 1 },

        { row: 2, col: 0, x: 0, y: 2 },
        { row: 2, col: 1, x: 1, y: 2 },
        { row: 2, col: 2, x: 2, y: 2 },
        { row: 2, col: 3, x: 3, y: 2 },
        { row: 2, col: 4, x: 4, y: 2 },
        { row: 2, col: 5, x: 5, y: 2 },
        { row: 2, col: 6, x: 6.5, y: 2 },
        { row: 2, col: 7, x: 7.5, y: 2 },
        { row: 2, col: 8, x: 8.5, y: 2 },
        { row: 2, col: 9, x: 9.5, y: 2 },
        { row: 2, col: 10, x: 10.5, y: 2 },
        { row: 2, col: 11, x: 11.5, y: 2 },

        { row: 3, col: 3, x: 3, y: 3.15 },
        { row: 3, col: 4, x: 4, y: 3.15 },
        { row: 3, col: 5, x: 5, y: 3.15 },
        { row: 3, col: 6, x: 6.5, y: 3.15 },
        { row: 3, col: 7, x: 7.5, y: 3.15 },
        { row: 3, col: 8, x: 8.5, y: 3.15 }
      ]
    }
  }
}

const TOTEM_KEYMAP_DTS = `
#include <behaviors.dtsi>
#include <dt-bindings/zmk/bt.h>
#include <dt-bindings/zmk/ext_power.h>
#include <dt-bindings/zmk/keys.h>
#include <dt-bindings/zmk/outputs.h>
#include <dt-bindings/zmk/pointing.h>

/ {
    keymap {
        compatible = "zmk,keymap";

        base_layer {
            display-name = "BASE";
            bindings = <
                 &kp Q  &kp W           &kp F        &kp P             &kp B      &kp J      &kp L              &kp U                &kp Y            &kp SQT
                 &kp A  &mt LEFT_ALT R  &mt LCTRL S  &mt LEFT_SHIFT T  &kp G      &kp M      &mt RIGHT_SHIFT N  &mt RIGHT_CONTROL E  &mt RIGHT_ALT I  &kp O
&kp LA(LC(TAB))  &kp Z  &kp X           &kp C        &kp D             &kp V      &kp K      &kp H              &kp COMMA            &kp DOT          &kp FSLH  &kp RIGHT_GUI
                                        &mo 1        &lt 2 SPACE       &kp TAB    &kp DEL    &lt 3 BACKSPACE    &kp ENTER
            >;
        };

        nav_layer {
            display-name = "NAVI";
            bindings = <
       &kp INS    &kp HOME   &kp UP     &kp END    &kp PG_UP      &none  &to 0            &tog 1     &sys_reset  &soft_off
       &kp CAPS   &kp LEFT   &kp DOWN   &kp RIGHT  &kp PAGE_DOWN  &none  &kp RIGHT_SHIFT  &kp RCTRL  &kp RALT    &none
&none  &kp LC(Z)  &kp LC(X)  &kp LC(C)  &kp LC(V)  &kp LC(Y)      &none  &mo 4            &none      &none       &none      &bootloader
                             &kp ESC    &kp SPACE  &kp TAB        &none  &none            &none
            >;
        };

        media_layer {
            display-name = "MEDIA";
            bindings = <
              &studio_unlock &ext_power EP_OFF &ext_power EP_ON &out OUT_BLE     &out OUT_USB   &none  &to 0            &tog 1     &sys_reset  &soft_off
              &kp C_PREV     &kp C_VOL_DN      &kp C_VOLUME_UP  &kp C_NEXT       &bt BT_CLR     &none  &kp RIGHT_SHIFT  &kp RCTRL  &kp RALT    &none
&bt BT_SEL 4  &bt BT_SEL 3   &bt BT_SEL 2      &bt BT_SEL 1     &bt BT_SEL 0     &bt BT_CLR_ALL &none  &none            &none      &none       &none      &bootloader
                                               &kp C_STOP       &kp C_PLAY_PAUSE &kp C_MUTE     &none  &none            &none
            >;
        };

        num_layer {
            display-name = "NUM";
            bindings = <
             &soft_off  &sys_reset &tog 1    &to 0      &none  &kp LBKT   &kp N7  &kp N8   &kp N9  &kp RBKT
             &none      &kp LALT   &kp LCTRL &kp LSHFT  &none  &kp EQUAL  &kp N4  &kp N5   &kp N6  &kp SEMI
&bootloader  &none      &none      &kp TAB   &none      &none  &kp BSLH   &kp N1  &kp N2   &kp N3  &kp GRAVE  &none
                                   &none     &none      &none  &kp MINUS  &kp N0  &kp DOT
            >;
        };

        mouse_layer {
            display-name = "MOUSE";
            bindings = <
       &none           &none           &mmv MOVE_UP    &msc SCRL_UP     &none            &none           &none            &msc SCRL_UP    &none     &none
       &msc SCRL_LEFT  &mmv MOVE_LEFT  &mmv MOVE_DOWN  &mmv MOVE_RIGHT  &msc SCRL_RIGHT  &msc SCRL_LEFT  &kp RIGHT_SHIFT  &kp RCTRL       &kp RALT  &msc SCRL_RIGHT
&none  &none           &mkp MB4        &mkp MB5        &msc SCRL_DOWN   &none            &none           &none            &msc SCRL_DOWN  &kp LGUI  &none            &to 0
                                       &mkp MCLK       &mkp LCLK        &mkp RCLK        &none           &mkp MB5         &mkp MB4
            >;
        };
    };
};
`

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

/ {
    keymap {
        compatible = "zmk,keymap";

        default_layer {
            display-name = "Base";
            bindings = <
&kp TAB    &kp Q  &kp W  &kp E     &kp R  &kp T      &kp Y    &kp U  &kp I      &kp O    &kp P     &kp BSPC
&kp LCTRL  &kp A  &kp S  &kp D     &kp F  &kp G      &kp H    &kp J  &kp K      &kp L    &kp SEMI  &kp SQT
&kp LSHFT  &kp Z  &kp X  &kp C     &kp V  &kp B      &kp N    &kp M  &kp COMMA  &kp DOT  &kp FSLH  &kp ESC
                         &kp LGUI  &mo 1  &kp SPACE  &kp RET  &mo 2  &kp RALT
            >;
        };

        lower_layer {
            display-name = "Lower";
            bindings = <
&kp TAB     &kp N1        &kp N2        &kp N3        &kp N4        &kp N5        &kp N6    &kp N7    &kp N8    &kp N9     &kp N0  &kp BSPC
&bt BT_CLR  &bt BT_SEL 0  &bt BT_SEL 1  &bt BT_SEL 2  &bt BT_SEL 3  &bt BT_SEL 4  &kp LEFT  &kp DOWN  &kp UP    &kp RIGHT  &trans  &trans
&kp LSHFT   &bt BT_CLR_ALL &trans       &trans        &studio_unlock &sys_reset   &trans    &trans    &trans    &trans     &trans  &trans
                                        &kp LGUI      &trans        &kp SPACE     &kp RET   &trans    &kp RALT
            >;
        };

        raise_layer {
            display-name = "Raise";
            bindings = <
&kp TAB    &kp EXCL  &kp AT  &kp HASH  &kp DLLR  &kp PRCNT  &kp CARET  &kp AMPS   &kp ASTRK  &kp LPAR  &kp RPAR  &kp BSPC
&kp LCTRL  &trans    &trans  &trans    &trans    &trans     &kp MINUS  &kp EQUAL  &kp LBKT   &kp RBKT  &kp BSLH  &kp GRAVE
&kp LSHFT  &trans    &trans  &trans    &trans    &trans     &kp UNDER  &kp PLUS   &kp LBRC   &kp RBRC  &kp PIPE  &kp TILDE
                             &kp LGUI  &trans    &kp SPACE  &kp RET    &trans     &kp RALT
            >;
        };
    };
};
`

export const DEMO_PRESETS = [
  {
    id: 'totem',
    name: 'TOTEM (38-key split)',
    layoutJson: TOTEM_LAYOUT_JSON,
    keymapDts: TOTEM_KEYMAP_DTS
  },
  {
    id: 'corne',
    name: 'Corne / crkbd (42-key split)',
    layoutJson: CORNE_LAYOUT_JSON,
    keymapDts: CORNE_KEYMAP_DTS
  }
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
