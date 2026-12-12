import cloneDeep from 'lodash/cloneDeep'
import fuzzysort from 'fuzzysort'
import PropTypes from 'prop-types'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import Icon from '../../Common/Icon'
import Modal from '../../Common/Modal'
import { getBehaviourParams } from '../../keymap'
import { SettingsContext } from '../../providers'
import { formatBindingDisplay } from '../../export/layerRenderer'
import { encodeKeyBinding } from '../../zmk/parser'
import MiniKeyboardMap from './MiniKeyboardMap'
import { keyboardEventToZmkKeycode, queryToExactZmkKeycode } from './keyboardCapture'
import {
  HYPER_MODS,
  MEH_MODS,
  MODIFIER_DEFS,
  buildDefaultBindingForBehavior,
  getParameterMeta,
  unwrapModifiers,
  wrapWithModifiers
} from './modifierUtils'
import styles from './KeyBindingModal.module.css'

const QUICK_BEHAVIORS = ['&kp', '&mt', '&lt', '&mo', '&trans', '&none']

const KEYCODE_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'basic', label: 'Letters & Numbers' },
  { id: 'nav', label: 'Nav & Editing' },
  { id: 'mod', label: 'Modifiers' },
  { id: 'media', label: 'Media & System' },
  { id: 'keypad', label: 'Keypad' }
]

function matchesCategory (item, category) {
  if (category === 'all') return true
  const code = String(item.code || '')
  const ctx = String(item.context || '').toLowerCase()

  if (category === 'mod') return Boolean(item.isModifier) || /^(L|R)(SHFT|SHIFT|CTRL|ALT|GUI|WIN|CMD|META)/.test(code)
  if (category === 'media') return ctx.includes('consumer') || ctx.includes('system') || /^C_|^K_|^SYSTEM_/.test(code)
  if (category === 'keypad') return ctx.includes('keypad') || /^KP_/.test(code)
  if (category === 'nav') {
    return /^(UP|DOWN|LEFT|RIGHT|HOME|END|PG_|PAGE_|INS|DEL|BSPC|BACKSPACE|RET|ENTER|ESC|TAB|SPACE|CAPS)/.test(code)
  }
  if (category === 'basic') {
    return ctx === 'keyboard' && !item.isModifier && (/^[A-Z]$/.test(code) || /^N[0-9]$/.test(code) || /^F[0-9]{1,2}$/.test(code))
  }
  return true
}

