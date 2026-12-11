import PropTypes from 'prop-types'
import { useMemo } from 'react'

import Modal from '../Common/Modal'
import { DEFAULT_SETTINGS } from '../settings'
import { formatBindingDisplay } from '../export/layerRenderer'
import styles from './SettingsModal.module.css'

const SAMPLE_BINDINGS = [
  { value: '&kp', params: [{ value: 'RET', params: [] }] },
  { value: '&kp', params: [{ value: 'LGUI', params: [] }] },
  {
    value: '&kp',
    params: [{
      value: 'LC',
      params: [{
        value: 'LS',
        params: [{
          value: 'LA',
          params: [{
            value: 'LG',
            params: [{ value: 'A', params: [] }]
          }]
        }]
      }]
    }]
  },
  { value: '&lt', params: [{ value: '1', params: [] }, { value: 'SPACE', params: [] }] }
]

function Segmented ({ options, value, onChange, disabled = false }) {
  return (
    <div className={styles.segmented} role="group">
      {options.map(opt => (
        <button
          key={opt.id}
          type="button"
          disabled={disabled}
          className={value === opt.id ? styles.active : ''}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export default function SettingsModal ({
  settings,
  onChange,
  theme,
  onThemeChange,
  sources,
  onClose
}) {
  const isRaw = settings.displayMode === 'raw'

  const previewItems = useMemo(() => {
    const previewSources = sources || {
      kc: {},
      code: {},
      mod: {},
      behaviours: {},
      layer: { 1: { code: 1, description: 'Lower' } }
    }
    return SAMPLE_BINDINGS.map(binding =>
      formatBindingDisplay(binding, previewSources, settings)
    )
  }, [sources, settings])

  const update = patch => onChange({ ...settings, ...patch })

  return (
    <Modal ariaLabelledBy="settings-modal-title" onClose={onClose}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2 id="settings-modal-title">Settings</h2>
          <button type="button" className="btn" onClick={onClose} aria-label="Close settings">
            Close
          </button>
        </div>

        {/* Live keycap preview */}
        <div className={styles['preview-strip']}>
          <span className={styles['preview-label']}>Live Keycap Preview</span>
          <div className={styles['preview-keys']}>
            {previewItems.map((item, idx) => (
              <div key={idx} className={styles['preview-key']}>
                {item.showBehaviorBadge && (
                  <span className={styles['preview-badge']}>{item.behaviorCode}</span>
                )}
                <div className={styles['preview-text']}>
                  {item.primaryLines.map((line, lineIdx) => (
                    <div key={lineIdx}>{line}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Key Display */}
        <section className={styles.section}>
          <h3 className={styles['section-title']}>Key Display</h3>

          <div className={styles.row}>
            <div className={styles['row-info']}>
              <span className={styles['row-title']}>Label Style</span>
              <span className={styles['row-desc']}>
                Show friendly symbols (⏎, ⇧, ⌘) or literal ZMK keycodes (RET, LSHFT, LGUI).
              </span>
            </div>
            <Segmented
              value={settings.displayMode}
              onChange={displayMode => update({ displayMode })}
              options={[
                { id: 'symbols', label: 'Visual Symbols' },
                { id: 'raw', label: 'Raw ZMK Codes' }
              ]}
            />
          </div>

          <div className={`${styles.row} ${isRaw ? styles.muted : ''}`}>
            <div className={styles['row-info']}>
              <span className={styles['row-title']}>Modifier Symbols (OS)</span>
              <span className={styles['row-desc']}>
                Choose how GUI, Alt, and Ctrl modifiers render (⌘/⌥/⌃ on macOS, Win/Alt/Ctrl on Windows).
              </span>
            </div>
            <Segmented
              disabled={isRaw}
              value={settings.platform}
              onChange={platform => update({ platform })}
              options={[
                { id: 'auto', label: 'Auto' },
                { id: 'macos', label: 'macOS' },
                { id: 'windows', label: 'Windows' },
                { id: 'linux', label: 'Linux' }
              ]}
            />
          </div>

          <div className={styles.row}>
            <div className={styles['row-info']}>
              <span className={styles['row-title']}>Behavior Corner Badges</span>
              <span className={styles['row-desc']}>
                Control when top-left badges (&amp;kp, &amp;mt, &amp;lt) are shown on keys and exports.
              </span>
            </div>
            <Segmented
              value={settings.showBehaviorBadges}
              onChange={showBehaviorBadges => update({ showBehaviorBadges })}
              options={[
                { id: 'all', label: 'Show All' },
                { id: 'non-kp', label: 'Hide &kp' },
                { id: 'none', label: 'Hide All' }
              ]}
            />
          </div>

          <label className={`${styles.row} ${isRaw ? styles.muted : ''}`} style={{ cursor: isRaw ? 'not-allowed' : 'pointer' }}>
            <div className={styles['row-info']}>
              <span className={styles['row-title']}>Compact HYPER / MEH Chords</span>
              <span className={styles['row-desc']}>
                Display Ctrl+Shift+Alt+Gui as HYPER(...) and Ctrl+Shift+Alt as MEH(...) without altering saved .keymap code.
              </span>
            </div>
            <input
              type="checkbox"
              className={styles.checkbox}
              disabled={isRaw}
              checked={settings.compactModChords}
              onChange={e => update({ compactModChords: e.target.checked })}
            />
          </label>

          <label className={styles.row} style={{ cursor: 'pointer' }}>
            <div className={styles['row-info']}>
              <span className={styles['row-title']}>Show Layer Names on Layer Keys</span>
              <span className={styles['row-desc']}>
                Display the target layer&apos;s name instead of its index number on &amp;mo, &amp;lt, &amp;to, and &amp;tog keys.
              </span>
            </div>
            <input
              type="checkbox"
              className={styles.checkbox}
              checked={settings.resolveLayerNames}
              onChange={e => update({ resolveLayerNames: e.target.checked })}
            />
          </label>
        </section>

        {/* Appearance */}
        <section className={styles.section}>
          <h3 className={styles['section-title']}>Appearance</h3>
          <div className={styles.row}>
            <div className={styles['row-info']}>
              <span className={styles['row-title']}>Color Theme</span>
              <span className={styles['row-desc']}>
                Match your system preference or force Light / Dark mode for the editor.
              </span>
            </div>
            <Segmented
              value={theme}
              onChange={onThemeChange}
              options={[
                { id: 'system', label: 'System' },
                { id: 'light', label: 'Light' },
                { id: 'dark', label: 'Dark' }
              ]}
            />
          </div>
        </section>

        {/* ZMK Output */}
        <section className={styles.section}>
          <h3 className={styles['section-title']}>ZMK Output</h3>
          <label className={styles.row} style={{ cursor: 'pointer' }}>
            <div className={styles['row-info']}>
              <span className={styles['row-title']}>Use modern display-name property</span>
              <span className={styles['row-desc']}>
                Emit display-name = &quot;...&quot;; in generated .keymap files (uncheck for legacy label = &quot;...&quot;;).
              </span>
            </div>
            <input
              type="checkbox"
              className={styles.checkbox}
              checked={settings.preferDisplayName}
              onChange={e => update({ preferDisplayName: e.target.checked })}
            />
          </label>
        </section>

        <div className={styles.footer}>
          <button
            type="button"
            className="btn"
            onClick={() => onChange({ ...DEFAULT_SETTINGS })}
          >
            Reset to Defaults
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  )
}

SettingsModal.propTypes = {
  settings: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
  theme: PropTypes.string.isRequired,
  onThemeChange: PropTypes.func.isRequired,
  sources: PropTypes.object,
  onClose: PropTypes.func.isRequired
}
