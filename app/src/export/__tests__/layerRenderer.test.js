import { describe, expect, it } from 'vitest'
import { computeLayoutBounds, formatBindingDisplay } from '../layerRenderer'
import zmkBehaviors from '../../zmk/data/zmk-behaviors.json'
import zmkKeycodes from '../../zmk/data/zmk-keycodes.json'
import keyBy from 'lodash/keyBy'

const sources = {
  kc: keyBy(zmkKeycodes.map(k => ({ ...k, code: k.names[0], symbol: k.symbol || k.names[0], params: [] })), 'code'),
  code: keyBy(zmkKeycodes.map(k => ({ ...k, code: k.names[0], symbol: k.symbol || k.names[0], params: [] })), 'code'),
  mod: {},
  behaviours: keyBy(zmkBehaviors, 'code'),
  layer: { 0: { code: 0, description: 'BASE' }, 1: { code: 1, description: 'NAVI' } }
}

describe('formatBindingDisplay', () => {
  it('formats &trans, &none, &kp, and &mmv bindings cleanly', () => {
    expect(formatBindingDisplay({ value: '&trans', params: [] }, sources)).toEqual({
      behaviorCode: '&trans',
      primaryLines: ['▽'],
      isTransparent: true,
      isNone: false
    })

    expect(formatBindingDisplay({ value: '&none', params: [] }, sources)).toEqual({
      behaviorCode: '&none',
      primaryLines: ['—'],
      isTransparent: false,
      isNone: true
    })

    expect(formatBindingDisplay({ value: '&kp', params: [{ value: 'A', params: [] }] }, sources).primaryLines)
      .toEqual(['A'])

    expect(formatBindingDisplay({ value: '&mmv', params: [{ value: 'MOVE_UP', params: [] }] }, sources))
      .toMatchObject({ behaviorCode: '&mmv', primaryLines: ['MOVE_UP'] })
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
