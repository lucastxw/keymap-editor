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
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    let active = true

    const handleClose = () => {
      if (!active || dialog.open) return
      onCloseRef.current?.()
    }

    dialog.addEventListener('close', handleClose)

    if (!dialog.open) {
      dialog.showModal()
    }

    return () => {
      active = false
      dialog.removeEventListener('close', handleClose)
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [])

  // Progressive enhancement fallback for browsers without `closedby` support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || closedBy !== 'any' || 'closedBy' in HTMLDialogElement.prototype) {
      return
    }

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
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close()
      }
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [closedBy])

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
