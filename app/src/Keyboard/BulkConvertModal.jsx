import PropTypes from 'prop-types'
import { useMemo, useState } from 'react'

import Icon from '../Common/Icon'
import Modal from '../Common/Modal'
import { encodeKeyBinding } from '../zmk/parser'

const PRESETS = [
  { label: '&trans → &none', fromBeh: '&trans', fromP1: '', fromP2: '', toBeh: '&none', toP1: '', toP2: '' },
  { label: '&none → &trans', fromBeh: '&none', fromP1: '', fromP2: '', toBeh: '&trans', toP1: '', toP2: '' },
  { label: '&trans → &kp NONE', fromBeh: '&trans', fromP1: '', fromP2: '', toBeh: '&kp', toP1: 'NONE', toP2: '' },
  { label: '&kp NONE → &trans', fromBeh: '&kp', fromP1: 'NONE', fromP2: '', toBeh: '&trans', toP1: '', toP2: '' }
]

const inputStyle = {
  padding: '6px 9px',
  borderRadius: '6px',
  border: '1px solid var(--border-subtle)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-primary)',
  fontFamily: 'inherit',
  fontSize: '0.86rem'
}

export default function BulkConvertModal ({
  keymap,
  activeLayer,
  behaviours,
  onApply,
  onClose
}) {
  const [fromBeh, setFromBeh] = useState('&trans')
  const [fromP1, setFromP1] = useState('')
  const [fromP2, setFromP2] = useState('')

  const [toBeh, setToBeh] = useState('&none')
  const [toP1, setToP1] = useState('')
  const [toP2, setToP2] = useState('')

  const [scope, setScope] = useState('current') // 'current' | 'all'

  const behaviourList = useMemo(() => {
    const map = new Map()
    for (const b of behaviours || []) map.set(b.code, b)
    for (const layer of keymap.layers || []) {
      for (const b of layer) {
        if (b?.value && !map.has(b.value)) {
          map.set(b.value, { code: b.value, name: b.value, params: (b.params || []).map(() => 'raw') })
        }
      }
    }
    return [...map.values()]
  }, [behaviours, keymap.layers])

  const fromMeta = behaviourList.find(b => b.code === fromBeh) || { params: [] }
  const toMeta = behaviourList.find(b => b.code === toBeh) || { params: [] }

  const matchesBinding = b => {
    if (!b || b.value !== fromBeh) return false
    const p1Target = fromP1.trim()
    const p2Target = fromP2.trim()
    if (p1Target && String(b.params?.[0]?.value ?? '') !== p1Target) return false
    if (p2Target && String(b.params?.[1]?.value ?? '') !== p2Target) return false
    return true
  }

  const buildReplacement = () => {
    const paramCount = toMeta.params?.length || 0
    const params = []
    if (paramCount >= 1) {
      params.push({ value: toP1.trim() || (toBeh === '&kp' ? 'NONE' : '0'), params: [] })
    }
    if (paramCount >= 2) {
      params.push({ value: toP2.trim() || 'A', params: [] })
    }
    return { value: toBeh, params }
  }

  const matchCount = useMemo(() => {
    const targetLayers = scope === 'all'
      ? (keymap.layers || [])
      : [keymap.layers?.[activeLayer] || []]
    let count = 0
    for (const layer of targetLayers) {
      for (const b of layer) {
        if (matchesBinding(b)) count++
      }
    }
    return count
  })

  const activeLayerName = keymap.layer_names?.[activeLayer] || `Layer ${activeLayer}`

  const handleSubmit = e => {
    e.preventDefault()
    if (matchCount === 0) return
    const nextLayers = (keymap.layers || []).map((layer, idx) => {
      if (scope === 'current' && idx !== activeLayer) return layer
      return layer.map(b => (matchesBinding(b) ? buildReplacement() : b))
    })
    onApply(nextLayers)
  }

  return (
    <Modal ariaLabelledBy="bulk-convert-title" onClose={onClose}>
      <form
        onSubmit={handleSubmit}
        style={{ padding: '18px 22px', width: 'min(92vw, 560px)', display: 'flex', flexDirection: 'column', gap: '14px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 id="bulk-convert-title" style={{ margin: 0, fontSize: '1.1rem' }}>
            Bulk Convert Key Bindings
          </h2>
          <button type="button" className="btn" onClick={onClose}>Close</button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Presets:</span>
          {PRESETS.map(p => (
            <button
              key={p.label}
              type="button"
              className="btn"
              style={{ fontSize: '0.75rem', padding: '3px 9px' }}
              onClick={() => {
                setFromBeh(p.fromBeh)
                setFromP1(p.fromP1)
                setFromP2(p.fromP2)
                setToBeh(p.toBeh)
                setToP1(p.toP1)
                setToP2(p.toP2)
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Convert FROM */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-subtle)' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            Convert From
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <select
              aria-label="Convert from behavior"
              style={{ ...inputStyle, flex: '1 1 160px' }}
              value={fromBeh}
              onChange={e => {
                setFromBeh(e.target.value)
                setFromP1('')
                setFromP2('')
              }}
            >
              {behaviourList.map(b => (
                <option key={b.code} value={b.code}>
                  {b.code} {b.name ? `(${b.name})` : ''}
                </option>
              ))}
            </select>

            {(fromMeta.params?.length || 0) >= 1 && (
              <input
                type="text"
                aria-label="Convert from parameter 1"
                placeholder="Param 1 (blank = any)"
                style={{ ...inputStyle, width: '140px' }}
                value={fromP1}
                onChange={e => setFromP1(e.target.value)}
              />
            )}

            {(fromMeta.params?.length || 0) >= 2 && (
              <input
                type="text"
                aria-label="Convert from parameter 2"
                placeholder="Param 2 (blank = any)"
                style={{ ...inputStyle, width: '140px' }}
                value={fromP2}
                onChange={e => setFromP2(e.target.value)}
              />
            )}
          </div>
        </div>

        {/* Convert TO */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-subtle)' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            Convert To
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <select
              aria-label="Convert to behavior"
              style={{ ...inputStyle, flex: '1 1 160px' }}
              value={toBeh}
              onChange={e => {
                setToBeh(e.target.value)
                setToP1('')
                setToP2('')
              }}
            >
              {behaviourList.map(b => (
                <option key={b.code} value={b.code}>
                  {b.code} {b.name ? `(${b.name})` : ''}
                </option>
              ))}
            </select>

            {(toMeta.params?.length || 0) >= 1 && (
              <input
                type="text"
                aria-label="Convert to parameter 1"
                placeholder={toBeh === '&kp' ? 'e.g. NONE, SPACE' : 'Param 1'}
                style={{ ...inputStyle, width: '140px' }}
                value={toP1}
                onChange={e => setToP1(e.target.value)}
              />
            )}

            {(toMeta.params?.length || 0) >= 2 && (
              <input
                type="text"
                aria-label="Convert to parameter 2"
                placeholder="Param 2 (e.g. A)"
                style={{ ...inputStyle, width: '140px' }}
                value={toP2}
                onChange={e => setToP2(e.target.value)}
              />
            )}
          </div>
        </div>

        {/* Scope & Live Preview */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '12px', fontSize: '0.84rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="bulk-scope"
                checked={scope === 'current'}
                onChange={() => setScope('current')}
              />
              <span>Current layer ({activeLayerName})</span>
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="bulk-scope"
                checked={scope === 'all'}
                onChange={() => setScope('all')}
              />
              <span>All layers ({keymap.layers?.length || 0})</span>
            </label>
          </div>

          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: matchCount > 0 ? 'var(--selection)' : 'var(--text-muted)' }}>
            Will update {matchCount} key{matchCount === 1 ? '' : 's'} → <code>{encodeKeyBinding(buildReplacement())}</code>
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={matchCount === 0}>
            <Icon name="exchange-alt" />
            <span>Convert {matchCount} Key{matchCount === 1 ? '' : 's'}</span>
          </button>
        </div>
      </form>
    </Modal>
  )
}

BulkConvertModal.propTypes = {
  keymap: PropTypes.object.isRequired,
  activeLayer: PropTypes.number.isRequired,
  behaviours: PropTypes.array.isRequired,
  onApply: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
}