export default function KeyBindingModal ({
  layout = null,
  keyIndex = null,
  layerName = '',
  title = '',
  binding,
  sources,
  behaviours,
  extraBehaviors = [],
  keycodes,
  availableLayers = [],
  onApply,
  onClose
}) {
  const settings = useContext(SettingsContext)
  const initialRef = useRef(cloneDeep(binding))
  const [draft, setDraft] = useState(() => cloneDeep(binding))

  const allBehaviors = useMemo(
    () => (extraBehaviors.length > 0 ? [...extraBehaviors, ...behaviours] : behaviours),
    [extraBehaviors, behaviours]
  )
  const behaviorsByCode = useMemo(() => {
    if (!extraBehaviors.length) return sources.behaviours
    const map = { ...(sources.behaviours || {}) }
    for (const b of extraBehaviors) {
      map[b.code] = b
    }
    return map
  }, [sources.behaviours, extraBehaviors])

  const currentBehaviour = behaviorsByCode?.[draft.value] || {
    code: draft.value,
    name: draft.value,
    params: (draft.params || []).map(() => 'raw'),
    commands: []
  }

  const behaviourParams = useMemo(
    () => getBehaviourParams(draft.params || [], currentBehaviour),
    [draft.params, currentBehaviour]
  )

  const [activeSlot, setActiveSlot] = useState(() => {
    if (binding.initialSlot === 'behaviour') return 'behaviour'
    if (typeof binding.initialSlot === 'number') return binding.initialSlot
    return behaviourParams.length > 0 ? 0 : 'behaviour'
  })

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [highlighted, setHighlighted] = useState(0)
  const [capturing, setCapturing] = useState(false)
  const searchRef = useRef(null)

  const activeParamType = activeSlot === 'behaviour' ? 'behaviour' : behaviourParams[activeSlot]

  useEffect(() => {
    setQuery('')
    setHighlighted(0)
    setCapturing(false)
    if (searchRef.current) {
      searchRef.current.focus()
    }
  }, [activeSlot])

  const liveDisplay = useMemo(
    () => formatBindingDisplay(draft, sources, settings),
    [draft, sources, settings]
  )

  const rawZmkText = useMemo(() => encodeKeyBinding(draft), [draft])
  const isDirty = useMemo(
    () => encodeKeyBinding(draft) !== encodeKeyBinding(initialRef.current),
    [draft]
  )

  // Current modifier state if active slot is a 'code' parameter
  const activeCodeUnwrapped = useMemo(() => {
    if (activeSlot === 'behaviour' || activeParamType !== 'code') {
      return { mods: [], baseNode: { value: '', params: [] } }
    }
    return unwrapModifiers(draft.params?.[activeSlot])
  }, [activeSlot, activeParamType, draft.params])

  const rawChoices = useMemo(() => {
    if (activeSlot === 'behaviour') {
      return allBehaviors.map(b => ({
        code: b.code,
        description: b.name || '',
        meta: b.params?.length ? `${b.params.length} param${b.params.length > 1 ? 's' : ''}` : 'no params'
      }))
    }

    if (activeParamType && typeof activeParamType === 'object' && activeParamType.enum) {
      return activeParamType.enum.map(v => ({
        code: String(v),
        description: `${activeParamType.name}: ${v}`
      }))
    }

    if (activeParamType === 'layer') {
      return availableLayers.map(l => ({
        code: String(l.code),
        description: l.description,
        glyph: String(l.code)
      }))
    }

    if (activeParamType === 'command') {
      return (currentBehaviour.commands || []).map(c => ({
        code: c.code,
        description: c.description || ''
      }))
    }

    if (activeParamType === 'mod') {
      return keycodes
        .filter(k => k.isModifier)
        .map(k => ({
          code: k.code,
          description: k.description || '',
          glyph: k.symbol || ''
        }))
    }

    // Default: 'code' or 'raw'
    return keycodes
      .filter(k => !k.params?.length) // Exclude macro fn wrappers like LC(code) since we have modifier toggles
      .filter(k => matchesCategory(k, category))
      .map(k => ({
        code: k.code,
        description: k.description || '',
        glyph: k.symbol || ''
      }))
  }, [activeSlot, activeParamType, behaviours, availableLayers, currentBehaviour.commands, keycodes, category])

  const filteredChoices = useMemo(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      return rawChoices.slice(0, 120)
    }

    const results = fuzzysort.go(trimmed, rawChoices, {
      keys: ['code', 'description'],
      limit: 60
    })
    const list = results.map(r => r.obj)

    // Smart Search: if typing a single key (e.g. 'e', '1', ';') or exact keycode,
    // pin that exact keycode at index 0 so pressing Enter immediately selects it.
    if (activeSlot !== 'behaviour' && (activeParamType === 'code' || activeParamType === 'mod')) {
      const exactFromChar = queryToExactZmkKeycode(trimmed)
      const upper = trimmed.toUpperCase()
      const directTarget = rawChoices.find(c =>
        (exactFromChar && c.code === exactFromChar) || c.code.toUpperCase() === upper
      )
      if (directTarget) {
        const rest = list.filter(c => c.code !== directTarget.code)
        return [{ ...directTarget, isDirectMatch: true }, ...rest]
      }
    }

    return list
  }, [rawChoices, query, activeSlot, activeParamType])

  const handleSelectBehavior = useCallback(behCode => {
    const nextDraft = buildDefaultBindingForBehavior(behCode, draft, behaviorsByCode)
    setDraft(nextDraft)
    const nextBeh = behaviorsByCode?.[behCode]
    if (nextBeh?.params?.length > 0) {
      setActiveSlot(0)
    } else {
      setActiveSlot('behaviour')
    }
  }, [draft, behaviorsByCode])

  const handleSelectParamChoice = useCallback(choiceCode => {
    if (activeSlot === 'behaviour') {
      handleSelectBehavior(choiceCode)
      return
    }

    const nextParams = [...(draft.params || [])]
    if (activeParamType === 'code') {
      nextParams[activeSlot] = wrapWithModifiers(
        { value: choiceCode, params: [] },
        activeCodeUnwrapped.mods
      )
    } else {
      nextParams[activeSlot] = { value: choiceCode, params: [] }
    }

    const nextDraft = { ...draft, params: nextParams }
    setDraft(nextDraft)

    // Auto-advance to next parameter slot (e.g. Hold Layer -> Tap Key Code)
    const updatedParamsSchema = getBehaviourParams(nextParams, currentBehaviour)
    if (activeSlot + 1 < updatedParamsSchema.length) {
      setActiveSlot(activeSlot + 1)
    }
  }, [
    activeSlot,
    activeParamType,
    activeCodeUnwrapped.mods,
    currentBehaviour,
    draft,
    handleSelectBehavior
  ])

  const toggleModifier = useCallback(modCode => {
    if (activeSlot === 'behaviour' || activeParamType !== 'code') return
    const currentMods = activeCodeUnwrapped.mods
    const nextMods = currentMods.includes(modCode)
      ? currentMods.filter(m => m !== modCode)
      : [...currentMods, modCode]

    const nextParams = [...(draft.params || [])]
    nextParams[activeSlot] = wrapWithModifiers(activeCodeUnwrapped.baseNode, nextMods)
    setDraft({ ...draft, params: nextParams })
  }, [activeSlot, activeParamType, activeCodeUnwrapped, draft])

  const toggleChordPreset = useCallback(presetMods => {
    if (activeSlot === 'behaviour' || activeParamType !== 'code') return
    const currentMods = activeCodeUnwrapped.mods
    const allActive = presetMods.every(m => currentMods.includes(m)) && currentMods.length === presetMods.length
    const nextMods = allActive ? [] : presetMods

    const nextParams = [...(draft.params || [])]
    nextParams[activeSlot] = wrapWithModifiers(activeCodeUnwrapped.baseNode, nextMods)
    setDraft({ ...draft, params: nextParams })
  }, [activeSlot, activeParamType, activeCodeUnwrapped, draft])

  const handleSearchKeyDown = useCallback(e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlighted(prev => Math.min(filteredChoices.length - 1, prev + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlighted(prev => Math.max(0, prev - 1))
    } else if (e.key === 'Enter' && filteredChoices[highlighted]) {
      e.preventDefault()
      handleSelectParamChoice(filteredChoices[highlighted].code)
    }
  }, [filteredChoices, highlighted, handleSelectParamChoice])

  const handleModalKeyDown = useCallback(e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      onApply(draft)
    }
  }, [draft, onApply])

  // Capture physical keypress directly into active 'code' or 'mod' parameter
  useEffect(() => {
    if (!capturing) return undefined

    const onKeyDown = e => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') {
        setCapturing(false)
        return
      }
      const mapped = keyboardEventToZmkKeycode(e)
      if (!mapped) return
      if (mapped.isModifierOnly && activeParamType !== 'mod') return

      const nextParams = [...(draft.params || [])]
      if (activeParamType === 'code') {
        nextParams[activeSlot] = wrapWithModifiers({ value: mapped.code, params: [] }, mapped.mods)
      } else {
        nextParams[activeSlot] = { value: mapped.code, params: [] }
      }
      setDraft({ ...draft, params: nextParams })
      setCapturing(false)

      const updatedParamsSchema = getBehaviourParams(nextParams, currentBehaviour)
      if (activeSlot + 1 < updatedParamsSchema.length) {
        setActiveSlot(activeSlot + 1)
      }
    }

    const onKeyUp = e => {
      const mapped = keyboardEventToZmkKeycode(e)
      if (!mapped?.isModifierOnly) return
      e.preventDefault()
      e.stopPropagation()

      const nextParams = [...(draft.params || [])]
      nextParams[activeSlot] = activeParamType === 'code'
        ? wrapWithModifiers({ value: mapped.code, params: [] }, [])
        : { value: mapped.code, params: [] }
      setDraft({ ...draft, params: nextParams })
      setCapturing(false)
    }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
    }
  }, [capturing, activeSlot, activeParamType, draft, currentBehaviour])

  const currentSelectedCode = useMemo(() => {
    if (activeSlot === 'behaviour') return draft.value
    if (activeParamType === 'code') return String(activeCodeUnwrapped.baseNode.value ?? '')
    return String(draft.params?.[activeSlot]?.value ?? '')
  }, [activeSlot, activeParamType, activeCodeUnwrapped.baseNode.value, draft.value, draft.params])

  const isHyperActive = HYPER_MODS.every(m => activeCodeUnwrapped.mods.includes(m)) && activeCodeUnwrapped.mods.length === 4
  const isMehActive = MEH_MODS.every(m => activeCodeUnwrapped.mods.includes(m)) && activeCodeUnwrapped.mods.length === 3

  return (
    <Modal ariaLabelledBy="key-editor-title" onClose={onClose}>
      <div className={styles.modal} onKeyDown={handleModalKeyDown}>
        {/* Top Context Header */}
        <div className={styles.header}>
          <div className={styles['header-left']}>
            {layout && keyIndex !== null && (
              <MiniKeyboardMap layout={layout} activeKeyIndex={keyIndex} />
            )}
            <div className={styles['header-title-wrap']}>
              <h2 id="key-editor-title" className={styles['header-title']}>
                {title || (keyIndex !== null ? `Edit Key #${keyIndex + 1}` : 'Edit Binding')}
              </h2>
              {layerName && (
                <span className={styles['header-sub']}>Layer: {layerName}</span>
              )}
            </div>
          </div>

          <div className={styles['header-right']}>
            <div className={styles['live-keycap']} title={rawZmkText}>
              {liveDisplay.showBehaviorBadge && (
                <span className={styles['live-keycap-badge']}>{liveDisplay.behaviorCode}</span>
              )}
              <div className={styles['live-keycap-text']}>
                {liveDisplay.hasSecondaryTop && liveDisplay.primaryLines.length === 2 ? (
                  <>
                    <div className={styles['live-keycap-hold']}>{liveDisplay.primaryLines[0]}</div>
                    <div className={styles['live-keycap-tap']}>{liveDisplay.primaryLines[1]}</div>
                  </>
                ) : (
                  liveDisplay.primaryLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))
                )}
              </div>
            </div>
            <button type="button" className="btn" onClick={onClose} aria-label="Close key editor">
              Close
            </button>
          </div>
        </div>

        {/* Two-column body */}
        <div className={styles.body}>
          {/* Left: Behavior & Parameter Slots */}
          <div className={styles['slots-pane']}>
            <span className={styles['pane-label']}>Binding Structure</span>

            <button
              type="button"
              className={`${styles['slot-card']} ${activeSlot === 'behaviour' ? styles.active : ''}`}
              onClick={() => setActiveSlot('behaviour')}
            >
              <div className={styles['slot-top']}>
                <span className={styles['slot-title']}>Behavior</span>
              </div>
              <div className={styles['slot-value-row']}>
                <span className={styles['slot-code']}>{draft.value}</span>
                <span className={styles['slot-desc']}>{currentBehaviour.name || 'Custom'}</span>
              </div>
            </button>

            {behaviourParams.length === 0 ? (
              <div className={styles['empty-params-note']}>
                This behavior takes no parameters.
              </div>
            ) : (
              behaviourParams.map((param, idx) => {
                const meta = getParameterMeta(draft.value, param, idx, behaviourParams.length)
                const node = draft.params?.[idx]
                const valCode = node ? (param === 'code' ? unwrapModifiers(node).baseNode.value : node.value) : '—'
                const modPrefix = param === 'code' && node && unwrapModifiers(node).mods.length > 0
                  ? `${unwrapModifiers(node).mods.join('+')}+`
                  : ''
                const layerMatch = param === 'layer'
                  ? availableLayers.find(l => String(l.code) === String(valCode))
                  : null

                return (
                  <button
                    key={idx}
                    type="button"
                    className={`${styles['slot-card']} ${activeSlot === idx ? styles.active : ''}`}
                    onClick={() => setActiveSlot(idx)}
                  >
                    <div className={styles['slot-top']}>
                      <span className={styles['slot-title']}>
                        {idx + 1}. {meta.title}
                      </span>
                      {meta.role && <span className={styles['role-pill']}>{meta.role}</span>}
                    </div>
                    <div className={styles['slot-value-row']}>
                      <span className={styles['slot-code']}>{modPrefix}{String(valCode || '—')}</span>
                      {layerMatch && (
                        <span className={styles['slot-desc']}>{layerMatch.description}</span>
                      )}
                    </div>
                  </button>
                )
              })
            )}

            <div className={styles['quick-behaviors']}>
              <span className={styles['pane-label']}>Quick Switch</span>
              <div className={styles['quick-grid']}>
                {QUICK_BEHAVIORS.map(code => (
                  <button
                    key={code}
                    type="button"
                    className={`${styles['quick-chip']} ${draft.value === code ? styles.active : ''}`}
                    onClick={() => handleSelectBehavior(code)}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Contextual Search & Modifiers */}
          <div className={styles['picker-pane']}>
            {activeSlot !== 'behaviour' && activeParamType === 'code' && (
              <div className={styles['mod-box']}>
                <div className={styles['mod-header']}>
                  <span className={styles['pane-label']}>Modifiers</span>
                  <div className={styles['mod-chords']}>
                    <button
                      type="button"
                      aria-pressed={isHyperActive}
                      className={`${styles['cat-pill']} ${isHyperActive ? styles.active : ''}`}
                      onClick={() => toggleChordPreset(HYPER_MODS)}
                      title="Ctrl + Shift + Alt + Gui"
                    >
                      HYPER
                    </button>
                    <button
                      type="button"
                      aria-pressed={isMehActive}
                      className={`${styles['cat-pill']} ${isMehActive ? styles.active : ''}`}
                      onClick={() => toggleChordPreset(MEH_MODS)}
                      title="Ctrl + Shift + Alt"
                    >
                      MEH
                    </button>
                  </div>
                </div>
                <div className={styles['mod-grid']}>
                  {MODIFIER_DEFS.map(mod => {
                    const active = activeCodeUnwrapped.mods.includes(mod.code)
                    return (
                      <button
                        key={mod.code}
                        type="button"
                        aria-pressed={active}
                        className={`${styles['mod-pill']} ${active ? styles.active : ''}`}
                        onClick={() => toggleModifier(mod.code)}
                      >
                        {mod.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeSlot !== 'behaviour' && activeParamType === 'code' && (
              <div className={styles['cat-pills']} role="group" aria-label="Keycode categories">
                {KEYCODE_CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`${styles['cat-pill']} ${category === cat.id ? styles.active : ''}`}
                    onClick={() => setCategory(cat.id)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}

            {activeParamType !== 'layer' && (
              <div className={styles['search-row']}>
                <div className={styles['search-wrap']}>
                  <Icon name="search" className={styles['search-icon']} />
                  <input
                    ref={searchRef}
                    type="text"
                    className={styles['search-input']}
                    aria-label={activeSlot === 'behaviour' ? 'Search behaviors' : 'Search keycodes'}
                    placeholder={activeSlot === 'behaviour' ? 'Search behaviors...' : 'Type a key or search keycodes...'}
                    value={query}
                    onChange={e => {
                      setQuery(e.target.value)
                      setHighlighted(0)
                    }}
                    onKeyDown={handleSearchKeyDown}
                    autoFocus
                  />
                  {query && (
                    <button
                      type="button"
                      className={styles['search-clear']}
                      aria-label="Clear search"
                      onClick={() => setQuery('')}
                    >
                      ×
                    </button>
                  )}
                </div>
                {(activeParamType === 'code' || activeParamType === 'mod') && (
                  <button
                    type="button"
                    aria-pressed={capturing}
                    className={`${styles['capture-btn']} ${capturing ? styles.active : ''}`}
                    onClick={() => setCapturing(c => !c)}
                    title="Press any key on your physical keyboard to assign it"
                  >
                    <Icon name="keyboard" />
                    <span>{capturing ? 'Press a key…' : 'Capture Key'}</span>
                  </button>
                )}
              </div>
            )}

            <ul className={styles['results-list']} role="listbox">
              {filteredChoices.map((choice, idx) => {
                const isSelected = String(choice.code) === currentSelectedCode
                const isHighlighted = idx === highlighted
                return (
                  <li key={`${choice.code}-${idx}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`${styles['result-item']} ${isSelected ? styles.selected : isHighlighted ? styles.highlighted : ''}`}
                      onClick={() => handleSelectParamChoice(choice.code)}
                      onMouseEnter={() => setHighlighted(idx)}
                    >
                      <span className={styles['result-main']}>
                        {choice.glyph && (
                          <span className={styles['result-glyph']}>{choice.glyph}</span>
                        )}
                        <span className={styles['result-text']}>
                          <span className={styles['result-code']}>{choice.code}</span>
                          {choice.description && (
                            <span className={styles['result-desc']}>{choice.description}</span>
                          )}
                        </span>
                      </span>
                      {choice.isDirectMatch ? (
                        <span className={styles['direct-badge']}>Direct key</span>
                      ) : choice.meta ? (
                        <span className={styles['result-meta']}>{choice.meta}</span>
                      ) : null}
                    </button>
                  </li>
                )
              })}
              {filteredChoices.length === 0 && (
                <li style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No matches found for &ldquo;{query}&rdquo;.
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <code className={styles['raw-preview']}>{rawZmkText}</code>
            {isDirty && (
              <button
                type="button"
                className="btn"
                onClick={() => setDraft(cloneDeep(initialRef.current))}
              >
                Reset
              </button>
            )}
          </div>

          <div className={styles['footer-actions']}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onApply(draft)}
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

KeyBindingModal.propTypes = {
  layout: PropTypes.array,
  keyIndex: PropTypes.number,
  layerName: PropTypes.string,
  title: PropTypes.string,
  binding: PropTypes.object.isRequired,
  sources: PropTypes.object.isRequired,
  behaviours: PropTypes.array.isRequired,
  extraBehaviors: PropTypes.array,
  keycodes: PropTypes.array.isRequired,
  availableLayers: PropTypes.array,
  onApply: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
}
