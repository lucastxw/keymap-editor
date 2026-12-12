import cloneDeep from 'lodash/cloneDeep'
import keyBy from 'lodash/keyBy'
import PropTypes from 'prop-types'
import { useContext, useMemo, useState } from 'react'

import Icon from '../Common/Icon'
import Modal from '../Common/Modal'
import KeyBindingModal from '../Keyboard/KeyEditor/KeyBindingModal'
import MiniKeyboardMap from '../Keyboard/KeyEditor/MiniKeyboardMap'
import { DefinitionsContext } from '../providers'
import { encodeKeyBinding } from '../zmk/parser'
import styles from './Tabs.module.css'

export default function CombosTab ({ layout, keymap, onUpdate }) {
  const { keycodes, behaviours } = useContext(DefinitionsContext)
  const [editingComboConfig, setEditingComboConfig] = useState(null)
  const [editingBindingIdx, setEditingBindingIdx] = useState(null)

  const combos = keymap.combos || []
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

  const saveCombos = nextCombos => {
    onUpdate({
      ...keymap,
      combos: nextCombos,
      dirtySections: { ...(keymap.dirtySections || {}), combos: true }
    })
  }

  const toggleKeyPos = (comboIdx, keyPos) => {
    const next = [...combos]
    const target = { ...next[comboIdx] }
    const current = target.keyPositions || []
    target.keyPositions = current.includes(keyPos)
      ? current.filter(k => k !== keyPos)
      : [...current, keyPos].sort((a, b) => a - b)
    next[comboIdx] = target
    saveCombos(next)
  }

  return (
    <div className={styles['tab-page']}>
      <div className={styles['tab-header']}>
        <div className={styles['tab-title-wrap']}>
          <h2 className={styles['tab-title']}>Combos</h2>
          <p className={styles['tab-subtitle']}>
            Press multiple keys simultaneously to trigger a single binding. Click keys on each mini-map to toggle trigger positions.
          </p>
        </div>

        <div className={styles['tab-actions']}>
          <a
            href="https://zmk.dev/docs/keymaps/combos"
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            <Icon name="book" />
            <span>ZMK Docs: Combos</span>
          </a>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditingComboConfig({
              isNew: true,
              data: {
                id: `combo-${Date.now()}`,
                name: `combo_${combos.length + 1}`,
                keyPositions: [],
                binding: { value: '&kp', params: [{ value: 'ESC', params: [] }] },
                timeoutMs: 50,
                requirePriorIdleMs: '',
                slowRelease: false,
                layers: []
              }
            })}
          >
            <Icon name="plus" />
            <span>Add Combo</span>
          </button>
        </div>
      </div>

      {combos.length === 0 ? (
        <div className={styles['empty-state']}>
          No combos defined. Click &ldquo;Add Combo&rdquo; to create one.
        </div>
      ) : (
        <div className={styles['cards-grid']}>
          {combos.map((combo, idx) => (
            <div key={combo.id || idx} className={styles.card}>
              <div className={styles['card-header']}>
                <h3 className={styles['card-title']}>{combo.name}</h3>
                <div className={styles['card-tools']}>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title={`Configure ${combo.name}`}
                    aria-label={`Configure ${combo.name}`}
                    onClick={() => setEditingComboConfig({ isNew: false, index: idx, data: cloneDeep(combo) })}
                  >
                    <Icon name="wrench" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title={`Duplicate ${combo.name}`}
                    aria-label={`Duplicate ${combo.name}`}
                    onClick={() => saveCombos([
                      ...combos,
                      { ...cloneDeep(combo), id: `combo-${Date.now()}`, name: `${combo.name}_copy` }
                    ])}
                  >
                    <Icon name="copy" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title={`Delete ${combo.name}`}
                    aria-label={`Delete ${combo.name}`}
                    onClick={() => {
                      const next = [...combos]
                      next.splice(idx, 1)
                      saveCombos(next)
                    }}
                  >
                    <Icon name="trash-alt" />
                  </button>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  className={styles['binding-tile']}
                  onClick={() => setEditingBindingIdx(idx)}
                  title="Edit combo output binding"
                >
                  <Icon name="bolt" />
                  <span>{encodeKeyBinding(combo.binding)}</span>
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', padding: '6px', backgroundColor: 'var(--bg-page)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <MiniKeyboardMap
                  layout={layout}
                  selectedIndices={combo.keyPositions || []}
                  interactive
                  onToggleKey={keyPos => toggleKeyPos(idx, keyPos)}
                  height={76}
                />
              </div>

              <div className={styles['meta-row']}>
                <span>Positions: {(combo.keyPositions || []).join(', ') || 'None'}</span>
                {combo.timeoutMs !== null && combo.timeoutMs !== '' && (
                  <span>• Timeout: {combo.timeoutMs}ms</span>
                )}
                {combo.layers?.length > 0 && (
                  <span>• Layers: {combo.layers.join(', ')}</span>
                )}
                {combo.slowRelease && <span>• Slow release</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {editingBindingIdx !== null && combos[editingBindingIdx] && (
        <KeyBindingModal
          title={`Combo Output: ${combos[editingBindingIdx].name}`}
          binding={combos[editingBindingIdx].binding || { value: '&none', params: [] }}
          sources={sources}
          behaviours={mergedBehaviours}
          keycodes={keycodes}
          availableLayers={availableLayers}
          onApply={updatedBinding => {
            const next = [...combos]
            next[editingBindingIdx] = { ...next[editingBindingIdx], binding: updatedBinding }
            saveCombos(next)
            setEditingBindingIdx(null)
          }}
          onClose={() => setEditingBindingIdx(null)}
        />
      )}

      {editingComboConfig && (
        <Modal ariaLabelledBy="combo-config-title" onClose={() => setEditingComboConfig(null)}>
          <form
            style={{ padding: '18px 22px', width: 'min(92vw, 520px)' }}
            className={styles['form-grid']}
            onSubmit={e => {
              e.preventDefault()
              const next = [...combos]
              if (editingComboConfig.isNew) next.push(editingComboConfig.data)
              else next[editingComboConfig.index] = editingComboConfig.data
              saveCombos(next)
              setEditingComboConfig(null)
            }}
          >
            <h2 id="combo-config-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              {editingComboConfig.isNew ? 'Add New Combo' : `Configure ${editingComboConfig.data.name}`}
            </h2>

            <label className={styles['field-label']}>
              Combo Name
              <input
                type="text"
                required
                className={styles['field-input']}
                value={editingComboConfig.data.name}
                onChange={e => setEditingComboConfig(prev => ({
                  ...prev,
                  data: { ...prev.data, name: e.target.value }
                }))}
              />
            </label>

            {editingComboConfig.isNew && (
              <div className={styles['field-label']}>
                <span>Trigger Key Positions (click keys)</span>
                <div style={{ padding: '8px', backgroundColor: 'var(--bg-page)', borderRadius: '8px', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'center' }}>
                  <MiniKeyboardMap
                    layout={layout}
                    selectedIndices={editingComboConfig.data.keyPositions || []}
                    interactive
                    onToggleKey={keyPos => {
                      const curr = editingComboConfig.data.keyPositions || []
                      const nextPos = curr.includes(keyPos)
                        ? curr.filter(k => k !== keyPos)
                        : [...curr, keyPos].sort((a, b) => a - b)
                      setEditingComboConfig(prev => ({
                        ...prev,
                        data: { ...prev.data, keyPositions: nextPos }
                      }))
                    }}
                    height={90}
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label className={styles['field-label']}>
                Timeout (ms)
                <input
                  type="number"
                  placeholder="Default (50)"
                  className={styles['field-input']}
                  value={editingComboConfig.data.timeoutMs ?? ''}
                  onChange={e => setEditingComboConfig(prev => ({
                    ...prev,
                    data: { ...prev.data, timeoutMs: e.target.value === '' ? null : Number(e.target.value) }
                  }))}
                />
              </label>
              <label className={styles['field-label']}>
                Require Prior Idle (ms)
                <input
                  type="number"
                  placeholder="Default"
                  className={styles['field-input']}
                  value={editingComboConfig.data.requirePriorIdleMs ?? ''}
                  onChange={e => setEditingComboConfig(prev => ({
                    ...prev,
                    data: { ...prev.data, requirePriorIdleMs: e.target.value === '' ? null : Number(e.target.value) }
                  }))}
                />
              </label>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(editingComboConfig.data.slowRelease)}
                onChange={e => setEditingComboConfig(prev => ({
                  ...prev,
                  data: { ...prev.data, slowRelease: e.target.checked }
                }))}
              />
              <span>Slow release (release combo only when all trigger keys are released)</span>
            </label>

            <div className={styles['field-label']}>
              <span>Active Layers (leave all unchecked for global)</span>
              <div className={styles['check-row']}>
                {layers.map((name, i) => {
                  const checked = (editingComboConfig.data.layers || []).includes(i)
                  return (
                    <label key={i} className={styles['check-chip']}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const curr = editingComboConfig.data.layers || []
                          const nextLayers = checked
                            ? curr.filter(l => l !== i)
                            : [...curr, i].sort((a, b) => a - b)
                          setEditingComboConfig(prev => ({
                            ...prev,
                            data: { ...prev.data, layers: nextLayers }
                          }))
                        }}
                      />
                      <span>{i}: {name}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn" onClick={() => setEditingComboConfig(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

CombosTab.propTypes = {
  layout: PropTypes.array.isRequired,
  keymap: PropTypes.object.isRequired,
  onUpdate: PropTypes.func.isRequired
}
