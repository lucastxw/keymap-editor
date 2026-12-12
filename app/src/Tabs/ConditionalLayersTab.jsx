import cloneDeep from 'lodash/cloneDeep'
import PropTypes from 'prop-types'
import { useMemo, useState } from 'react'

import Icon from '../Common/Icon'
import Modal from '../Common/Modal'
import styles from './Tabs.module.css'

export default function ConditionalLayersTab ({ keymap, onUpdate }) {
  const [filterTarget, setFilterTarget] = useState('all')
  const [editing, setEditing] = useState(null)

  const layers = keymap.layer_names || []
  const items = keymap.conditionalLayers || []

  const filteredItems = useMemo(() => {
    if (filterTarget === 'all') return items
    const targetIdx = Number(filterTarget)
    return items.filter(cl => cl.thenLayer === targetIdx)
  }, [items, filterTarget])

  const saveList = nextList => {
    onUpdate({
      ...keymap,
      conditionalLayers: nextList,
      dirtySections: { ...(keymap.dirtySections || {}), conditionalLayers: true }
    })
  }

  const handleDelete = idx => {
    const next = [...items]
    next.splice(idx, 1)
    saveList(next)
  }

  const handleDuplicate = item => {
    const copy = {
      ...cloneDeep(item),
      id: `cond-${Date.now()}`,
      name: `${item.name}_copy`
    }
    saveList([...items, copy])
  }

  return (
    <div className={styles['tab-page']}>
      <div className={styles['tab-header']}>
        <div className={styles['tab-title-wrap']}>
          <h2 className={styles['tab-title']}>Conditional Layers</h2>
          <p className={styles['tab-subtitle']}>
            Automatically activate a target layer whenever a specific combination of layers is active.
          </p>
        </div>

        <div className={styles['tab-actions']}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem' }}>
            Show activating:
            <select
              className={styles['field-input']}
              value={filterTarget}
              onChange={e => setFilterTarget(e.target.value)}
            >
              <option value="all">Any layer</option>
              {layers.map((name, i) => (
                <option key={i} value={String(i)}>{i}: {name}</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing({
              isNew: true,
              data: {
                id: `cond-${Date.now()}`,
                name: `tri_layer_${items.length + 1}`,
                ifLayers: layers.length >= 2 ? [1, 2] : [0],
                thenLayer: layers.length >= 3 ? 3 : 0
              }
            })}
          >
            <Icon name="plus" />
            <span>Add Conditional Layer</span>
          </button>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className={styles['empty-state']}>
          No conditional layers configured. Click &ldquo;Add Conditional Layer&rdquo; to create one.
        </div>
      ) : (
        <div className={styles['table-wrap']}>
          <table className={styles['data-table']}>
            <thead>
              <tr>
                <th>Condition</th>
                <th>When Layers Active</th>
                <th>Activate Layer</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((cl, idx) => {
                const realIdx = items.indexOf(cl)
                return (
                  <tr key={cl.id || idx}>
                    <td><strong>{cl.name}</strong></td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {(cl.ifLayers || []).map(lIdx => (
                          <span key={lIdx} className={styles.pill}>
                            {lIdx}: {layers[lIdx] || `Layer ${lIdx}`}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className={styles.pill}>
                        {cl.thenLayer}: {layers[cl.thenLayer] || `Layer ${cl.thenLayer}`}
                      </span>
                    </td>
                    <td>
                      <div className={styles['card-tools']}>
                        <button
                          type="button"
                          className="btn btn-icon"
                          title="Edit conditional layer"
                          aria-label={`Edit ${cl.name}`}
                          onClick={() => setEditing({ isNew: false, index: realIdx, data: cloneDeep(cl) })}
                        >
                          <Icon name="wrench" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon"
                          title="Duplicate conditional layer"
                          aria-label={`Duplicate ${cl.name}`}
                          onClick={() => handleDuplicate(cl)}
                        >
                          <Icon name="copy" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon"
                          title="Delete conditional layer"
                          aria-label={`Delete ${cl.name}`}
                          onClick={() => handleDelete(realIdx)}
                        >
                          <Icon name="trash-alt" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal ariaLabelledBy="cond-modal-title" onClose={() => setEditing(null)}>
          <form
            style={{ padding: '18px 22px', width: 'min(92vw, 480px)' }}
            className={styles['form-grid']}
            onSubmit={e => {
              e.preventDefault()
              const next = [...items]
              if (editing.isNew) next.push(editing.data)
              else next[editing.index] = editing.data
              saveList(next)
              setEditing(null)
            }}
          >
            <h2 id="cond-modal-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              {editing.isNew ? 'Add Conditional Layer' : `Edit ${editing.data.name}`}
            </h2>

            <label className={styles['field-label']}>
              Condition Name
              <input
                type="text"
                required
                className={styles['field-input']}
                value={editing.data.name}
                onChange={e => setEditing(prev => ({
                  ...prev,
                  data: { ...prev.data, name: e.target.value }
                }))}
              />
            </label>

            <div className={styles['field-label']}>
              <span>When These Layers Are Active</span>
              <div className={styles['check-row']}>
                {layers.map((name, i) => {
                  const checked = (editing.data.ifLayers || []).includes(i)
                  return (
                    <label key={i} className={styles['check-chip']}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const current = editing.data.ifLayers || []
                          const nextIf = checked
                            ? current.filter(x => x !== i)
                            : [...current, i].sort((a, b) => a - b)
                          setEditing(prev => ({
                            ...prev,
                            data: { ...prev.data, ifLayers: nextIf }
                          }))
                        }}
                      />
                      <span>{i}: {name}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <label className={styles['field-label']}>
              Activate This Layer
              <select
                className={styles['field-input']}
                value={String(editing.data.thenLayer)}
                onChange={e => setEditing(prev => ({
                  ...prev,
                  data: { ...prev.data, thenLayer: Number(e.target.value) }
                }))}
              >
                {layers.map((name, i) => (
                  <option key={i} value={String(i)}>{i}: {name}</option>
                ))}
              </select>
            </label>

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

ConditionalLayersTab.propTypes = {
  keymap: PropTypes.object.isRequired,
  onUpdate: PropTypes.func.isRequired
}
