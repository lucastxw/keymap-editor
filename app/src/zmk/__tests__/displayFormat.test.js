import { describe, expect, it } from 'vitest'
import {
  detectModifierChord,
  formatHydratedNode,
  formatParamValue,
  isHoldTapBehavior,
  shouldShowBehaviorBadge,
  unwrapModifierChain
} from '../displayFormat'
import { generateKeymapDts } from '../generator'

describe('displayFormat & settings', () => {
  it('switches between Visual Symbols and Raw ZMK Codes', () => {
    const source = { code: 'RET', symbol: '⏎' }
    expect(formatParamValue({ value: 'RET', param: 'code', source }, { displayMode: 'symbols' })).toBe('⏎')
    expect(formatParamValue({ value: 'RET', param: 'code', source }, { displayMode: 'raw' })).toBe('RET')
  })

  it('renders platform-specific modifier symbols', () => {
    expect(formatParamValue({ value: 'LGUI', param: 'code' }, { displayMode: 'symbols', platform: 'macos' })).toBe('⌘')
    expect(formatParamValue({ value: 'LGUI', param: 'code' }, { displayMode: 'symbols', platform: 'windows' })).toBe('Win')
    expect(formatParamValue({ value: 'LGUI', param: 'code' }, { displayMode: 'symbols', platform: 'linux' })).toBe('Super')
    expect(formatParamValue({ value: 'LGUI', param: 'code' }, { displayMode: 'raw', platform: 'macos' })).toBe('LGUI')
  })

  it('detects and compacts HYPER and MEH modifier chords when enabled', () => {
    const hyperNode = {
      value: 'LC',
      params: [{
        value: 'LS',
        params: [{
          value: 'LA',
          params: [{
            value: 'LG',
            params: [{ value: 'A', source: { code: 'A', symbol: 'A' }, params: [] }]
          }]
        }]
      }]
    }
    const mehNode = {
      value: 'LC',
      params: [{
        value: 'LS',
        params: [{
          value: 'LA',
          params: [{ value: 'B', source: { code: 'B', symbol: 'B' }, params: [] }]
        }]
      }]
    }

    expect(detectModifierChord(hyperNode).chord).toBe('HYPER')
    expect(detectModifierChord(mehNode).chord).toBe('MEH')
    expect(formatHydratedNode(hyperNode, 'code', { displayMode: 'symbols', compactModChords: true })).toBe('HYPER+A')
    expect(formatHydratedNode(mehNode, 'code', { displayMode: 'symbols', compactModChords: true })).toBe('MEH+B')
  })

  it('unwraps and formats modifier chains cleanly without brackets in visual mode', () => {
    const modNode = {
      value: 'LA',
      params: [{
        value: 'LC',
        params: [{ value: 'TAB', source: { code: 'TAB', symbol: 'TAB' }, params: [] }]
      }]
    }
    const { modNodes, innerNode } = unwrapModifierChain(modNode)
    expect(modNodes.map(m => m.value)).toEqual(['LA', 'LC'])
    expect(innerNode.value).toBe('TAB')

    expect(formatHydratedNode(modNode, 'code', { displayMode: 'symbols', platform: 'linux' })).toBe('Alt+Ctrl+TAB')
    expect(formatHydratedNode(modNode, 'code', { displayMode: 'symbols', platform: 'macos' })).toBe('⌥⌃TAB')
    expect(formatHydratedNode(modNode, 'code', { displayMode: 'raw', platform: 'linux' })).toBe('LA(LC(TAB))')
  })

  it('identifies hold-tap behaviors (built-in and custom) while excluding encoders', () => {
    expect(isHoldTapBehavior('&mt', 2)).toBe(true)
    expect(isHoldTapBehavior('&lt', 2)).toBe(true)
    expect(isHoldTapBehavior('&hml', 2)).toBe(true)
    expect(isHoldTapBehavior('&inc_dec_kp', 2)).toBe(false)
    expect(isHoldTapBehavior('&kp', 1)).toBe(false)
  })

  it('resolves layer names or numeric indices based on resolveLayerNames', () => {
    const source = { code: 1, description: 'Lower' }
    expect(formatParamValue({ value: '1', param: 'layer', source }, { resolveLayerNames: true })).toBe('Lower')
    expect(formatParamValue({ value: '1', param: 'layer', source }, { resolveLayerNames: false })).toBe('1')
  })

  it('controls behavior corner badges via showBehaviorBadges', () => {
    expect(shouldShowBehaviorBadge('&kp', { showBehaviorBadges: 'all' })).toBe(true)
    expect(shouldShowBehaviorBadge('&kp', { showBehaviorBadges: 'non-kp' })).toBe(false)
    expect(shouldShowBehaviorBadge('&mt', { showBehaviorBadges: 'non-kp' })).toBe(true)
    expect(shouldShowBehaviorBadge('&mt', { showBehaviorBadges: 'none' })).toBe(false)
  })

  it('supports preferDisplayName option in generateKeymapDts', () => {
    const layout = [{ row: 0, col: 0, x: 0, y: 0 }]
    const keymap = {
      layer_names: ['Base'],
      layers: [[{ value: '&kp', params: [{ value: 'A', params: [] }] }]]
    }
    expect(generateKeymapDts(layout, keymap, null, { preferDisplayName: true })).toContain('display-name = "Base";')
    expect(generateKeymapDts(layout, keymap, null, { preferDisplayName: false })).toContain('label = "Base";')
  })
})
