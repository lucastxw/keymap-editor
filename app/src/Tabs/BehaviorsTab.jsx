import cloneDeep from 'lodash/cloneDeep'
import PropTypes from 'prop-types'
import { useMemo, useState } from 'react'

import Icon from '../Common/Icon'
import Modal from '../Common/Modal'
import MiniKeyboardMap from '../Keyboard/KeyEditor/MiniKeyboardMap'
import { buildCustomBehaviorsMap, encodeKeyBinding, parseKeyBinding } from '../zmk/parser'
import styles from './Tabs.module.css'

const BEHAVIOR_TYPES = [
  { compatible: 'zmk,behavior-hold-tap', label: 'Hold-Tap (zmk,behavior-hold-tap)', defaultCells: 2 },
  { compatible: 'zmk,behavior-mod-morph', label: 'Mod-Morph (zmk,behavior-mod-morph)', defaultCells: 0 },
  { compatible: 'zmk,behavior-tap-dance', label: 'Tap-Dance (zmk,behavior-tap-dance)', defaultCells: 0 },
  { compatible: 'zmk,behavior-sticky-key', label: 'Sticky Key (zmk,behavior-sticky-key)', defaultCells: 1 },
  { compatible: 'zmk,behavior-caps-word', label: 'Caps Word (zmk,behavior-caps-word)', defaultCells: 0 },
  { compatible: 'zmk,behavior-sensor-rotate', label: 'Sensor Rotate (zmk,behavior-sensor-rotate)', defaultCells: 0 },
  { compatible: 'zmk,behavior-sensor-rotate-var', label: 'Sensor Rotate Var (zmk,behavior-sensor-rotate-var)', defaultCells: 2 },
  { compatible: 'zmk,behavior-key-toggle', label: 'Key Toggle (zmk,behavior-key-toggle)', defaultCells: 1 },
  { compatible: 'zmk,behavior-toggle-layer', label: 'Toggle Layer (zmk,behavior-toggle-layer)', defaultCells: 1 },
  { compatible: 'zmk,behavior-key-repeat', label: 'Key Repeat (zmk,behavior-key-repeat)', defaultCells: 0 },
  { compatible: 'zmk,behavior-soft-off', label: 'Soft Off (zmk,behavior-soft-off)', defaultCells: 0 },
  { compatible: 'zmk,behavior-mouse-key-press', label: 'Mouse Key Press (zmk,behavior-mouse-key-press)', defaultCells: 1 },
  { compatible: 'zmk,behavior-input-two-axis', label: 'Input Two Axis (zmk,behavior-input-two-axis)', defaultCells: 2 },
  { compatible: 'zmk,behavior-tri-state', label: 'Tri-State / Swapper (community module)', defaultCells: 0 },
  { compatible: 'zmk,behavior-leader-key', label: 'Leader Key (community module)', defaultCells: 0 },
  { compatible: 'zmk,behavior-adaptive-key', label: 'Adaptive Key (community module)', defaultCells: 0 }
]

const COMMUNITY_TEMPLATES = [
  {
    name: 'Swapper (Tri-State Alt+Tab)',
    bind: '&swapper',
    node: 'swapper',
    compatible: 'zmk,behavior-tri-state',
    bindingCells: 0,
    moduleHint: 'zmk-tri-state (urob/zmk-tri-state)',
    props: {
      bindings: [
        { value: '&kt', params: [{ value: 'LALT', params: [] }] },
        { value: '&kp', params: [{ value: 'TAB', params: [] }] },
        { value: '&kt', params: [{ value: 'LALT', params: [] }] }
      ]
    }
  },
  {
    name: 'Leader Key',
    bind: '&leader',
    node: 'leader',
    compatible: 'zmk,behavior-leader-key',
    bindingCells: 0,
    moduleHint: 'zmk-leader-key (urob/zmk-leader-key)',
    props: { bindings: [] }
  },
  {
    name: 'Adaptive Key',
    bind: '&ak',
    node: 'adaptive_key',
    compatible: 'zmk,behavior-adaptive-key',
    bindingCells: 0,
    moduleHint: 'zmk-adaptive-key (urob/zmk-adaptive-key)',
    props: { bindings: [{ value: '&kp', params: [] }] }
  }
]

