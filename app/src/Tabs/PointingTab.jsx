import cloneDeep from 'lodash/cloneDeep'
import PropTypes from 'prop-types'
import { useState } from 'react'

import Icon from '../Common/Icon'
import Modal from '../Common/Modal'
import { encodeKeyBinding } from '../zmk/parser'
import styles from './Tabs.module.css'

const COMMON_LISTENERS = [
  '&mmv_input_listener',
  '&msc_input_listener',
  '&trackball_listener',
  '&touchpad_listener'
]

const PROCESSOR_TEMPLATES = [
  { code: '&zip_temp_layer', label: 'Auto-Mouse Temp Layer (&zip_temp_layer <layer> <ms>)', params: ['3', '2000'] },
  { code: '&zip_xy_scaler', label: 'XY Speed Scaler (&zip_xy_scaler <mul> <div>)', params: ['3', '2'] },
  { code: '&zip_scroll_scaler', label: 'Scroll Scaler (&zip_scroll_scaler <mul> <div>)', params: ['1', '4'] },
  { code: '&zip_xy_transform', label: 'Axis Transform (&zip_xy_transform <flags>)', params: ['INPUT_TRANSFORM_Y_INVERT'] },
  { code: '&zip_xy_to_scroll_mapper', label: 'XY-to-Scroll Mapper (&zip_xy_to_scroll_mapper)', params: [] },
  { code: '&zip_button_behaviors', label: 'Button Behaviors (&zip_button_behaviors)', params: [] }
]

