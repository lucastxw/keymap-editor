import { createContext } from 'react'
import { DEFAULT_SETTINGS } from './settings'

export const DefinitionsContext = createContext({
  keycodes: [],
  behaviours: []
})

export const SearchContext = createContext({
  getSearchTargets: null
})

export const SettingsContext = createContext(DEFAULT_SETTINGS)