const CORE_RECONFIG_BINDS = [
  '&mt', '&lt', '&sk', '&sl', '&caps_word', '&gresc', '&key_repeat',
  '&kt', '&tog', '&mmv', '&msc', '&sys_reset', '&bootloader', '&inc_dec_kp', '&soft_off'
]

export default function BehaviorsTab ({ layout, keymap, onUpdate }) {
  const [editingBehavior, setEditingBehavior] = useState(null)
  const [editingReconfig, setEditingReconfig] = useState(null)

  const behaviors = keymap.behaviors || []
  const reconfigurations = keymap.reconfigurations || []

  const usageCounts = useMemo(() => {
    const counts = {}
    for (const layer of keymap.layers || []) {
      for (const b of layer) {
        if (b?.value) counts[b.value] = (counts[b.value] || 0) + 1
      }
    }
    for (const c of keymap.combos || []) {
      if (c.binding?.value) counts[c.binding.value] = (counts[c.binding.value] || 0) + 1
    }
    return counts
  }, [keymap.layers, keymap.combos])

  const saveBehaviors = nextBehaviors => {
    onUpdate({
      ...keymap,
      behaviors: nextBehaviors,
      customBehaviors: buildCustomBehaviorsMap(nextBehaviors, keymap.macros || []),
      dirtySections: { ...(keymap.dirtySections || {}), behaviors: true }
    })
  }

  const saveReconfigs = nextReconfigs => {
    onUpdate({
      ...keymap,
      reconfigurations: nextReconfigs,
      dirtySections: { ...(keymap.dirtySections || {}), reconfigurations: true }
    })
  }

  return (
    <div className={styles['tab-page']}>
      {/* Custom Behaviors Section */}
      <div className={styles['tab-header']}>
        <div className={styles['tab-title-wrap']}>
          <h2 className={styles['tab-title']}>Custom Behaviors</h2>
          <p className={styles['tab-subtitle']}>
            Define hold-tap, mod-morph, tap-dance, sticky-key, caps-word, sensor-rotate, and directional toggle behaviors.
          </p>
        </div>

        <div className={styles['tab-actions']}>
          <a
            href="https://zmk.dev/docs/keymaps/behaviors"
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            <Icon name="book" />
            <span>ZMK Docs: Behaviors</span>
          </a>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditingBehavior({
              isNew: true,
              bindingsText: '&kp, &kp',
              data: {
                id: `beh-${Date.now()}`,
                bind: `&custom_${behaviors.length + 1}`,
                node: `custom_${behaviors.length + 1}`,
                label: '',
                compatible: 'zmk,behavior-hold-tap',
                bindingCells: 2,
                props: {
                  bindings: [{ value: '&kp', params: [] }, { value: '&kp', params: [] }],
                  tappingTermMs: 200,
                  flavor: 'balanced',
                  holdTriggerKeyPositions: []
                }
              }
            })}
          >
            <Icon name="plus" />
            <span>Add Behavior</span>
          </button>
        </div>
      </div>

      {behaviors.length === 0 ? (
        <div className={styles['empty-state']}>
          No custom behaviors defined. Click &ldquo;Add Behavior&rdquo; to create one.
        </div>
      ) : (
        <div className={styles['table-wrap']}>
          <table className={styles['data-table']}>
            <thead>
              <tr>
                <th>Behavior</th>
                <th>Compatible</th>
                <th>Uses</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {behaviors.map((beh, idx) => (
                <tr key={beh.id || idx}>
                  <td>
                    <code>{beh.bind}</code>{' '}
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>({beh.node})</span>
                  </td>
                  <td><code>{beh.compatible}</code></td>
                  <td><span className={styles.pill}>{usageCounts[beh.bind] || 0}</span></td>
                  <td>
                    <div className={styles['card-tools']}>
                      <button
                        type="button"
                        className="btn btn-icon"
                        title={`Edit ${beh.bind}`}
                        aria-label={`Edit ${beh.bind}`}
                        onClick={() => setEditingBehavior({
                          isNew: false,
                          index: idx,
                          bindingsText: (beh.props?.bindings || []).map(encodeKeyBinding).join(', '),
                          data: cloneDeep(beh)
                        })}
                      >
                        <Icon name="wrench" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        title={`Duplicate ${beh.bind}`}
                        aria-label={`Duplicate ${beh.bind}`}
                        onClick={() => {
                          const copyBind = `${beh.bind}_copy`
                          saveBehaviors([
                            ...behaviors,
                            { ...cloneDeep(beh), id: `beh-${Date.now()}`, bind: copyBind, node: copyBind.slice(1) }
                          ])
                        }}
                      >
                        <Icon name="copy" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        title={`Delete ${beh.bind}`}
                        aria-label={`Delete ${beh.bind}`}
                        onClick={() => {
                          const next = [...behaviors]
                          next.splice(idx, 1)
                          saveBehaviors(next)
                        }}
                      >
                        <Icon name="trash-alt" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Community Module Templates */}
      <div className={styles['tab-header']} style={{ marginTop: '12px' }}>
        <div className={styles['tab-title-wrap']}>
          <h2 className={styles['tab-title']}>Community ZMK Module Templates</h2>
          <p className={styles['tab-subtitle']}>
            1-click templates for popular third-party ZMK modules (requires adding the module in <code>config/west.yml</code>).
          </p>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        {COMMUNITY_TEMPLATES.map(tpl => (
          <div key={tpl.compatible} className={styles.card} style={{ flex: '1 1 240px' }}>
            <div className={styles['card-header']}>
              <strong style={{ fontSize: '0.9rem' }}>{tpl.name}</strong>
              <button
                type="button"
                className="btn"
                style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                onClick={() => {
                  const uniqueBind = behaviors.some(b => b.bind === tpl.bind)
                    ? `${tpl.bind}_${behaviors.length + 1}`
                    : tpl.bind
                  saveBehaviors([
                    ...behaviors,
                    {
                      id: `beh-${Date.now()}`,
                      bind: uniqueBind,
                      node: uniqueBind.slice(1),
                      label: tpl.name,
                      compatible: tpl.compatible,
                      bindingCells: tpl.bindingCells,
                      props: cloneDeep(tpl.props)
                    }
                  ])
                }}
              >
                <Icon name="plus" /> Add {tpl.bind}
              </button>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Requires West module: <code>{tpl.moduleHint}</code>
            </span>
          </div>
        ))}
      </div>

      {/* Reconfigurations Section */}
      <div className={styles['tab-header']} style={{ marginTop: '12px' }}>
        <div className={styles['tab-title-wrap']}>
          <h2 className={styles['tab-title']}>Built-in Behavior Reconfigurations</h2>
          <p className={styles['tab-subtitle']}>
            Override default timings or flags on pre-defined ZMK behaviors like <code>&amp;mt</code>, <code>&amp;lt</code>, or <code>&amp;sk</code>.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setEditingReconfig({
            isNew: true,
            data: {
              id: `reconfig-${Date.now()}`,
              bind: '&mt',
              props: { tappingTermMs: 200 }
            }
          })}
        >
          <Icon name="plus" />
          <span>Add Reconfiguration</span>
        </button>
      </div>

      {reconfigurations.length === 0 ? (
        <div className={styles['empty-state']}>
          No built-in behavior reconfigurations defined.
        </div>
      ) : (
        <div className={styles['table-wrap']}>
          <table className={styles['data-table']}>
            <thead>
              <tr>
                <th>Binding</th>
                <th>Overrides</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reconfigurations.map((rec, idx) => (
                <tr key={rec.id || idx}>
                  <td><code>{rec.bind}</code></td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                      {Object.entries(rec.props || {})
                        .filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false)
                        .map(([k, v]) => (
                          <span key={k} className={styles.pill}>{k}: {String(v)}</span>
                        ))}
                    </div>
                  </td>
                  <td>
                    <div className={styles['card-tools']}>
                      <button
                        type="button"
                        className="btn btn-icon"
                        aria-label={`Edit ${rec.bind} reconfiguration`}
                        onClick={() => setEditingReconfig({ isNew: false, index: idx, data: cloneDeep(rec) })}
                      >
                        <Icon name="wrench" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        aria-label={`Delete ${rec.bind} reconfiguration`}
                        onClick={() => {
                          const next = [...reconfigurations]
                          next.splice(idx, 1)
                          saveReconfigs(next)
                        }}
                      >
                        <Icon name="trash-alt" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Custom Behavior Modal */}
      {editingBehavior && (
        <Modal ariaLabelledBy="beh-modal-title" onClose={() => setEditingBehavior(null)}>
          <form
            style={{ padding: '18px 22px', width: 'min(92vw, 560px)', maxHeight: '85vh', overflowY: 'auto' }}
            className={styles['form-grid']}
            onSubmit={e => {
              e.preventDefault()
              const rawBind = editingBehavior.data.bind.trim()
              const bind = rawBind.startsWith('&') ? rawBind : `&${rawBind}`
              const parsedBindings = (editingBehavior.bindingsText || '')
                .split(',')
                .map(s => s.trim())
                .filter(Boolean)
                .map(s => parseKeyBinding(s))

              const payload = {
                ...editingBehavior.data,
                bind,
                node: editingBehavior.data.node.trim() || bind.slice(1),
                props: {
                  ...(editingBehavior.data.props || {}),
                  bindings: parsedBindings
                }
              }

              const next = [...behaviors]
              if (editingBehavior.isNew) next.push(payload)
              else next[editingBehavior.index] = payload
              saveBehaviors(next)
              setEditingBehavior(null)
            }}
          >
            <h2 id="beh-modal-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              {editingBehavior.isNew ? 'Add Custom Behavior' : `Edit ${editingBehavior.data.bind}`}
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label className={styles['field-label']}>
                Bind
                <input
                  type="text"
                  required
                  className={styles['field-input']}
                  value={editingBehavior.data.bind}
                  onChange={e => setEditingBehavior(prev => ({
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
                  value={editingBehavior.data.node}
                  onChange={e => setEditingBehavior(prev => ({
                    ...prev,
                    data: { ...prev.data, node: e.target.value }
                  }))}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
              <label className={styles['field-label']}>
                Compatible Driver
                <select
                  className={styles['field-input']}
                  value={editingBehavior.data.compatible}
                  onChange={e => {
                    const found = BEHAVIOR_TYPES.find(t => t.compatible === e.target.value)
                    setEditingBehavior(prev => ({
                      ...prev,
                      data: {
                        ...prev.data,
                        compatible: e.target.value,
                        bindingCells: found ? found.defaultCells : prev.data.bindingCells
                      }
                    }))
                  }}
                >
                  {BEHAVIOR_TYPES.map(t => (
                    <option key={t.compatible} value={t.compatible}>{t.label}</option>
                  ))}
                </select>
              </label>

              <label className={styles['field-label']}>
                #binding-cells
                <input
                  type="number"
                  min={0}
                  max={2}
                  className={styles['field-input']}
                  value={editingBehavior.data.bindingCells}
                  onChange={e => setEditingBehavior(prev => ({
                    ...prev,
                    data: { ...prev.data, bindingCells: Number(e.target.value) }
                  }))}
                />
              </label>
            </div>

            <label className={styles['field-label']}>
              Bindings (comma-separated, e.g. &amp;kp, &amp;kp)
              <input
                type="text"
                className={styles['field-input']}
                value={editingBehavior.bindingsText}
                onChange={e => setEditingBehavior(prev => ({ ...prev, bindingsText: e.target.value }))}
              />
            </label>

            {editingBehavior.data.compatible === 'zmk,behavior-hold-tap' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <label className={styles['field-label']}>
                    Tapping Term (ms)
                    <input
                      type="number"
                      className={styles['field-input']}
                      value={editingBehavior.data.props?.tappingTermMs ?? ''}
                      onChange={e => setEditingBehavior(prev => ({
                        ...prev,
                        data: { ...prev.data, props: { ...prev.data.props, tappingTermMs: e.target.value === '' ? null : Number(e.target.value) } }
                      }))}
                    />
                  </label>
                  <label className={styles['field-label']}>
                    Quick Tap (ms)
                    <input
                      type="number"
                      className={styles['field-input']}
                      value={editingBehavior.data.props?.quickTapMs ?? ''}
                      onChange={e => setEditingBehavior(prev => ({
                        ...prev,
                        data: { ...prev.data, props: { ...prev.data.props, quickTapMs: e.target.value === '' ? null : Number(e.target.value) } }
                      }))}
                    />
                  </label>
                  <label className={styles['field-label']}>
                    Require Prior Idle (ms)
                    <input
                      type="number"
                      className={styles['field-input']}
                      value={editingBehavior.data.props?.requirePriorIdleMs ?? ''}
                      onChange={e => setEditingBehavior(prev => ({
                        ...prev,
                        data: { ...prev.data, props: { ...prev.data.props, requirePriorIdleMs: e.target.value === '' ? null : Number(e.target.value) } }
                      }))}
                    />
                  </label>
                </div>

                <label className={styles['field-label']}>
                  Flavor
                  <select
                    className={styles['field-input']}
                    value={editingBehavior.data.props?.flavor || 'hold-preferred'}
                    onChange={e => setEditingBehavior(prev => ({
                      ...prev,
                      data: { ...prev.data, props: { ...prev.data.props, flavor: e.target.value } }
                    }))}
                  >
                    <option value="hold-preferred">hold-preferred</option>
                    <option value="balanced">balanced</option>
                    <option value="tap-preferred">tap-preferred</option>
                    <option value="tap-unless-interrupted">tap-unless-interrupted</option>
                  </select>
                </label>

                <div className={styles['check-row']}>
                  {[
                    ['holdWhileUndecided', 'hold-while-undecided'],
                    ['holdWhileUndecidedLinger', 'hold-while-undecided-linger'],
                    ['retroTap', 'retro-tap'],
                    ['holdTriggerOnRelease', 'hold-trigger-on-release']
                  ].map(([key, label]) => (
                    <label key={key} className={styles['check-chip']}>
                      <input
                        type="checkbox"
                        checked={Boolean(editingBehavior.data.props?.[key])}
                        onChange={e => setEditingBehavior(prev => ({
                          ...prev,
                          data: { ...prev.data, props: { ...prev.data.props, [key]: e.target.checked } }
                        }))}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className={styles['field-label']}>
                  <span>hold-trigger-key-positions (click keys)</span>
                  <div style={{ padding: '8px', backgroundColor: 'var(--bg-page)', borderRadius: '8px', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'center' }}>
                    <MiniKeyboardMap
                      layout={layout}
                      selectedIndices={editingBehavior.data.props?.holdTriggerKeyPositions || []}
                      interactive
                      onToggleKey={keyPos => {
                        const curr = editingBehavior.data.props?.holdTriggerKeyPositions || []
                        const nextPos = curr.includes(keyPos)
                          ? curr.filter(k => k !== keyPos)
                          : [...curr, keyPos].sort((a, b) => a - b)
                        setEditingBehavior(prev => ({
                          ...prev,
                          data: { ...prev.data, props: { ...prev.data.props, holdTriggerKeyPositions: nextPos } }
                        }))
                      }}
                      height={84}
                    />
                  </div>
                </div>
              </>
            )}

            {editingBehavior.data.compatible === 'zmk,behavior-mod-morph' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <label className={styles['field-label']}>
                  mods (e.g. (MOD_LSFT|MOD_RSFT))
                  <input
                    type="text"
                    className={styles['field-input']}
                    value={editingBehavior.data.props?.mods || ''}
                    onChange={e => setEditingBehavior(prev => ({
                      ...prev,
                      data: { ...prev.data, props: { ...prev.data.props, mods: e.target.value } }
                    }))}
                  />
                </label>
                <label className={styles['field-label']}>
                  keep-mods (optional)
                  <input
                    type="text"
                    className={styles['field-input']}
                    value={editingBehavior.data.props?.keepMods || ''}
                    onChange={e => setEditingBehavior(prev => ({
                      ...prev,
                      data: { ...prev.data, props: { ...prev.data.props, keepMods: e.target.value } }
                    }))}
                  />
                </label>
              </div>
            )}

            {(editingBehavior.data.compatible === 'zmk,behavior-key-toggle' ||
              editingBehavior.data.compatible === 'zmk,behavior-toggle-layer') && (
              <label className={styles['field-label']}>
                toggle-mode (directional)
                <select
                  className={styles['field-input']}
                  value={editingBehavior.data.props?.toggleMode || ''}
                  onChange={e => setEditingBehavior(prev => ({
                    ...prev,
                    data: { ...prev.data, props: { ...prev.data.props, toggleMode: e.target.value } }
                  }))}
                >
                  <option value="">Default (flip)</option>
                  <option value="on">on (always enable)</option>
                  <option value="off">off (always disable)</option>
                </select>
              </label>
            )}

            {editingBehavior.data.compatible === 'zmk,behavior-sticky-key' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <label className={styles['field-label']}>
                  release-after-ms
                  <input
                    type="number"
                    className={styles['field-input']}
                    value={editingBehavior.data.props?.releaseAfterMs ?? ''}
                    onChange={e => setEditingBehavior(prev => ({
                      ...prev,
                      data: { ...prev.data, props: { ...prev.data.props, releaseAfterMs: e.target.value === '' ? null : Number(e.target.value) } }
                    }))}
                  />
                </label>
                <div className={styles['check-row']}>
                  {['quickRelease', 'lazy', 'ignoreModifiers'].map(flag => (
                    <label key={flag} className={styles['check-chip']}>
                      <input
                        type="checkbox"
                        checked={Boolean(editingBehavior.data.props?.[flag])}
                        onChange={e => setEditingBehavior(prev => ({
                          ...prev,
                          data: { ...prev.data, props: { ...prev.data.props, [flag]: e.target.checked } }
                        }))}
                      />
                      <span>{flag}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {(editingBehavior.data.compatible === 'zmk,behavior-tap-dance' ||
              editingBehavior.data.compatible === 'zmk,behavior-sensor-rotate') && (
              <label className={styles['field-label']}>
                {editingBehavior.data.compatible === 'zmk,behavior-tap-dance' ? 'tapping-term-ms' : 'tap-ms'}
                <input
                  type="number"
                  className={styles['field-input']}
                  value={editingBehavior.data.compatible === 'zmk,behavior-tap-dance'
                    ? (editingBehavior.data.props?.tappingTermMs ?? '')
                    : (editingBehavior.data.props?.tapMs ?? '')}
                  onChange={e => {
                    const propKey = editingBehavior.data.compatible === 'zmk,behavior-tap-dance'
                      ? 'tappingTermMs'
                      : 'tapMs'
                    setEditingBehavior(prev => ({
                      ...prev,
                      data: { ...prev.data, props: { ...prev.data.props, [propKey]: e.target.value === '' ? null : Number(e.target.value) } }
                    }))
                  }}
                />
              </label>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn" onClick={() => setEditingBehavior(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reconfiguration Modal */}
      {editingReconfig && (
        <Modal ariaLabelledBy="reconfig-modal-title" onClose={() => setEditingReconfig(null)}>
          <form
            style={{ padding: '18px 22px', width: 'min(92vw, 460px)' }}
            className={styles['form-grid']}
            onSubmit={e => {
              e.preventDefault()
              const next = [...reconfigurations]
              if (editingReconfig.isNew) next.push(editingReconfig.data)
              else next[editingReconfig.index] = editingReconfig.data
              saveReconfigs(next)
              setEditingReconfig(null)
            }}
          >
            <h2 id="reconfig-modal-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              {editingReconfig.isNew ? 'Add Behavior Reconfiguration' : `Reconfigure ${editingReconfig.data.bind}`}
            </h2>

            <label className={styles['field-label']}>
              Built-in Behavior
              <select
                className={styles['field-input']}
                value={editingReconfig.data.bind}
                onChange={e => setEditingReconfig(prev => ({
                  ...prev,
                  data: { ...prev.data, bind: e.target.value }
                }))}
              >
                {CORE_RECONFIG_BINDS.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label className={styles['field-label']}>
                tapping-term-ms
                <input
                  type="number"
                  placeholder="Default"
                  className={styles['field-input']}
                  value={editingReconfig.data.props?.tappingTermMs ?? ''}
                  onChange={e => setEditingReconfig(prev => ({
                    ...prev,
                    data: { ...prev.data, props: { ...prev.data.props, tappingTermMs: e.target.value === '' ? null : Number(e.target.value) } }
                  }))}
                />
              </label>
              <label className={styles['field-label']}>
                quick-tap-ms
                <input
                  type="number"
                  placeholder="Default"
                  className={styles['field-input']}
                  value={editingReconfig.data.props?.quickTapMs ?? ''}
                  onChange={e => setEditingReconfig(prev => ({
                    ...prev,
                    data: { ...prev.data, props: { ...prev.data.props, quickTapMs: e.target.value === '' ? null : Number(e.target.value) } }
                  }))}
                />
              </label>
              <label className={styles['field-label']}>
                require-prior-idle-ms
                <input
                  type="number"
                  placeholder="Default"
                  className={styles['field-input']}
                  value={editingReconfig.data.props?.requirePriorIdleMs ?? ''}
                  onChange={e => setEditingReconfig(prev => ({
                    ...prev,
                    data: { ...prev.data, props: { ...prev.data.props, requirePriorIdleMs: e.target.value === '' ? null : Number(e.target.value) } }
                  }))}
                />
              </label>
              <label className={styles['field-label']}>
                release-after-ms
                <input
                  type="number"
                  placeholder="Default"
                  className={styles['field-input']}
                  value={editingReconfig.data.props?.releaseAfterMs ?? ''}
                  onChange={e => setEditingReconfig(prev => ({
                    ...prev,
                    data: { ...prev.data, props: { ...prev.data.props, releaseAfterMs: e.target.value === '' ? null : Number(e.target.value) } }
                  }))}
                />
              </label>
            </div>

            <div className={styles['check-row']}>
              {['quickRelease', 'lazy', 'ignoreModifiers', 'retroTap', 'holdWhileUndecided'].map(flag => (
                <label key={flag} className={styles['check-chip']}>
                  <input
                    type="checkbox"
                    checked={Boolean(editingReconfig.data.props?.[flag])}
                    onChange={e => setEditingReconfig(prev => ({
                      ...prev,
                      data: { ...prev.data, props: { ...prev.data.props, [flag]: e.target.checked } }
                    }))}
                  />
                  <span>{flag}</span>
                </label>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn" onClick={() => setEditingReconfig(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

BehaviorsTab.propTypes = {
  layout: PropTypes.array.isRequired,
  keymap: PropTypes.object.isRequired,
  onUpdate: PropTypes.func.isRequired
}
