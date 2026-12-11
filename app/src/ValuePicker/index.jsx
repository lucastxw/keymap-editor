import fuzzysort from 'fuzzysort'
import PropTypes from 'prop-types'
import { useCallback, useMemo, useRef, useState } from 'react'

import style from './style.module.css'

const cycle = (array, index, step = 1) => {
  const next = (index + step) % array.length
  return next < 0 ? array.length + next : next
}

function scrollIntoViewIfNeeded (element, alignToTop) {
  if (!element || !element.offsetParent) return
  const scroll = element.offsetParent.scrollTop
  const height = element.offsetParent.offsetHeight
  const top = element.offsetTop
  const bottom = top + element.scrollHeight

  if (top < scroll || bottom > scroll + height) {
    element.scrollIntoView(alignToTop)
  }
}

function ValuePicker (props) {
  const {
    value = '',
    prompt,
    choices,
    searchKey,
    searchThreshold,
    showAllThreshold,
    onCancel,
    onSelect
  } = props

  const listRef = useRef(null)

  const [query, setQuery] = useState(null)
  const [highlighted, setHighlighted] = useState(null)
  const [showAll, setShowAll] = useState(false)

  const results = useMemo(() => {
    const options = { key: searchKey, limit: 30 }
    const filtered = query ? fuzzysort.go(query, choices, options) : []

    if (showAll || searchThreshold >= choices.length) {
      return choices
    } else if (!query) {
      return choices.slice(0, searchThreshold)
    }

    return filtered.map(result => ({
      ...result.obj,
      search: result
    }))
  }, [query, choices, searchKey, showAll, searchThreshold])

  const enableShowAllButton = useMemo(() => {
    return (
      !showAll &&
      choices.length > searchThreshold &&
      choices.length <= showAllThreshold
    )
  }, [showAll, choices, searchThreshold, showAllThreshold])

  const handleClickResult = useCallback(result => {
    onSelect(result)
  }, [onSelect])

  const handleSelectActive = useCallback(() => {
    if (results.length > 0 && highlighted !== null) {
      handleClickResult(results[highlighted])
    }
  }, [results, highlighted, handleClickResult])

  const setHighlightPosition = useCallback((initial, offset) => {
    if (results.length === 0) {
      setHighlighted(null)
      return
    }
    if (offset === undefined) {
      setHighlighted(initial)
      return
    }

    const next = highlighted !== null
      ? cycle(results, highlighted, offset)
      : initial

    const selector = `li[data-result-index="${next}"]`
    const element = listRef.current?.querySelector(selector)

    scrollIntoViewIfNeeded(element, false)
    setHighlighted(next)
  }, [results, highlighted])

  const handleHighlightNext = useCallback(() => {
    setHighlightPosition(0, 1)
  }, [setHighlightPosition])

  const handleHighlightPrev = useCallback(() => {
    setHighlightPosition(results.length - 1, -1)
  }, [setHighlightPosition, results])

  const handleKeyDown = useCallback(event => {
    const mapping = {
      ArrowDown: handleHighlightNext,
      ArrowUp: handleHighlightPrev,
      Enter: handleSelectActive,
      Escape: onCancel
    }

    const action = mapping[event.key]
    if (action) {
      event.preventDefault()
      event.stopPropagation()
      action()
    }
  }, [handleHighlightNext, handleHighlightPrev, handleSelectActive, onCancel])

  const focusSearch = useCallback(node => {
    if (node) {
      node.focus()
      node.select()
    }
  }, [])

  return (
    <div className={style.dialog} onKeyDown={handleKeyDown}>
      <div className={style.header}>
        <p>{prompt}</p>
        <button
          type="button"
          className={style['close-btn']}
          aria-label="Close picker"
          onClick={onCancel}
        >
          ×
        </button>
      </div>
      {choices.length > searchThreshold && (
        <input
          ref={focusSearch}
          type="text"
          aria-label={prompt}
          placeholder="Search..."
          value={query !== null ? query : String(value ?? '')}
          onChange={e => setQuery(e.target.value)}
        />
      )}
      <ul className={style.results} ref={listRef}>
        {results.map((result, i) => (
          <li
            key={`result-${i}`}
            className={highlighted === i ? style.highlighted : ''}
            title={result.description}
            data-result-index={i}
            onClick={() => handleClickResult(result)}
            onMouseOver={() => setHighlightPosition(i)}
          >
            {result.search ? (
              <span
                dangerouslySetInnerHTML={{
                  __html: fuzzysort.highlight(result.search)
                }}
              />
            ) : (
              <span>{result[searchKey]}</span>
            )}
            {result.description && (
              <span className={style.desc}>{result.description}</span>
            )}
          </li>
        ))}
      </ul>
      {choices.length > searchThreshold && (
        <div className={style['choices-counter']}>
          <span>Total choices: {choices.length}.</span>
          {enableShowAllButton && (
            <button type="button" onClick={() => setShowAll(true)}>
              Show all
            </button>
          )}
        </div>
      )}
    </div>
  )
}

ValuePicker.propTypes = {
  target: PropTypes.object,
  choices: PropTypes.array.isRequired,
  param: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.object
  ]).isRequired,
  value: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.number
  ]),
  prompt: PropTypes.string.isRequired,
  searchKey: PropTypes.string.isRequired,
  searchThreshold: PropTypes.number,
  showAllThreshold: PropTypes.number,
  onCancel: PropTypes.func.isRequired,
  onSelect: PropTypes.func.isRequired
}

ValuePicker.defaultProps = {
  value: '',
  searchThreshold: 10,
  showAllThreshold: 80
}

export default ValuePicker