export default function PointingTab ({ keymap, onUpdate }) {
  const [editing, setEditing] = useState(null)
  const [selectedTemplate, setSelectedTemplate] = useState(PROCESSOR_TEMPLATES[0].code)

  const listeners = keymap.inputListeners || []

  const saveListeners = nextListeners => {
    onUpdate({
      ...keymap,
      inputListeners: nextListeners,
      dirtySections: { ...(keymap.dirtySections || {}), inputListeners: true }
    })
  }

  return (
    <div className={styles['tab-page']}>
      <div className={styles['tab-header']}>
        <div className={styles['tab-title-wrap']}>
          <h2 className={styles['tab-title']}>Pointing &amp; Input Processors</h2>
          <p className={styles['tab-subtitle']}>
            Configure <code>input-processors</code> on mouse/trackball/trackpad listeners (auto-mouse layers, scaling, axis transforms, scroll mapping).
          </p>
        </div>

        <div className={styles['tab-actions']}>
          <a
            href="https://zmk.dev/docs/keymaps/input-processors"
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            <Icon name="book" />
            <span>ZMK Docs: Input Processors</span>
          </a>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing({
              isNew: true,
              data: {
                id: `listener-${Date.now()}`,
                listener: '&mmv_input_listener',
                processors: [
                  { value: '&zip_xy_scaler', params: [{ value: '3', params: [] }, { value: '2', params: [] }] }
                ]
              }
            })}
          >
            <Icon name="plus" />
            <span>Add Input Listener</span>
          </button>
        </div>
      </div>

      {listeners.length === 0 ? (
        <div className={styles['empty-state']}>
          No pointing input-processors configured yet. Click &ldquo;Add Input Listener&rdquo; to attach processors like <code>&amp;zip_temp_layer</code> or <code>&amp;zip_xy_scaler</code>.
        </div>
      ) : (
        <div className={styles['cards-grid']}>
          {listeners.map((item, idx) => (
            <div key={item.id || idx} className={styles.card}>
              <div className={styles['card-header']}>
                <h3 className={styles['card-title']}><code>{item.listener}</code></h3>
                <div className={styles['card-tools']}>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title={`Configure ${item.listener}`}
                    onClick={() => setEditing({ isNew: false, index: idx, data: cloneDeep(item) })}
                  >
                    <Icon name="wrench" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title={`Delete ${item.listener}`}
                    onClick={() => {
                      const next = [...listeners]
                      next.splice(idx, 1)
                      saveListeners(next)
                    }}
                  >
                    <Icon name="trash-alt" />
                  </button>
                </div>
              </div>

              <div className={styles['seq-list']}>
                {(item.processors || []).map((proc, pIdx) => (
                  <span key={pIdx} className={`${styles['seq-item']} ${styles.control}`}>
                    <span>{encodeKeyBinding(proc)}</span>
                    <button
                      type="button"
                      aria-label={`Remove processor ${pIdx + 1}`}
                      onClick={() => {
                        const next = [...listeners]
                        const procs = [...(next[idx].processors || [])]
                        procs.splice(pIdx, 1)
                        next[idx] = { ...next[idx], processors: procs }
                        saveListeners(next)
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal ariaLabelledBy="pointing-modal-title" onClose={() => setEditing(null)}>
          <form
            style={{ padding: '18px 22px', width: 'min(92vw, 540px)' }}
            className={styles['form-grid']}
            onSubmit={e => {
              e.preventDefault()
              const raw = editing.data.listener.trim()
              const listener = raw.startsWith('&') ? raw : `&${raw}`
              const payload = { ...editing.data, listener }
              const next = [...listeners]
              if (editing.isNew) next.push(payload)
              else next[editing.index] = payload
              saveListeners(next)
              setEditing(null)
            }}
          >
            <h2 id="pointing-modal-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              {editing.isNew ? 'Add Pointing Input Listener' : `Edit ${editing.data.listener}`}
            </h2>

            <label className={styles['field-label']}>
              Listener Node Reference
              <input
                type="text"
                list="common-pointing-listeners"
                required
                className={styles['field-input']}
                value={editing.data.listener}
                onChange={e => setEditing(prev => ({
                  ...prev,
                  data: { ...prev.data, listener: e.target.value }
                }))}
              />
              <datalist id="common-pointing-listeners">
                {COMMON_LISTENERS.map(l => <option key={l} value={l} />)}
              </datalist>
            </label>

            <div className={styles['field-label']}>
              <span>Add Processor</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select
                  className={styles['field-input']}
                  style={{ flex: 1 }}
                  value={selectedTemplate}
                  onChange={e => setSelectedTemplate(e.target.value)}
                >
                  {PROCESSOR_TEMPLATES.map(t => (
                    <option key={t.code} value={t.code}>{t.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const tpl = PROCESSOR_TEMPLATES.find(t => t.code === selectedTemplate)
                    if (!tpl) return
                    const newProc = {
                      value: tpl.code,
                      params: tpl.params.map(v => ({ value: v, params: [] }))
                    }
                    setEditing(prev => ({
                      ...prev,
                      data: {
                        ...prev.data,
                        processors: [...(prev.data.processors || []), newProc]
                      }
                    }))
                  }}
                >
                  Add
                </button>
              </div>
            </div>

            <div className={styles['field-label']}>
              <span>Configured Pipeline</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {(editing.data.processors || []).map((proc, pIdx) => (
                  <div key={pIdx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <code style={{ minWidth: '165px', fontSize: '0.8rem' }}>{proc.value}</code>
                    {(proc.params || []).map((param, paramIdx) => (
                      <input
                        key={paramIdx}
                        type="text"
                        className={styles['field-input']}
                        style={{ width: '100px' }}
                        value={param.value}
                        onChange={e => {
                          const nextProcs = cloneDeep(editing.data.processors)
                          nextProcs[pIdx].params[paramIdx].value = e.target.value
                          setEditing(prev => ({
                            ...prev,
                            data: { ...prev.data, processors: nextProcs }
                          }))
                        }}
                      />
                    ))}
                    <button
                      type="button"
                      className="btn btn-icon"
                      onClick={() => {
                        const nextProcs = [...editing.data.processors]
                        nextProcs.splice(pIdx, 1)
                        setEditing(prev => ({
                          ...prev,
                          data: { ...prev.data, processors: nextProcs }
                        }))
                      }}
                    >
                      <Icon name="times" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

PointingTab.propTypes = {
  keymap: PropTypes.object.isRequired,
  onUpdate: PropTypes.func.isRequired
}
