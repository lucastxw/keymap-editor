import PropTypes from 'prop-types'
import { useState } from 'react'

import Icon from './Icon'
import Modal from './Modal'
import { parseKeymapDts } from '../zmk/parser'

export default function RawCodeModal ({ code, onApplyCode, onClose }) {
  const [draftCode, setDraftCode] = useState(code)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failures
    }
  }

  const handleApply = () => {
    setError(null)
    try {
      const parsed = parseKeymapDts(draftCode)
      onApplyCode(parsed.keymap, draftCode)
      onClose()
    } catch (err) {
      setError(err.message || 'Invalid ZMK .keymap devicetree syntax.')
    }
  }

  return (
    <Modal ariaLabelledBy="raw-code-title" onClose={onClose}>
      <div style={{ padding: '18px 22px', width: 'min(92vw, 760px)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <h2 id="raw-code-title" style={{ margin: 0, fontSize: '1.1rem' }}>
            ZMK Devicetree Code (.keymap)
          </h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn" onClick={handleCopy}>
              <Icon name={copied ? 'check' : 'copy'} />
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
            <button type="button" className="btn" onClick={onClose}>Close</button>
          </div>
        </div>

        <textarea
          aria-label="ZMK Devicetree source"
          value={draftCode}
          onChange={e => setDraftCode(e.target.value)}
          rows={18}
          spellCheck={false}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '12px',
            borderRadius: '8px',
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-page)',
            color: 'var(--text-primary)',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: '0.82rem',
            lineHeight: 1.45,
            resize: 'vertical'
          }}
        />

        {error && (
          <div style={{ color: '#d9534f', fontSize: '0.84rem' }} role="alert">
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={handleApply}>
            Apply Devicetree Changes
          </button>
        </div>
      </div>
    </Modal>
  )
}

RawCodeModal.propTypes = {
  code: PropTypes.string.isRequired,
  onApplyCode: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
}
