import { describe, expect, it } from 'vitest'
import {
  HYPER_MODS,
  MEH_MODS,
  buildDefaultBindingForBehavior,
  getParameterMeta,
  unwrapModifiers,
  wrapWithModifiers
} from '../modifierUtils'

describe('modifierUtils', () => {
  it('unwraps and wraps single, nested, HYPER, and MEH modifiers cleanly', () => {
    const wrapped = wrapWithModifiers({ value: 'TAB', params: [] }, ['LA', 'LC'])
    expect(wrapped).toEqual({
      value: 'LC',
      params: [{ value: 'LA', params: [{ value: 'TAB', params: [] }] }]
    })

    const unwrapped = unwrapModifiers(wrapped)
    expect(unwrapped.mods).toEqual(['LC', 'LA'])
    expect(unwrapped.baseNode).toEqual({ value: 'TAB', params: [] })

    const hyper = wrapWithModifiers({ value: 'A', params: [] }, HYPER_MODS)
    expect(unwrapModifiers(hyper).mods).toEqual(['LC', 'LS', 'LA', 'LG'])

    const meh = wrapWithModifiers({ value: 'B', params: [] }, MEH_MODS)
    expect(unwrapModifiers(meh).mods).toEqual(['LC', 'LS', 'LA'])

    expect(wrapWithModifiers({ value: 'Q', params: [] }, [])).toEqual({ value: 'Q', params: [] })
  })

  it('returns Hold/Tap metadata for &lt and &mt', () => {
    expect(getParameterMeta('&lt', 'layer', 0)).toEqual({ role: 'HOLD', title: 'Layer' })
    expect(getParameterMeta('&lt', 'code', 1)).toEqual({ role: 'TAP', title: 'Key Code' })
    expect(getParameterMeta('&mt', 'mod', 0)).toEqual({ role: 'HOLD', title: 'Modifier' })
    expect(getParameterMeta('&mt', 'code', 1)).toEqual({ role: 'TAP', title: 'Key Code' })
    expect(getParameterMeta('&kp', 'code', 0)).toEqual({ role: null, title: 'Key Code' })
  })

  it('builds sensible default bindings when switching behaviors', () => {
    const behaviours = {
      '&kp': { code: '&kp', params: ['code'] },
      '&lt': { code: '&lt', params: ['layer', 'code'] },
      '&trans': { code: '&trans', params: [] }
    }

    const fromKp = { value: '&kp', params: [{ value: 'SPACE', params: [] }] }
    expect(buildDefaultBindingForBehavior('&lt', fromKp, behaviours)).toEqual({
      value: '&lt',
      params: [{ value: '0', params: [] }, { value: 'SPACE', params: [] }]
    })

    expect(buildDefaultBindingForBehavior('&trans', fromKp, behaviours)).toEqual({
      value: '&trans',
      params: []
    })
  })
})
