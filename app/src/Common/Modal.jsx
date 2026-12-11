import PropTypes from 'prop-types'
import { useEffect, useRef } from 'react'

export default function Modal ({
  children,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  closedBy = 'any'
}) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (!dialog.open) {
      dialog.showModal()
    }

    const handleClose = () => {
      onClose?.()
    }

    dialog.addEventListener('close', handleClose)

    // Progressive enhancement fallback for browsers without `closedby` support (e.g. Safari)
    let cleanupOutside = null
    if (closedBy === 'any' && !('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect()
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
      }
      let pressedOutside = false
      const onPointerDown = (e) => { pressedOutside = isOutside(e) }
      const onPointerUp = (e) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close()
        }
      }
      dialog.addEventListener('pointerdown', onPointerDown)
      dialog.addEventListener('pointerup', onPointerUp)
      cleanupOutside = () => {
        dialog.removeEventListener('pointerdown', onPointerDown)
        dialog.removeEventListener('pointerup', onPointerUp)
      }
    }

    return () => {
      dialog.removeEventListener('close', handleClose)
      cleanupOutside?.()
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [onClose, closedBy])

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      closedby={closedBy}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
    >
      {children}
    </dialog>
  )
}

Modal.propTypes = {
  children: PropTypes.node.isRequired,
  onClose: PropTypes.func,
  ariaLabel: PropTypes.string,
  ariaLabelledBy: PropTypes.string,
  closedBy: PropTypes.oneOf(['any', 'closerequest', 'none'])
}
