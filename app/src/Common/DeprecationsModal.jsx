import PropTypes from 'prop-types'
import Icon from './Icon'
import Modal from './Modal'

export default function DeprecationsModal ({ warnings, onAutoFix, onClose }) {
  return (
    <Modal ariaLabelledBy="deprecations-title" onClose={onClose}>
      <div style={{ padding: '18px 22px', width: 'min(92vw, 560px)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 id="deprecations-title" style={{ margin: 0, fontSize: '1.1rem' }}>
            ZMK Deprecation &amp; Syntax Warnings ({warnings.length})
          </h2>
          <button type="button" className="btn" onClick={onClose}>Close</button>
        </div>

        {warnings.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            No deprecated ZMK syntax detected in this keymap.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '55vh', overflowY: 'auto' }}>
            {warnings.map(w => (
              <div
                key={w.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  borderLeft: `4px solid ${w.severity === 'error' ? '#d9534f' : '#d29922'}`,
                  backgroundColor: 'var(--bg-page)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <strong style={{ fontSize: '0.92rem' }}>{w.title}</strong>
                  {w.autoFixable && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                      onClick={() => onAutoFix(w.id)}
                    >
                      <Icon name="magic" />
                      <span>Auto-Fix</span>
                    </button>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {w.description}
                </p>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </Modal>
  )
}

DeprecationsModal.propTypes = {
  warnings: PropTypes.array.isRequired,
  onAutoFix: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
}
