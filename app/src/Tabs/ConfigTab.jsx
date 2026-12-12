import PropTypes from 'prop-types'
import { useMemo, useState } from 'react'

import Icon from '../Common/Icon'
import MiniKeyboardMap from '../Keyboard/KeyEditor/MiniKeyboardMap'
import {
  COMMON_KCONFIG_OPTIONS,
  generateWakeupOverlaySnippet,
  parseKconfig,
  parseWestYml,
  setKconfigOption
} from '../zmk/configFiles'
import { checkStudioReadiness } from '../zmk/studioClient'
import styles from './Tabs.module.css'

export default function ConfigTab ({
  layout,
  keymap,
  confText,
  allConfFiles = [],
  buildYamlText = '',
  kconfigDefconfigText = '',
  overlayText = '',
  rawDts = '',
  onUpdateConf,
  westText,
  onDownloadConf
}) {
  const [wakeupKeys, setWakeupKeys] = useState([0])
  const [copiedWakeup, setCopiedWakeup] = useState(false)

  const kconfigValues = useMemo(() => parseKconfig(confText), [confText])
  const westProjects = useMemo(() => parseWestYml(westText), [westText])
  const readiness = useMemo(() => checkStudioReadiness({
    keymap,
    confText,
    allConfFiles,
    buildYamlText,
    kconfigDefconfigText,
    overlayText,
    rawDts
  }), [keymap, confText, allConfFiles, buildYamlText, kconfigDefconfigText, overlayText, rawDts])
  const wakeupSnippet = useMemo(() => generateWakeupOverlaySnippet(wakeupKeys), [wakeupKeys])

  const handleToggleKconfig = (key, checked) => {
    onUpdateConf(setKconfigOption(confText, key, checked))
  }

  const handleIntKconfig = (key, rawVal) => {
    onUpdateConf(setKconfigOption(confText, key, rawVal === '' ? '' : Number(rawVal)))
  }

  const handleCopyWakeup = async () => {
    try {
      await navigator.clipboard.writeText(wakeupSnippet)
      setCopiedWakeup(true)
      setTimeout(() => setCopiedWakeup(false), 1800)
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className={styles['tab-page']}>
      {/* ZMK Studio Readiness */}
      <div className={styles.card}>
        <div className={styles['card-header']}>
          <h2 className={styles['card-title']}>
            <Icon name="plug" />
            <span>ZMK Studio Readiness &amp; Launcher</span>
          </h2>
          <a
            href="https://zmk.studio/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            <Icon name="external-link-alt" />
            <span>Open zmk.studio</span>
          </a>
        </div>
        <div className={styles['meta-row']}>
          <span className={styles.pill}>
            Studio reserved slots: {readiness.reservedCount}
          </span>
          {(readiness.checks || []).map(chk => (
            <span
              key={chk.id}
              className={styles.pill}
              title={chk.detail}
              style={{
                border: '1px solid var(--border-subtle)',
                color: chk.status === 'pass' ? '#2ea043' : chk.status === 'warn' ? '#d29922' : 'var(--text-muted)'
              }}
            >
              {chk.status === 'pass' ? '✓' : chk.status === 'warn' ? '⚠' : 'ℹ'} {chk.label}
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          {(readiness.checks || []).map(chk => (
            <div key={chk.id}>
              <strong>{chk.label}:</strong> {chk.detail}
            </div>
          ))}
        </div>
      </div>

      {/* Kconfig (*.conf) Editor */}
      <div className={styles.card}>
        <div className={styles['card-header']}>
          <div>
            <h2 className={styles['card-title']}>Firmware Config (*.conf)</h2>
            <p className={styles['tab-subtitle']}>
              Toggle common ZMK Kconfig options for sleep, BLE power, Studio, Pointing, RGB, and Display.
            </p>
          </div>
          <button type="button" className="btn" onClick={onDownloadConf}>
            <Icon name="download" />
            <span>Download .conf</span>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '10px' }}>
          {COMMON_KCONFIG_OPTIONS.map(opt => (
            <div
              key={opt.key}
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-page)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <strong style={{ fontSize: '0.85rem' }}>{opt.label}</strong>
                {opt.type === 'bool' ? (
                  <input
                    type="checkbox"
                    aria-label={opt.label}
                    checked={Boolean(kconfigValues[opt.key])}
                    onChange={e => handleToggleKconfig(opt.key, e.target.checked)}
                  />
                ) : (
                  <input
                    type="number"
                    aria-label={opt.label}
                    placeholder={opt.placeholder || ''}
                    className={styles['field-input']}
                    style={{ width: '100px' }}
                    value={kconfigValues[opt.key] ?? ''}
                    onChange={e => handleIntKconfig(opt.key, e.target.value)}
                  />
                )}
              </div>
              <code style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{opt.key}</code>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{opt.description}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Soft-Off Wakeup Source Generator */}
      <div className={styles.card}>
        <div className={styles['card-header']}>
          <div>
            <h2 className={styles['card-title']}>Soft-Off Wakeup Source (&amp;soft_off)</h2>
            <p className={styles['tab-subtitle']}>
              Select wakeup key positions on the mini-map to generate a <code>zmk,kscan-wakeup-source</code> overlay snippet.
            </p>
          </div>
          <button type="button" className="btn" onClick={handleCopyWakeup}>
            <Icon name={copiedWakeup ? 'check' : 'copy'} />
            <span>{copiedWakeup ? 'Copied!' : 'Copy Snippet'}</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
          <div style={{ padding: '8px', backgroundColor: 'var(--bg-page)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <MiniKeyboardMap
              layout={layout}
              selectedIndices={wakeupKeys}
              interactive
              onToggleKey={idx => setWakeupKeys(prev =>
                prev.includes(idx) ? prev.filter(k => k !== idx) : [...prev, idx].sort((a, b) => a - b)
              )}
              height={88}
            />
          </div>
          <pre style={{ margin: 0, flex: '1 1 280px', padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-subtle)', fontSize: '0.76rem', overflowX: 'auto' }}>
            {wakeupSnippet}
          </pre>
        </div>
      </div>

      {/* West Modules (west.yml) */}
      <div className={styles.card}>
        <h2 className={styles['card-title']}>West Modules (config/west.yml)</h2>
        {westProjects.length === 0 ? (
          <p className={styles['tab-subtitle']}>
            No <code>west.yml</code> loaded. Load a GitHub repository or Local Folder to inspect external ZMK modules.
          </p>
        ) : (
          <div className={styles['table-wrap']}>
            <table className={styles['data-table']}>
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Remote</th>
                  <th>Revision</th>
                </tr>
              </thead>
              <tbody>
                {westProjects.map((proj, idx) => (
                  <tr key={idx}>
                    <td><strong>{proj.name}</strong></td>
                    <td><code>{proj.remote || 'default'}</code></td>
                    <td><code>{proj.revision || 'main'}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

ConfigTab.propTypes = {
  layout: PropTypes.array.isRequired,
  keymap: PropTypes.object.isRequired,
  confText: PropTypes.string,
  allConfFiles: PropTypes.array,
  buildYamlText: PropTypes.string,
  kconfigDefconfigText: PropTypes.string,
  overlayText: PropTypes.string,
  rawDts: PropTypes.string,
  onUpdateConf: PropTypes.func.isRequired,
  westText: PropTypes.string,
  onDownloadConf: PropTypes.func.isRequired
}
