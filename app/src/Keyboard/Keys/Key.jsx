import cloneDeep from 'lodash/cloneDeep'
import pick from 'lodash/pick'
import PropTypes from 'prop-types'
import { useContext, useState } from 'react'

import { SearchContext, SettingsContext } from '../../providers'
import { getBehaviourParams } from '../../keymap'
import { getKeyStyles } from '../../key-units'
import { shouldShowBehaviorBadge } from '../../zmk/displayFormat'

import KeyParamlist from './KeyParamlist'
import * as keyPropTypes from './keyPropTypes'
import {
  createPromptMessage,
  hydrateTree,
  isSimple,
  isComplex,
  makeIndex
} from './util'
import styles from './styles.module.css'

import Modal from '../../Common/Modal'
import ValuePicker from '../../ValuePicker'

function Key (props) {
  const { getSearchTargets, sources } = useContext(SearchContext)
  const settings = useContext(SettingsContext)
  const { position, rotation, size } = props
  const { label, value, params = [], onUpdate } = props
  const [editing, setEditing] = useState(null)

  const normalized = hydrateTree(value, params, sources)
  const behaviour = normalized.source
  const behaviourParams = getBehaviourParams(params, behaviour)

  const index = makeIndex(normalized)
  const positioningStyle = getKeyStyles(position, size, rotation)

  function handleSelectCode (event) {
    const nextEditing = pick(event, ['target', 'codeIndex', 'code', 'param'])
    nextEditing.targets = getSearchTargets(nextEditing.param, value) || []
    setEditing(nextEditing)
  }

  function handleSelectBehaviour (event) {
    event.stopPropagation()
    setEditing({
      target: event.target,
      targets: getSearchTargets('behaviour', value) || [],
      codeIndex: 0,
      code: value,
      param: 'behaviour'
    })
  }

  function handleSelectValue (source) {
    const { codeIndex } = editing
    const updated = cloneDeep(normalized)
    const updatedIndex = makeIndex(updated)
    const targetCode = updatedIndex[codeIndex]

    if (targetCode) {
      targetCode.value = source.code
      targetCode.params = []
    }
    updatedIndex.forEach(node => {
      delete node.source
    })

    setEditing(null)
    onUpdate(pick(updated, ['value', 'params']))
  }

  const hideBadge = behaviour && !shouldShowBehaviorBadge(behaviour.code, settings)
  const isTransparent = value === '&trans'
  const isNone = value === '&none'

  return (
    <div
      className={styles.key}
      data-label={label}
      data-u={size.u}
      data-h={size.h}
      data-simple={isSimple(normalized)}
      data-long={isComplex(normalized, behaviourParams)}
      data-hide-badge={hideBadge ? 'true' : undefined}
      style={positioningStyle}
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
      {editing && (
        <Modal
          ariaLabel={createPromptMessage(editing.param)}
          onClose={() => setEditing(null)}
        >
          <ValuePicker
            target={editing.target}
            value={editing.code ?? ''}
            param={editing.param}
            choices={editing.targets}
            prompt={createPromptMessage(editing.param)}
            searchKey="code"
            onSelect={handleSelectValue}
            onCancel={() => setEditing(null)}
          />
        </Modal>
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
  onUpdate: PropTypes.func.isRequired
}

export default Key
