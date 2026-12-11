import { useContext, useMemo } from 'react'
import PropTypes from 'prop-types'

import * as keyPropTypes from './keyPropTypes'
import styles from './styles.module.css'
import Icon from '../../Common/Icon'
import { SettingsContext } from '../../providers'
import { formatParamValue } from '../../zmk/displayFormat'

function NullKey () {
  return <span>⦸</span>
}

function KeyValue (props) {
  const { param, index, value, source, onSelect } = props
  const settings = useContext(SettingsContext)

  const title = source && `(${source.code}) ${source.description || ''}`.trim()
  const useFaIcon = settings.displayMode !== 'raw' && source?.faIcon
  const icon = useFaIcon && <Icon name={source.faIcon} />
  const text = (source || value !== undefined)
    ? formatParamValue({ value, param, source }, settings)
    : ''

  const handleClick = useMemo(() => function (event) {
    event.stopPropagation()
    onSelect({
      target: event.target,
      codeIndex: index,
      code: value,
      param
    })
  }, [param, value, index, onSelect])

  return (
    <span
      className={styles.code}
      title={title}
      onClick={handleClick}
    >
      {icon || text || <NullKey />}
    </span>
  )
}

KeyValue.propTypes = {
  index: PropTypes.number.isRequired,
  param: keyPropTypes.param.isRequired,
  value: keyPropTypes.value,
  source: keyPropTypes.source,
  onSelect: PropTypes.func.isRequired
}

export default KeyValue
