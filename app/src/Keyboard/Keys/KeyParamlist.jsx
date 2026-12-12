import get from 'lodash/get'
import PropTypes from 'prop-types'
import { useContext } from 'react'

import * as keyPropTypes from './keyPropTypes'
import KeyValue from './KeyValue'
import styles from './styles.module.css'
import Icon from '../../Common/Icon'
import { SettingsContext } from '../../providers'
import {
  detectModifierChord,
  formatHydratedNode,
  formatModifierPrefix,
  formatParamValue,
  isHoldTapBehavior,
  unwrapModifierChain
} from '../../zmk/displayFormat'

function KeyParamlist (props) {
  const { index, params, values, onSelect, root, parentRootIndex, behaviorCode } = props
  const settings = useContext(SettingsContext)
  const isHoldTap = Boolean(root && isHoldTapBehavior(behaviorCode, params.length))

  return (
    <span
      className={styles.params}
      data-is-root={!!root}
      data-param-count={params.length}
      data-hold-tap={isHoldTap ? 'true' : undefined}
    >
      {params.map((param, i) => {
        const rootIndex = root ? i : parentRootIndex
        const slotRole = isHoldTap ? (i === 0 ? 'hold' : 'tap') : undefined
        const node = values[i]
        const { modNodes, innerNode } = node ? unwrapModifierChain(node) : { modNodes: [], innerNode: node }

        if (modNodes.length > 0 && innerNode) {
          const isRaw = settings.displayMode === 'raw'
          const chordInfo = (!isRaw && settings.compactModChords)
            ? detectModifierChord(node)
            : { chord: null, innerNode }
          const displayInner = chordInfo.chord ? chordInfo.innerNode : innerNode
          const prefix = chordInfo.chord || formatModifierPrefix(modNodes, settings)
          const useFaIcon = !isRaw && displayInner?.source?.faIcon
          const baseDisplay = useFaIcon
            ? <Icon name={displayInner.source.faIcon} />
            : formatParamValue({ value: displayInner?.value, param: 'code', source: displayInner?.source }, settings)
          const rolePrefix = slotRole === 'hold' ? 'Hold: ' : slotRole === 'tap' ? 'Tap: ' : ''

          return (
            <span key={`param-${i}`} className={styles.param}>
              <span
                className={styles.code}
                data-role={slotRole || undefined}
                title={`${rolePrefix}${node.source?.description || `Click to edit ${node.value}(...)`}`}
                onClick={event => {
                  event.stopPropagation()
                  onSelect({
                    target: event.target,
                    codeIndex: index.indexOf(node),
                    code: node.value,
                    param,
                    rootIndex
                  })
                }}
              >
                {isRaw ? (
                  formatHydratedNode(node, param, settings)
                ) : (root && params.length === 1) ? (
                  <span className={styles['mod-combo']}>
                    <span className={styles['mod-prefix']}>{prefix}</span>
                    <span className={styles['mod-base']}>{baseDisplay}</span>
                  </span>
                ) : (
                  <span className={styles['mod-combo-inline']}>
                    <span className={styles['mod-prefix']}>{prefix}</span>
                    <span className={styles['mod-base']}>{baseDisplay}</span>
                  </span>
                )}
              </span>
            </span>
          )
        }

        return (
          <span key={`param-${i}`} className={styles.param}>
            <KeyValue
              index={index.indexOf(node)}
              param={param}
              value={get(node, 'value')}
              source={get(node, 'source')}
              role={slotRole}
              onSelect={evt => onSelect({ ...evt, rootIndex })}
            />
            {get(node, 'source.params.length') > 0 ? (
              <KeyParamlist
                index={index}
                params={get(node, 'source.params')}
                values={get(node, 'params')}
                parentRootIndex={rootIndex}
                onSelect={onSelect}
              />
            ) : null}
          </span>
        )
      })}
    </span>
  )
}

KeyParamlist.propTypes = {
  index: keyPropTypes.index.isRequired,
  params: PropTypes.arrayOf(keyPropTypes.param).isRequired,
  values: PropTypes.arrayOf(keyPropTypes.node).isRequired,
  behaviorCode: PropTypes.string,
  source: keyPropTypes.source,
  onSelect: PropTypes.func.isRequired
}

export default KeyParamlist
