import { describe, expect, it } from 'vitest'
import {
  computeLayoutBounds,
  formatBindingDisplay,
  renderCombinedLayersToSvg,
  renderLayerToSvg
} from '../layerRenderer'
import zmkBehaviors from '../../zmk/data/zmk-behaviors.json'
import zmkKeycodes from '../../zmk/data/zmk-keycodes.json'
import keyBy from 'lodash/keyBy'

const baseKeycodes = zmkKeycodes.map(k => ({
  ...k,
  code: k.names[0],
  symbol: k.symbol || k.names[0],
  params: []
}))
const modFnCodes = [
  { code: 'LA', symbol: 'Alt', params: ['code'] },
  { code: 'LC', symbol: 'Ctrl', params: ['code'] }
]
const indexedKeycodes = keyBy([...baseKeycodes, ...modFnCodes], 'code')

const sources = {
  kc: indexedKeycodes,
  code: indexedKeycodes,
  mod: keyBy(zmkKeycodes.filter(k => k.isModifier).map(k => ({ ...k, code: k.names[0], symbol: k.symbol || k.names[0], params: [] })), 'code'),
  behaviours: keyBy(zmkBehaviors, 'code'),
  layer: { 0: { code: 0, description: 'BASE' }, 1: { code: 1, description: 'NAVI' } }
}

describe('formatBindingDisplay', () => {
  it('formats &trans, &none, &kp, and &mmv bindings cleanly', () => {
    expect(formatBindingDisplay({ value: '&trans', params: [] }, sources)).toEqual({
      behaviorCode: '&trans',
      showBehaviorBadge: true,
      primaryLines: ['▽'],
      isTransparent: true,
      isNone: false
    })

    expect(formatBindingDisplay({ value: '&none', params: [] }, sources)).toEqual({
      behaviorCode: '&none',
      showBehaviorBadge: true,
      primaryLines: ['—'],
      isTransparent: false,
      isNone: true
    })

    expect(formatBindingDisplay({ value: '&kp', params: [{ value: 'A', params: [] }] }, sources).primaryLines)
      .toEqual(['A'])

    expect(formatBindingDisplay({ value: '&mmv', params: [{ value: 'MOVE_UP', params: [] }] }, sources))
      .toMatchObject({ behaviorCode: '&mmv', primaryLines: ['MOVE_UP'] })

    const modBinding = {
      value: '&kp',
      params: [{
        value: 'LA',
        params: [{ value: 'LC', params: [{ value: 'TAB', params: [] }] }]
      }]
    }
    expect(formatBindingDisplay(modBinding, sources, { displayMode: 'symbols', platform: 'linux' }))
      .toMatchObject({ primaryLines: ['Alt+Ctrl', 'TAB'], hasSecondaryTop: true })

    const ltBinding = {
      value: '&lt',
      params: [{ value: '1', params: [] }, { value: 'A', params: [] }]
    }
    expect(formatBindingDisplay(ltBinding, sources, { displayMode: 'symbols', resolveLayerNames: true }))
      .toMatchObject({ primaryLines: ['NAVI', 'A'], hasSecondaryTop: true })
  })
})

describe('computeLayoutBounds', () => {
  it('computes non-zero bounds including rotated keys', () => {
    const bounds = computeLayoutBounds([
      { x: 0, y: 0, u: 1, h: 1 },
      { x: 5, y: 3, u: 1, h: 1.5, r: 24, rx: 5, ry: 3 }
    ])
    expect(bounds.width).toBeGreaterThan(350)
    expect(bounds.height).toBeGreaterThan(250)
  })
})

describe('SVG rendering', () => {
  const layout = [
    { x: 0, y: 0, u: 1, h: 1 },
    { x: 1, y: 0, u: 1, h: 1, r: 15, rx: 1, ry: 0 }
  ]
  const bindings = [
    { value: '&studio_unlock', params: [] },
    { value: '&kp', params: [{ value: 'A', params: [] }] }
  ]

  it('renders opaque and transparent SVGs with escaped XML and shrunk long behavior labels', () => {
    const opaqueSvg = renderLayerToSvg({
      layout,
      bindings,
      layerIndex: 0,
      layerName: 'Base',
      sources,
      keyboardName: 'Corne',
      theme: 'dark',
      transparent: false
    })
    expect(opaqueSvg).toContain('<rect x="0" y="0"')
    expect(opaqueSvg).toContain('fill="#181c23"')
    expect(opaqueSvg).toContain('&amp;studio_unlock')
    expect(opaqueSvg).toContain('font-size="6.5"')
    expect(opaqueSvg).toContain('rotate(15')

    const transparentSvg = renderLayerToSvg({
      layout,
      bindings,
      layerIndex: 0,
      layerName: 'Base',
      sources,
      keyboardName: 'Corne',
      theme: 'dark',
      transparent: true
    })
    expect(transparentSvg).not.toContain('fill="#181c23"')
    expect(transparentSvg).toContain('Base')
  })

  it('renders combined multi-layer SVG', () => {
    const combined = renderCombinedLayersToSvg({
      layout,
      keymap: {
        layer_names: ['Base', 'Lower'],
        layers: [bindings, bindings]
      },
      selectedLayerIndices: [0, 1],
      sources,
      keyboardName: 'Corne',
      theme: 'light',
      transparent: false
    })
    expect(combined).toContain('Base')
    expect(combined).toContain('Lower')
  })
})
