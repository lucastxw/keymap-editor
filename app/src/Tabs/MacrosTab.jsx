import cloneDeep from 'lodash/cloneDeep'
import keyBy from 'lodash/keyBy'
import PropTypes from 'prop-types'
import { useContext, useMemo, useState } from 'react'

import Icon from '../Common/Icon'
import Modal from '../Common/Modal'
import KeyBindingModal from '../Keyboard/KeyEditor/KeyBindingModal'
import { stringToKeySequence } from '../Keyboard/KeyEditor/keyboardCapture'
import { DefinitionsContext } from '../providers'
import { buildCustomBehaviorsMap, encodeKeyBinding } from '../zmk/parser'
import styles from './Tabs.module.css'

const MACRO_CONTROL_BEHAVIORS = [
  { code: '&macro_press', name: 'Macro Press', params: [] },
  { code: '&macro_release', name: 'Macro Release', params: [] },
  { code: '&macro_tap', name: 'Macro Tap', params: [] },
  { code: '&macro_pause_for_release', name: 'Pause For Release', params: [] },
  { code: '&macro_param_1to1', name: 'Param 1 → 1', params: [] },
  { code: '&macro_param_1to2', name: 'Param 1 → 2', params: [] },
  { code: '&macro_param_2to1', name: 'Param 2 → 1', params: [] },
  { code: '&macro_param_2to2', name: 'Param 2 → 2', params: [] }
]

const MACRO_CONTROL_SET = new Set(MACRO_CONTROL_BEHAVIORS.map(b => b.code))

const MACRO_COMPATIBLES = [
  { value: 'zmk,behavior-macro', label: 'Standard Macro (0 params)', cells: 0 },
  { value: 'zmk,behavior-macro-one-param', label: 'Parameterized Macro (1 param)', cells: 1 },
  { value: 'zmk,behavior-macro-two-param', label: 'Parameterized Macro (2 params)', cells: 2 }
]

