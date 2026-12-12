import cloneDeep from 'lodash/cloneDeep'
import PropTypes from 'prop-types'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'

import Icon from '../Common/Icon'
import Modal from '../Common/Modal'
import { SearchContext, SettingsContext } from '../providers'
import { formatBindingDisplay } from '../export/layerRenderer'
import MiniKeyboardMap from './KeyEditor/MiniKeyboardMap'
import { keyboardEventToZmkKeycode } from './KeyEditor/keyboardCapture'
import { wrapWithModifiers } from './KeyEditor/modifierUtils'
import { encodeKeyBinding } from '../zmk/parser'

const PALETTES = {
  qwerty: [
    ['ESC', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8', 'N9', 'N0', 'BSPC'],
    ['TAB', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'BSLH'],
    ['CAPS', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'SEMI', 'SQT'],
    ['LSHFT', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'COMMA', 'DOT', 'FSLH', 'RET'],
    ['LCTRL', 'LGUI', 'LALT', 'SPACE', 'LEFT', 'DOWN', 'UP', 'RIGHT', 'DEL']
  ],
  dvorak: [
    ['ESC', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8', 'N9', 'N0', 'BSPC'],
    ['TAB', 'SQT', 'COMMA', 'DOT', 'P', 'Y', 'F', 'G', 'C', 'R', 'L', 'FSLH'],
    ['CAPS', 'A', 'O', 'E', 'U', 'I', 'D', 'H', 'T', 'N', 'S', 'MINUS'],
    ['LSHFT', 'SEMI', 'Q', 'J', 'K', 'X', 'B', 'M', 'W', 'V', 'Z', 'RET'],
    ['LCTRL', 'LGUI', 'LALT', 'SPACE', 'LEFT', 'DOWN', 'UP', 'RIGHT', 'DEL']
  ],
  colemak: [
    ['ESC', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8', 'N9', 'N0', 'BSPC'],
    ['TAB', 'Q', 'W', 'F', 'P', 'G', 'J', 'L', 'U', 'Y', 'SEMI', 'BSLH'],
    ['BSPC', 'A', 'R', 'S', 'T', 'D', 'H', 'N', 'E', 'I', 'O', 'SQT'],
    ['LSHFT', 'Z', 'X', 'C', 'V', 'B', 'K', 'M', 'COMMA', 'DOT', 'FSLH', 'RET'],
    ['LCTRL', 'LGUI', 'LALT', 'SPACE', 'LEFT', 'DOWN', 'UP', 'RIGHT', 'DEL']
  ],
  'colemak-dh': [
    ['ESC', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8', 'N9', 'N0', 'BSPC'],
    ['TAB', 'Q', 'W', 'F', 'P', 'B', 'J', 'L', 'U', 'Y', 'SEMI', 'BSLH'],
    ['BSPC', 'A', 'R', 'S', 'T', 'G', 'M', 'N', 'E', 'I', 'O', 'SQT'],
    ['LSHFT', 'Z', 'X', 'C', 'D', 'V', 'K', 'H', 'COMMA', 'DOT', 'FSLH', 'RET'],
    ['LCTRL', 'LGUI', 'LALT', 'SPACE', 'LEFT', 'DOWN', 'UP', 'RIGHT', 'DEL']
  ]
}

const BEHAVIORS = ['&kp', '&kt', '&sk']

export default function QuickAssignModal ({ layout, layerName, bindings, onApply, onClose }) {
  const { sources } = useContext(SearchContext) || {}
  const settings = useContext(SettingsContext)
  const [draftLayer, setDraftLayer] = useState(() =>
    layout.map((_, idx) => cloneDeep(bindings?.[idx] || { value: '&none', params: [] }))
  )
  const [cursor, setCursor] = useState(0)
  const [behavior, setBehavior] = useState('&kp')
  const [palette, setPalette] = useState('qwerty')
  const [captureEnabled, setCaptureEnabled] = useState(true)

  const keyLabels = useMemo(() => {
    return draftLayer.map(binding => {
      if (sources) {
        const display = formatBindingDisplay(binding, sources, settings)
        return display.primaryLines.join(' ')
      }
      if (binding?.value === '&trans') return '▽'
      if (binding?.value === '&none') return '—'
      return binding?.params?.[0]?.value || binding?.value?.replace(/^&/, '') || ''
    })
  }, [draftLayer, sources, settings])

  const modifiedIndices = useMemo(() => {
    const changed = []
    for (let i = 0; i < draftLayer.length; i++) {
      const orig = bindings?.[i] || { value: '&none', params: [] }
      if (encodeKeyBinding(draftLayer[i]) !== encodeKeyBinding(orig)) {
        changed.push(i)
      }
    }
    return changed
  }, [draftLayer, bindings])

  const assignCodeAtCursor = useCallback((zmkCode, mods = []) => {
    setDraftLayer(prev => {
      const next = [...prev]
      const paramNode = mods.length > 0
        ? wrapWithModifiers({ value: zmkCode, params: [] }, mods)
        : { value: zmkCode, params: [] }
      next[cursor] = { value: behavior, params: [paramNode] }
      return next
    })
    setCursor(c => Math.min(layout.length - 1, c + 1))
  }, [cursor, behavior, layout.length])

  useEffect(() => {
    if (!captureEnabled) return undefined
    const onKeyDown = e => {
      const tag = e.target?.tagName
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'Escape') return
      const mapped = keyboardEventToZmkKeycode(e)
      if (!mapped) return
      e.preventDefault()
      assignCodeAtCursor(mapped.code, mapped.mods)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [captureEnabled, assignCodeAtCursor])

  const currentBinding = draftLayer[cursor] || { value: '&none', params: [] }

  return (
    <Modal ariaLabelledBy="quick-assign-title" onClose={onClose}>
      <div style={{ padding: '18px 22px', width: 'min(92vw, 760px)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <h2 id="quick-assign-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              Quick Assign — {layerName}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Type on your physical keyboard or click the palette below. Click any key on the map to jump.
            </p>
          </div>
          <button type="button" className="btn" onClick={onClose}>Close</button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-subtle)' }}>
          <MiniKeyboardMap
            layout={layout}
            activeKeyIndex={cursor}
            modifiedIndices={modifiedIndices}
            keyLabels={keyLabels}
            interactive
            onToggleKey={idx => setCursor(idx)}
            height={150}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-icon"
              disabled={cursor === 0}
              onClick={() => setCursor(c => Math.max(0, c - 1))}
              aria-label="Previous key"
            >
              <Icon name="chevron-left" />
            </button>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              Key #{cursor + 1} / {layout.length}: <code>{encodeKeyBinding(currentBinding)}</code>
            </span>
            <button
              type="button"
              className="btn btn-icon"
              disabled={cursor >= layout.length - 1}
              onClick={() => setCursor(c => Math.min(layout.length - 1, c + 1))}
              aria-label="Next key"
            >
              <Icon name="chevron-right" />
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              Behavior
              <select
                value={behavior}
                onChange={e => setBehavior(e.target.value)}
                style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border-subtle)', background: 'var(--bg-page)', color: 'var(--text-primary)' }}
              >
                {BEHAVIORS.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>

            <label style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              Palette
              <select
                value={palette}
                onChange={e => setPalette(e.target.value)}
                style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border-subtle)', background: 'var(--bg-page)', color: 'var(--text-primary)' }}
              >
                <option value="qwerty">QWERTY</option>
                <option value="dvorak">Dvorak</option>
                <option value="colemak">Colemak</option>
                <option value="colemak-dh">Colemak Mod-DH</option>
              </select>
            </label>

            <button
              type="button"
              className={`btn ${captureEnabled ? 'btn-primary' : ''}`}
              onClick={() => setCaptureEnabled(v => !v)}
            >
              <Icon name="keyboard" />
              <span>{captureEnabled ? 'Typing: ON' : 'Typing: OFF'}</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-subtle)' }}>
          {PALETTES[palette].map((row, rIdx) => (
            <div key={rIdx} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px' }}>
              {row.map(code => (
                <button
                  key={code}
                  type="button"
                  className="btn"
                  style={{ padding: '4px 8px', fontSize: '0.75rem', minWidth: '40px' }}
                  onClick={() => assignCodeAtCursor(code)}
                >
                  {code}
                </button>
              ))}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={() => onApply(draftLayer)}>
            Apply Layer
          </button>
        </div>
      </div>
    </Modal>
  )
}

QuickAssignModal.propTypes = {
  layout: PropTypes.array.isRequired,
  layerName: PropTypes.string.isRequired,
  bindings: PropTypes.array.isRequired,
  onApply: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
}
