export const MODIFIER_DEFS = [
  { code: 'LC', label: 'L-Ctrl', side: 'left' },
  { code: 'LS', label: 'L-Shift', side: 'left' },
  { code: 'LA', label: 'L-Alt', side: 'left' },
  { code: 'LG', label: 'L-Gui', side: 'left' },
  { code: 'RC', label: 'R-Ctrl', side: 'right' },
  { code: 'RS', label: 'R-Shift', side: 'right' },
  { code: 'RA', label: 'R-Alt', side: 'right' },
  { code: 'RG', label: 'R-Gui', side: 'right' }
]

export const MODIFIER_ORDER = MODIFIER_DEFS.map(m => m.code)
const MODIFIER_CODE_SET = new Set(MODIFIER_ORDER)

export const HYPER_MODS = ['LC', 'LS', 'LA', 'LG']
export const MEH_MODS = ['LC', 'LS', 'LA']

/**
 * Unwrap nested modifier function nodes (LC, LS, LA, LG, RC, RS, RA, RG)
 * into `{ mods, baseNode }`.
 * @param {{ value: any, params?: Array }} paramNode
 * @returns {{ mods: string[], baseNode: { value: any, params: Array } }}
 */
export function unwrapModifiers (paramNode) {
  if (!paramNode) {
    return { mods: [], baseNode: { value: '', params: [] } }
  }

  const mods = []
  let current = paramNode

  while (
    current &&
    typeof current.value === 'string' &&
    MODIFIER_CODE_SET.has(current.value) &&
    Array.isArray(current.params) &&
    current.params.length === 1
  ) {
    if (!mods.includes(current.value)) {
      mods.push(current.value)
    }
    current = current.params[0]
  }

  return {
    mods,
    baseNode: {
      value: current?.value ?? '',
      params: current?.params || []
    }
  }
}

/**
 * Wrap a base keycode node with the given modifier function codes in canonical order.
 * @param {{ value: any, params?: Array }} baseNode
 * @param {string[]} activeMods
 * @returns {{ value: any, params: Array }}
 */
export function wrapWithModifiers (baseNode, activeMods) {
  const normalizedBase = {
    value: baseNode?.value ?? '',
    params: baseNode?.params || []
  }

  const ordered = MODIFIER_ORDER.filter(code => activeMods.includes(code))
  return ordered.reduceRight(
    (inner, modCode) => ({ value: modCode, params: [inner] }),
    normalizedBase
  )
}

/**
 * Return human-friendly role (`HOLD` / `TAP`) and title for a behavior parameter slot.
 */
export function getParameterMeta (behaviourCode, param, paramIndex, totalParams = 0) {
  if (behaviourCode === '&lt') {
    if (paramIndex === 0) return { role: 'HOLD', title: 'Layer' }
    if (paramIndex === 1) return { role: 'TAP', title: 'Key Code' }
  }
  if (behaviourCode === '&mt') {
    if (paramIndex === 0) return { role: 'HOLD', title: 'Modifier' }
    if (paramIndex === 1) return { role: 'TAP', title: 'Key Code' }
  }

  const holdTapRole = (totalParams === 2 && behaviourCode !== '&inc_dec_kp')
    ? (paramIndex === 0 ? 'HOLD' : 'TAP')
    : null

  if (param === 'layer') return { role: holdTapRole, title: 'Target Layer' }
  if (param === 'code') return { role: holdTapRole, title: 'Key Code' }
  if (param === 'mod') return { role: holdTapRole, title: 'Modifier' }
  if (param === 'command') return { role: holdTapRole, title: 'Command' }
  if (param && typeof param === 'object' && param.name) {
    return { role: holdTapRole, title: param.name }
  }
  return { role: holdTapRole, title: `Parameter ${paramIndex + 1}` }
}

/**
 * Build a clean draft binding when switching behaviors, preserving compatible parameters
 * (e.g. preserving the keycode when switching `&kp A` -> `&lt 0 A` or `&mt LSHFT A`).
 */
export function buildDefaultBindingForBehavior (behaviourCode, previousBinding, behavioursByCode) {
  const nextBehaviour = behavioursByCode?.[behaviourCode]
  const paramTypes = nextBehaviour?.params || []

  if (paramTypes.length === 0) {
    return { value: behaviourCode, params: [] }
  }

  const prevParams = previousBinding?.params || []
  const prevCodeParam = prevParams.find((_, idx) => {
    const prevBeh = behavioursByCode?.[previousBinding?.value]
    return prevBeh?.params?.[idx] === 'code'
  }) || prevParams[prevParams.length - 1]

  const defaultCommand = nextBehaviour?.commands?.[0]

  const nextParams = paramTypes.map(type => {
    if (type === 'code') {
      return prevCodeParam ? { ...prevCodeParam } : { value: 'A', params: [] }
    }
    if (type === 'layer') {
      return { value: '0', params: [] }
    }
    if (type === 'mod') {
      return { value: 'LSHFT', params: [] }
    }
    if (type === 'command') {
      return { value: defaultCommand?.code || '', params: [] }
    }
    return { value: '', params: [] }
  })

  if (paramTypes[0] === 'command' && defaultCommand?.additionalParams?.length) {
    for (const extra of defaultCommand.additionalParams) {
      nextParams.push({
        value: extra.enum?.[0] !== undefined ? String(extra.enum[0]) : '0',
        params: []
      })
    }
  }

  return { value: behaviourCode, params: nextParams }
}