export default function MacrosTab ({ keymap, onUpdate }) {
  const { keycodes, behaviours } = useContext(DefinitionsContext)
  const [editingProps, setEditingProps] = useState(null)
  const [editingStep, setEditingStep] = useState(null) // { macroIdx, stepIdx }
  const [stringSeqModal, setStringSeqModal] = useState(null) // { macroIdx, text }

  const macros = keymap.macros || []
  const layers = keymap.layer_names || []

  const mergedBehaviours = useMemo(() => {
    const custom = Object.values(keymap?.customBehaviors || {})
    if (!custom.length) return behaviours
    const existing = new Set(behaviours.map(b => b.code))
    const merged = [...behaviours, ...custom.filter(b => !existing.has(b.code))]
    merged.indexed = keyBy(merged, 'code')
    return merged
  }, [behaviours, keymap?.customBehaviors])

  const sources = useMemo(() => ({
    kc: keycodes.indexed,
    code: keycodes.indexed,
    mod: keyBy(keycodes.filter(k => k.isModifier), 'code'),
    behaviours: mergedBehaviours.indexed,
    layer: keyBy(layers.map((name, i) => ({ code: i, description: name || `Layer ${i}` })), 'code')
  }), [keycodes, mergedBehaviours, layers])

  const availableLayers = useMemo(
    () => layers.map((name, i) => ({ code: i, description: name || `Layer ${i}` })),
    [layers]
  )

  const saveMacros = nextMacros => {
    onUpdate({
      ...keymap,
      macros: nextMacros,
      customBehaviors: buildCustomBehaviorsMap(keymap.behaviors || [], nextMacros),
      dirtySections: { ...(keymap.dirtySections || {}), macros: true }
    })
  }

  const stringPreviewBindings = useMemo(
    () => (stringSeqModal ? stringToKeySequence(stringSeqModal.text) : []),
    [stringSeqModal]
  )

  return (
    <div className={styles['tab-page']}>
      <div className={styles['tab-header']}>
        <div className={styles['tab-title-wrap']}>
          <h2 className={styles['tab-title']}>Macros</h2>
          <p className={styles['tab-subtitle']}>
            Build reusable sequences of key presses, holds, releases, or typed strings.
          </p>
        </div>

        <div className={styles['tab-actions']}>
          <a
            href="https://zmk.dev/docs/keymaps/behaviors/macros"
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            <Icon name="book" />
            <span>ZMK Docs: Macros</span>
          </a>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditingProps({
              isNew: true,
              data: {
                id: `macro-${Date.now()}`,
                bind: `&macro_${macros.length + 1}`,
                node: `macro_${macros.length + 1}`,
                label: '',
                compatible: 'zmk,behavior-macro',
                bindingCells: 0,
                waitMs: '',
                tapMs: '',
                bindings: [{ value: '&kp', params: [{ value: 'A', params: [] }] }]
              }
            })}
          >
            <Icon name="plus" />
            <span>Add Macro</span>
          </button>
        </div>
      </div>

      {macros.length === 0 ? (
        <div className={styles['empty-state']}>
          No macros defined. Click &ldquo;Add Macro&rdquo; to create one.
        </div>
      ) : (
        <div className={styles['cards-grid']}>
          {macros.map((macro, mIdx) => (
            <div key={macro.id || mIdx} className={styles.card}>
              <div className={styles['card-header']}>
                <h3 className={styles['card-title']}>
                  <code>{macro.bind}</code>
                  {macro.label && <span className={styles.pill}>{macro.label}</span>}
                </h3>
                <div className={styles['card-tools']}>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title={`Configure ${macro.bind}`}
                    aria-label={`Configure ${macro.bind}`}
                    onClick={() => setEditingProps({ isNew: false, index: mIdx, data: cloneDeep(macro) })}
                  >
                    <Icon name="wrench" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title={`Duplicate ${macro.bind}`}
                    aria-label={`Duplicate ${macro.bind}`}
                    onClick={() => {
                      const copyBind = `${macro.bind}_copy`
                      saveMacros([
                        ...macros,
                        { ...cloneDeep(macro), id: `macro-${Date.now()}`, bind: copyBind, node: copyBind.slice(1) }
                      ])
                    }}
                  >
                    <Icon name="copy" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title={`Delete ${macro.bind}`}
                    aria-label={`Delete ${macro.bind}`}
                    onClick={() => {
                      const next = [...macros]
                      next.splice(mIdx, 1)
                      saveMacros(next)
                    }}
                  >
                    <Icon name="trash-alt" />
                  </button>
                </div>
              </div>

              <div className={styles['seq-list']}>
                {(macro.bindings || []).map((step, sIdx) => {
                  const isControl = MACRO_CONTROL_SET.has(step.value)
                  return (
                    <span key={sIdx} className={`${styles['seq-item']} ${isControl ? styles.control : ''}`}>
                      <button
                        type="button"
                        onClick={() => setEditingStep({ macroIdx: mIdx, stepIdx: sIdx })}
                        title="Click to edit step"
                      >
                        {encodeKeyBinding(step)}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove step ${sIdx + 1}`}
                        onClick={() => {
                          const next = [...macros]
                          const nextBindings = [...(next[mIdx].bindings || [])]
                          nextBindings.splice(sIdx, 1)
                          next[mIdx] = { ...next[mIdx], bindings: nextBindings }
                          saveMacros(next)
                        }}
                      >
                        ×
                      </button>
                    </span>
                  )
                })}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.76rem', padding: '4px 9px' }}
                  onClick={() => {
                    const next = [...macros]
                    next[mIdx] = {
                      ...next[mIdx],
                      bindings: [...(next[mIdx].bindings || []), { value: '&macro_press', params: [] }]
                    }
                    saveMacros(next)
                  }}
                >
                  + Control Step
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.76rem', padding: '4px 9px' }}
                  onClick={() => {
                    const next = [...macros]
                    const nextBindings = [...(next[mIdx].bindings || []), { value: '&kp', params: [{ value: 'A', params: [] }] }]
                    next[mIdx] = { ...next[mIdx], bindings: nextBindings }
                    saveMacros(next)
                    setEditingStep({ macroIdx: mIdx, stepIdx: nextBindings.length - 1 })
                  }}
                >
                  + Key Step
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.76rem', padding: '4px 9px' }}
                  onClick={() => setStringSeqModal({ macroIdx: mIdx, text: '' })}
                >
                  + String Sequence
                </button>
              </div>

              <div className={styles['meta-row']}>
                <span>Cells: {macro.bindingCells ?? 0}</span>
                {macro.waitMs !== null && macro.waitMs !== '' && <span>• Wait: {macro.waitMs}ms</span>}
                {macro.tapMs !== null && macro.tapMs !== '' && <span>• Tap: {macro.tapMs}ms</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {editingStep && macros[editingStep.macroIdx] && (
        <KeyBindingModal
          title={`Macro Step #${editingStep.stepIdx + 1} (${macros[editingStep.macroIdx].bind})`}
          binding={macros[editingStep.macroIdx].bindings?.[editingStep.stepIdx] || { value: '&kp', params: [{ value: 'A', params: [] }] }}
          sources={sources}
          behaviours={mergedBehaviours}
          extraBehaviors={MACRO_CONTROL_BEHAVIORS}
          keycodes={keycodes}
          availableLayers={availableLayers}
          onApply={updatedBinding => {
            const next = [...macros]
            const nextBindings = [...(next[editingStep.macroIdx].bindings || [])]
            nextBindings[editingStep.stepIdx] = updatedBinding
            next[editingStep.macroIdx] = { ...next[editingStep.macroIdx], bindings: nextBindings }
            saveMacros(next)
            setEditingStep(null)
          }}
          onClose={() => setEditingStep(null)}
        />
      )}

      {stringSeqModal && (
        <Modal ariaLabelledBy="string-seq-title" onClose={() => setStringSeqModal(null)}>
          <form
            style={{ padding: '18px 22px', width: 'min(92vw, 500px)' }}
            className={styles['form-grid']}
            onSubmit={e => {
              e.preventDefault()
              if (stringPreviewBindings.length > 0) {
                const next = [...macros]
                const mIdx = stringSeqModal.macroIdx
                next[mIdx] = {
                  ...next[mIdx],
                  bindings: [...(next[mIdx].bindings || []), ...stringPreviewBindings]
                }
                saveMacros(next)
              }
              setStringSeqModal(null)
            }}
          >
            <h2 id="string-seq-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              Create Typing Sequence
            </h2>
            <label className={styles['field-label']}>
              Type text to convert into ZMK &amp;kp steps
              <input
                type="text"
                autoFocus
                placeholder="Type something..."
                className={styles['field-input']}
                value={stringSeqModal.text}
                onChange={e => setStringSeqModal(prev => ({ ...prev, text: e.target.value }))}
              />
            </label>
            <div className={styles['seq-list']} style={{ minHeight: '34px', padding: '8px', borderRadius: '6px', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-subtle)' }}>
              {stringPreviewBindings.length === 0 ? (
                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Preview will appear here…</span>
              ) : (
                stringPreviewBindings.map((b, i) => (
                  <span key={i} className={styles['seq-item']}>{encodeKeyBinding(b)}</span>
                ))
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn" onClick={() => setStringSeqModal(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={stringPreviewBindings.length === 0}>
                Add to Macro
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editingProps && (
        <Modal ariaLabelledBy="macro-props-title" onClose={() => setEditingProps(null)}>
          <form
            style={{ padding: '18px 22px', width: 'min(92vw, 480px)' }}
            className={styles['form-grid']}
            onSubmit={e => {
              e.preventDefault()
              const rawBind = editingProps.data.bind.trim()
              const normalizedBind = rawBind.startsWith('&') ? rawBind : `&${rawBind}`
              const payload = {
                ...editingProps.data,
                bind: normalizedBind,
                node: editingProps.data.node.trim() || normalizedBind.slice(1)
              }
              const next = [...macros]
              if (editingProps.isNew) next.push(payload)
              else next[editingProps.index] = payload
              saveMacros(next)
              setEditingProps(null)
            }}
          >
            <h2 id="macro-props-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              {editingProps.isNew ? 'Add New Macro' : `Macro Properties: ${editingProps.data.bind}`}
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label className={styles['field-label']}>
                Bind
                <input
                  type="text"
                  required
                  className={styles['field-input']}
                  value={editingProps.data.bind}
                  onChange={e => setEditingProps(prev => ({
                    ...prev,
                    data: { ...prev.data, bind: e.target.value }
                  }))}
                />
              </label>
              <label className={styles['field-label']}>
                Node Name
                <input
                  type="text"
                  className={styles['field-input']}
                  value={editingProps.data.node}
                  onChange={e => setEditingProps(prev => ({
                    ...prev,
                    data: { ...prev.data, node: e.target.value }
                  }))}
                />
              </label>
            </div>

            <label className={styles['field-label']}>
              Compatible Type
              <select
                className={styles['field-input']}
                value={editingProps.data.compatible}
                onChange={e => {
                  const found = MACRO_COMPATIBLES.find(c => c.value === e.target.value)
                  setEditingProps(prev => ({
                    ...prev,
                    data: {
                      ...prev.data,
                      compatible: e.target.value,
                      bindingCells: found ? found.cells : 0
                    }
                  }))
                }}
              >
                {MACRO_COMPATIBLES.map(c => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </label>

            <label className={styles['field-label']}>
              Label (optional)
              <input
                type="text"
                className={styles['field-input']}
                value={editingProps.data.label || ''}
                onChange={e => setEditingProps(prev => ({
                  ...prev,
                  data: { ...prev.data, label: e.target.value }
                }))}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label className={styles['field-label']}>
                Wait (ms)
                <input
                  type="number"
                  placeholder="Default"
                  className={styles['field-input']}
                  value={editingProps.data.waitMs ?? ''}
                  onChange={e => setEditingProps(prev => ({
                    ...prev,
                    data: { ...prev.data, waitMs: e.target.value === '' ? null : Number(e.target.value) }
                  }))}
                />
              </label>
              <label className={styles['field-label']}>
                Tap (ms)
                <input
                  type="number"
                  placeholder="Default"
                  className={styles['field-input']}
                  value={editingProps.data.tapMs ?? ''}
                  onChange={e => setEditingProps(prev => ({
                    ...prev,
                    data: { ...prev.data, tapMs: e.target.value === '' ? null : Number(e.target.value) }
                  }))}
                />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn" onClick={() => setEditingProps(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

MacrosTab.propTypes = {
  keymap: PropTypes.object.isRequired,
  onUpdate: PropTypes.func.isRequired
}
