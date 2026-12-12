import PropTypes from 'prop-types'
import { useMemo, useState } from 'react'

import Modal from './Modal'
import Spinner from './Spinner'

function computeSimpleDiff (beforeText, afterText) {
  const beforeLines = String(beforeText || '').split('\n')
  const afterLines = String(afterText || '').split('\n')
  const max = Math.max(beforeLines.length, afterLines.length)
  const diff = []

  for (let i = 0; i < max; i++) {
    const a = beforeLines[i]
    const b = afterLines[i]
    if (a === b) continue
    if (a !== undefined) diff.push({ type: 'del', line: i + 1, text: a })
    if (b !== undefined) diff.push({ type: 'add', line: i + 1, text: b })
  }
  return diff.slice(0, 120)
}

export default function CommitModal ({ repo, branch, filePath, beforeContent, afterContent, saving, onConfirm, onClose }) {
  const [message, setMessage] = useState('Update keymap via ZMK Keymap Editor')
  const diffLines = useMemo(
    () => computeSimpleDiff(beforeContent, afterContent),
    [beforeContent, afterContent]
  )

  return (
    <Modal ariaLabelledBy="commit-modal-title" onClose={onClose}>
      <form
        style={{ padding: '18px 22px', width: 'min(92vw, 680px)', display: 'flex', flexDirection: 'column', gap: '12px' }}
        onSubmit={e => {
          e.preventDefault()
          onConfirm(message.trim() || 'Update keymap via ZMK Keymap Editor')
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 id="commit-modal-title" style={{ margin: 0, fontSize: '1.1rem' }}>
            Commit Changes to GitHub
          </h2>
          <button type="button" className="btn" onClick={onClose}>Close</button>
        </div>

        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          Target: <code>{repo}</code> ({branch}) — <code>{filePath}</code>
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.84rem', fontWeight: 600 }}>
          Commit Message
          <input
            type="text"
            required
            value={message}
            onChange={e => setMessage(e.target.value)}
            style={{
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
              fontFamily: 'inherit'
            }}
          />
        </label>

        <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
          Changed Lines Preview ({diffLines.length === 0 ? 'no line changes' : `${diffLines.length} diff entries`})
        </div>
        <pre
          style={{
            margin: 0,
            padding: '10px',
            maxHeight: '240px',
            overflow: 'auto',
            borderRadius: '8px',
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-page)',
            fontSize: '0.76rem',
            lineHeight: 1.4
          }}
        >
          {diffLines.length === 0 ? (
            <span style={{ color: 'var(--text-muted)' }}>No textual differences detected.</span>
          ) : (
            diffLines.map((d, idx) => (
              <div
                key={idx}
                style={{
                  color: d.type === 'add' ? '#3fb950' : '#f85149',
                  backgroundColor: d.type === 'add' ? 'rgba(63, 185, 80, 0.1)' : 'rgba(248, 81, 73, 0.1)',
                  padding: '0 4px'
                }}
              >
                {d.type === 'add' ? '+' : '-'} L{d.line}: {d.text}
              </div>
            ))
          )}
        </pre>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Committing…' : 'Commit & Push'}
            {saving && <Spinner />}
          </button>
        </div>
      </form>
    </Modal>
  )
}

CommitModal.propTypes = {
  repo: PropTypes.string.isRequired,
  branch: PropTypes.string.isRequired,
  filePath: PropTypes.string.isRequired,
  beforeContent: PropTypes.string,
  afterContent: PropTypes.string.isRequired,
  saving: PropTypes.bool,
  onConfirm: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
}
