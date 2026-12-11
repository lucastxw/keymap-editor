import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'

import Modal from './Modal'
import Spinner from './Spinner'

function Loader (props) {
  const { load, delay, children } = props
  const [loaded, setLoaded] = useState(false)
  const [delayed, setDelayed] = useState(false)

  useEffect(() => {
    if (!load) return

    let cancelled = false
    setLoaded(false)
    setDelayed(false)

    const timeout = setTimeout(() => {
      if (!cancelled) {
        setDelayed(true)
      }
    }, delay)

    load().then(() => {
      if (!cancelled) {
        clearTimeout(timeout)
        setLoaded(true)
      }
    })

    return () => {
      cancelled = true
      clearTimeout(timeout)
    }
  }, [load, delay])

  if (loaded) {
    return children
  } else if (!delayed) {
    return null
  }

  return (
    <Modal ariaLabel="Loading editor definitions" closedBy="none">
      <div style={{ padding: '24px 32px' }}>
        <Spinner>
          <p>Loading ZMK definitions...</p>
        </Spinner>
      </div>
    </Modal>
  )
}

Loader.propTypes = {
  load: PropTypes.func.isRequired,
  delay: PropTypes.number,
  children: PropTypes.node
}

Loader.defaultProps = {
  delay: 200
}

export default Loader
