import { describe, expect, it } from 'vitest'
import {
  keyboardEventToZmkKeycode,
  queryToExactZmkKeycode,
  stringToKeySequence
} from '../keyboardCapture'

describe('keyboardCapture utilities', () => {
  it('maps single typed characters to exact ZMK keycodes for smart search', () => {
    expect(queryToExactZmkKeycode('e')).toBe('E')
    expect(queryToExactZmkKeycode('E')).toBe('E')
    expect(queryToExactZmkKeycode('5')).toBe('N5')
    expect(queryToExactZmkKeycode(';')).toBe('SEMI')
    expect(queryToExactZmkKeycode('[')).toBe('LBKT')
    expect(queryToExactZmkKeycode(' ')).toBe('SPACE')
    expect(queryToExactZmkKeycode('ab')).toBeNull()
  })

  it('converts KeyboardEvent into ZMK keycode and held modifiers', () => {
    expect(keyboardEventToZmkKeycode({ code: 'KeyE', key: 'e' })).toEqual({
      code: 'E',
      mods: [],
      isModifierOnly: false
    })

    expect(keyboardEventToZmkKeycode({
      code: 'KeyS',
      key: 's',
      ctrlKey: true,
      shiftKey: true
    })).toEqual({
      code: 'S',
      mods: ['LC', 'LS'],
      isModifierOnly: false
    })

    expect(keyboardEventToZmkKeycode({
      code: 'ShiftLeft',
      key: 'Shift',
      shiftKey: true
    })).toEqual({
      code: 'LSHFT',
      mods: [],
      isModifierOnly: true
    })
  })

  it('converts typed strings into macro &kp key sequences', () => {
    expect(stringToKeySequence('Hi!')).toEqual([
      { value: '&kp', params: [{ value: 'LS', params: [{ value: 'H', params: [] }] }] },
      { value: '&kp', params: [{ value: 'I', params: [] }] },
      { value: '&kp', params: [{ value: 'EXCL', params: [] }] }
    ])
  })
})
