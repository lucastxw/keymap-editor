import get from 'lodash/get'
import keyBy from 'lodash/keyBy'

import { getBehaviourParams } from '../../keymap'

export function makeIndex (tree) {
  const index = []
  ;(function traverse (node) {
    const params = node.params || []
    index.push(node)
    params.forEach(traverse)
  })(tree)

  return index
}

export function isSimple (normalized) {
  const [first] = normalized.params
  const symbol = get(first, 'source.symbol', get(first, 'source.code', ''))
  const shortSymbol = String(symbol).length === 1
  const singleParam = normalized.params.length === 1
  return singleParam && shortSymbol
}

export function isComplex (normalized, behaviourParams) {
  const [first] = normalized.params
  const symbol = get(first, 'source.symbol', get(first, 'value', ''))
  const isLongSymbol = String(symbol).length > 4
  const isMultiParam = behaviourParams.length > 1
  const isNestedParam = get(first, 'params', []).length > 0

  return isLongSymbol || isMultiParam || isNestedParam
}

export function createPromptMessage (param) {
  const promptMapping = {
    layer: 'Select layer',
    mod: 'Select modifier',
    behaviour: 'Select behaviour',
    command: 'Select command',
    keycode: 'Select key code'
  }

  if (param && param.name) {
    return `Select ${param.name}`
  }

  return promptMapping[param] || promptMapping.keycode
}

export function hydrateTree (value, params = [], sources) {
  const bind = value
  const behaviour = get(sources, ['behaviours', bind]) || {
    code: bind,
    name: bind,
    params: params.map(() => 'raw'),
    commands: []
  }
  const behaviourParams = getBehaviourParams(params, behaviour)
  const commands = keyBy(behaviour.commands, 'code')

  function getSourceValue (val, as) {
    if (as === 'command') return commands[val] || (val !== undefined ? { code: val } : undefined)
    if (as === 'raw' || (as && as.enum)) return val !== undefined ? { code: val } : undefined
    return sources?.[as]?.[val] || (val !== undefined ? { code: val } : undefined)
  }

  function hydrateNode (node, as) {
    if (!node) {
      return { value: undefined, params: [] }
    }
    const { value: nodeVal, params: nodeParams = [] } = node
    const source = getSourceValue(nodeVal, as)

    return {
      value: nodeVal,
      source,
      params: get(source, 'params', []).map((childAs, i) =>
        hydrateNode(nodeParams[i], childAs)
      )
    }
  }

  return {
    value,
    source: behaviour,
    params: behaviourParams.map((as, i) =>
      hydrateNode(params[i], as)
    )
  }
}

/**
 * Determine responsive font-size tier based on actual rendered label length and key width.
 * @param {string[]} displayLines
 * @param {number} [sizeU=1]
 * @returns {'xl'|'lg'|'md'|'sm'|'multi'}
 */
export function getKeySizeTier (displayLines = [], sizeU = 1) {
  if (displayLines.length > 1) return 'multi'
  const text = displayLines[0] || ''
  const effectiveLen = text.length / Math.max(1, sizeU || 1)
  if (effectiveLen <= 1.5) return 'xl'
  if (effectiveLen <= 3.2) return 'lg'
  if (effectiveLen <= 5.2) return 'md'
  return 'sm'
}
