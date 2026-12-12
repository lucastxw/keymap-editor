import PropTypes from 'prop-types'
import { useContext } from 'react'

import { SearchContext, SettingsContext } from '../../providers'
import { getBehaviourParams } from '../../keymap'
import { getKeyStyles } from '../../key-units'
import { formatBindingDisplay } from '../../export/layerRenderer'
import { shouldShowBehaviorBadge } from '../../zmk/displayFormat'

import KeyParamlist from './KeyParamlist'
import * as keyPropTypes from './keyPropTypes'
import {
  getKeySizeTier,
  hydrateTree,
  isSimple,
  isComplex,
  makeIndex
} from './util'
import styles from './styles.module.css'

function Key (props) {
  const { sources } = useContext(SearchContext)
  const settings = useContext(SettingsContext)
  const { position, rotation, size } = props
  const { label, value, params = [], onEdit } = props

  const normalized = hydrateTree(value, params, sources)
  const behaviour = normalized.source
  const behaviourParams = getBehaviourParams(params, behaviour)

  const index = makeIndex(normalized)
  const positioningStyle = getKeyStyles(position, size, rotation)

  function handleKeyClick () {
    onEdit(behaviourParams.length > 0 ? 0 : 'behaviour')
  }

  function handleSelectCode (event) {
    const slot = typeof event.rootIndex === 'number' ? event.rootIndex : 0
    onEdit(slot)
  }

  function handleSelectBehaviour (event) {
    event.stopPropagation()
    onEdit('behaviour')
  }

  const hideBadge = behaviour && !shouldShowBehaviorBadge(behaviour.code, settings)
  const isTransparent = value === '&trans'
  const isNone = value === '&none'
  const display = formatBindingDisplay({ value, params }, sources, settings)
  const sizeTier = getKeySizeTier(display.primaryLines, size.u)

  return (
    <div
      className={styles.key}
      data-label={label}
      data-u={size.u}
      data-h={size.h}
      data-simple={isSimple(normalized)}
      data-long={isComplex(normalized, behaviourParams)}
      data-size-tier={sizeTier}
      data-hide-badge={hideBadge ? 'true' : undefined}
      style={{ ...positioningStyle, cursor: 'pointer' }}
      onClick={handleKeyClick}
    >
      {behaviour ? (
        <span
          className={styles['behaviour-binding']}
          onClick={handleSelectBehaviour}
        >
          {behaviour.code}
        </span>
      ) : null}
      {behaviourParams.length > 0 ? (
        <KeyParamlist
          root={true}
          behaviorCode={value}
          index={index}
          params={behaviourParams}
          values={normalized.params}
          onSelect={handleSelectCode}
        />
      ) : (
        <span className={styles['empty-binding']}>
          {settings.displayMode === 'raw'
            ? value.replace(/^&/, '')
            : isTransparent
              ? '▽'
              : isNone
                ? '—'
                : value.replace(/^&/, '')}
        </span>
      )}
    </div>
  )
}

Key.propTypes = {
  position: PropTypes.shape({
    x: PropTypes.number.isRequired,
    y: PropTypes.number.isRequired
  }),
  rotation: PropTypes.shape({
    a: PropTypes.number,
    x: PropTypes.number,
    y: PropTypes.number
  }),
  size: PropTypes.shape({
    u: PropTypes.number.isRequired,
    h: PropTypes.number.isRequired
  }),
  label: PropTypes.string,
  value: keyPropTypes.value.isRequired,
  params: PropTypes.arrayOf(keyPropTypes.node),
  onEdit: PropTypes.func.isRequired
}

export default Key
