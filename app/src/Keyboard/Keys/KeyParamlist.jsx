import get from 'lodash/get'
import PropTypes from 'prop-types'
import { useContext } from 'react'

import * as keyPropTypes from './keyPropTypes'
import KeyValue from './KeyValue'
import styles from './styles.module.css'
import { SettingsContext } from '../../providers'
import { detectModifierChord } from '../../zmk/displayFormat'

function KeyParamlist (props) {
  const { index, params, values, onSelect, root, parentRootIndex } = props
  const settings = useContext(SettingsContext)

  return (
    <span
      className={styles.params}
      data-is-root={!!root}
      data-param-count={params.length}
    >
      {params.map((param, i) => {
        const rootIndex = root ? i : parentRootIndex
        const node = values[i]
        const chordInfo = (settings.displayMode !== 'raw' && settings.compactModChords && node)
          ? detectModifierChord(node)
          : { chord: null, innerNode: node }

        if (chordInfo.chord && chordInfo.innerNode) {
          const inner = chordInfo.innerNode
          return (
            <span key={`param-${i}`} className={styles.param}>
              <span
                className={styles.code}
                title={`Click to edit ${node.value}(...)`}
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
                {chordInfo.chord}
              </span>
              <KeyParamlist
                index={index}
                params={['code']}
                values={[inner]}
                parentRootIndex={rootIndex}
                onSelect={onSelect}
              />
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
  source: keyPropTypes.source,
  onSelect: PropTypes.func.isRequired
}

export default KeyParamlist
