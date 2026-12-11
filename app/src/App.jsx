import '@fortawesome/fontawesome-free/css/all.css'
import filter from 'lodash/filter'
import keyBy from 'lodash/keyBy'
import { useCallback, useEffect, useMemo, useState } from 'react'

import * as config from './config'
import './App.css'
import { DefinitionsContext, SettingsContext } from './providers'
import { loadSettings, saveSettings } from './settings'
import { loadKeycodes } from './keycodes'
import { loadBehaviours } from './api'
import KeyboardPicker from './Pickers/KeyboardPicker'
import Spinner from './Common/Spinner'
import Keyboard from './Keyboard/Keyboard'
import GitHubLink from './GitHubLink'
import Loader from './Common/Loader'
import github from './Pickers/Github/api'
import Icon from './Common/Icon'
import ExportModal from './export/ExportModal'
import SettingsModal from './Settings/SettingsModal'
import BuildStatusBadge from './Pickers/BuildStatusBadge'
import { generateKeymapDts, generateKeymapJson } from './zmk/generator'
import { commitKeymapToRepo } from './zmk/githubAuth'

const THEME_STORAGE_KEY = 'keymap_editor_theme'

function App () {
  const [definitions, setDefinitions] = useState(null)
  const [source, setSource] = useState(null)
  const [sourceOther, setSourceOther] = useState(null)
  const [layout, setLayout] = useState(null)
  const [keymap, setKeymap] = useState(null)
  const [editingKeymap, setEditingKeymap] = useState(null)
  const [activeLayer, setActiveLayer] = useState(0)
  const [saving, setSaving] = useState(false)
  const [commitStatus, setCommitStatus] = useState(null)
  const [commitCount, setCommitCount] = useState(0)
  const [copied, setCopied] = useState(false)
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)
  const [settings, setSettings] = useState(() => loadSettings())
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_STORAGE_KEY) || 'system')

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    if (theme === 'system') {
      document.documentElement.removeAttribute('data-theme')
    } else {
      document.documentElement.setAttribute('data-theme', theme)
    }
  }, [theme])

  const activeKeymap = editingKeymap || keymap

  const handleCompile = useCallback(() => {
    fetch(`${config.apiBaseUrl}/keymap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activeKeymap)
    })
  }, [activeKeymap])

  const handleCommitChanges = useCallback(async () => {
    if (source === 'github-auth' && sourceOther?.githubToken && sourceOther?.repo && sourceOther?.branch) {
      setSaving(true)
      setCommitStatus(null)
      try {
        const isJson = sourceOther.fileName?.endsWith('.json')
        const content = isJson
          ? generateKeymapJson(layout, editingKeymap)
          : generateKeymapDts(layout, editingKeymap, sourceOther.rawDts, {
            preferDisplayName: settings.preferDisplayName
          })

        await commitKeymapToRepo({
          repo: sourceOther.repo,
          branch: sourceOther.branch,
          filePath: sourceOther.filePath,
          content,
          token: sourceOther.githubToken
        })
        setKeymap(editingKeymap)
        setEditingKeymap(null)
        if (!isJson) {
          setSourceOther(prev => ({ ...prev, rawDts: content }))
        }
        setCommitStatus({ type: 'success', text: `Committed changes to ${sourceOther.repo} (${sourceOther.branch}).` })
        setCommitCount(c => c + 1)
      } catch (err) {
        setCommitStatus({
          type: 'error',
          text: err.response?.data?.message || err.message || 'Failed to commit changes.'
        })
      } finally {
        setSaving(false)
      }
      return
    }

    if (!sourceOther?.github) return
    const { repository, branch } = sourceOther.github

    setSaving(true)
    try {
      await github.commitChanges(repository, branch, layout, editingKeymap)
      setKeymap(editingKeymap)
      setEditingKeymap(null)
    } finally {
      setSaving(false)
    }
  }, [source, layout, editingKeymap, sourceOther])

  const handleKeyboardSelected = useCallback(event => {
    if (!event || typeof event !== 'object') return
    const { source: nextSource, layout: nextLayout, keymap: nextKeymap, ...other } = event

    setSource(nextSource)
    setSourceOther(other)
    setLayout(nextLayout)
    setKeymap(nextKeymap)
    setEditingKeymap(null)
    setCommitStatus(null)
    setActiveLayer(0)
  }, [])

  const initialize = useCallback(async () => {
    const [keycodes, behaviours] = await Promise.all([
      loadKeycodes(),
      loadBehaviours()
    ])

    keycodes.indexed = keyBy(keycodes, 'code')
    behaviours.indexed = keyBy(behaviours, 'code')

    setDefinitions({ keycodes, behaviours })
  }, [])

  const handleUpdateKeymap = useCallback(updated => {
    setEditingKeymap(updated)
  }, [])

  const handleDownloadKeymap = useCallback(() => {
    if (!layout || !activeKeymap) return
    const dts = generateKeymapDts(layout, activeKeymap, sourceOther?.rawDts, {
      preferDisplayName: settings.preferDisplayName
    })
    const blob = new Blob([dts], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = sourceOther?.fileName || 'keymap.keymap'
    link.click()
    URL.revokeObjectURL(url)
  }, [layout, activeKeymap, sourceOther, settings.preferDisplayName])

  const handleCopyKeymap = useCallback(async () => {
    if (!layout || !activeKeymap) return
    const dts = generateKeymapDts(layout, activeKeymap, sourceOther?.rawDts, {
      preferDisplayName: settings.preferDisplayName
    })
    await navigator.clipboard.writeText(dts)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }, [layout, activeKeymap, sourceOther, settings.preferDisplayName])

  const exportSources = useMemo(() => {
    if (!definitions || !activeKeymap) return null
    const custom = Object.values(activeKeymap.customBehaviors || {})
    const allBehaviours = custom.length
      ? [...definitions.behaviours, ...custom]
      : definitions.behaviours
    const availableLayers = (activeKeymap.layers || []).map((_, i) => ({
      code: i,
      description: activeKeymap.layer_names[i] || `Layer ${i}`
    }))

    return {
      kc: definitions.keycodes.indexed,
      code: definitions.keycodes.indexed,
      mod: keyBy(filter(definitions.keycodes, 'isModifier'), 'code'),
      behaviours: keyBy(allBehaviours, 'code'),
      layer: keyBy(availableLayers, 'code')
    }
  }, [definitions, activeKeymap])

  const cycleTheme = useCallback(() => {
    setTheme(prev => (prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'))
  }, [])

  const handleCloseExportModal = useCallback(() => setExportModalOpen(false), [])
  const handleCloseSettingsModal = useCallback(() => setSettingsModalOpen(false), [])

  return (
    <SettingsContext.Provider value={settings}>
      <div className="app-shell">
      <Loader load={initialize}>
        <header className="app-header">
          <div className="app-header-left">
            <div className="app-brand">
              <img src="./editor-icon.png" alt="Keymap Editor" />
              <h1>ZMK Keymap Editor</h1>
            </div>
            <span className="header-divider" aria-hidden="true" />
            <KeyboardPicker onSelect={handleKeyboardSelected} />
          </div>

          <div className="app-toolbar-right">
            {layout && activeKeymap && (
              <div id="actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setExportModalOpen(true)}
                >
                  <Icon name="file-export" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleDownloadKeymap}
                  title="Download updated .keymap file"
                >
                  <Icon name="download" />
                  <span>.keymap</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleCopyKeymap}
                  title="Copy generated .keymap to clipboard"
                >
                  <Icon name={copied ? 'check' : 'copy'} />
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
                {source === 'local' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!editingKeymap}
                    onClick={handleCompile}
                  >
                    Save Local
                  </button>
                )}
                {(source === 'github' || source === 'github-auth') && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    title="Commit keymap changes to GitHub repository"
                    disabled={!editingKeymap || saving}
                    onClick={handleCommitChanges}
                  >
                    {saving ? 'Saving' : 'Commit Changes'}
                    {saving && <Spinner />}
                  </button>
                )}
                {(source === 'github-public' || source === 'github-auth') && sourceOther?.repo && sourceOther?.branch && (
                  <BuildStatusBadge
                    repo={sourceOther.repo}
                    branch={sourceOther.branch}
                    token={sourceOther.githubToken}
                    commitCount={commitCount}
                  />
                )}
              </div>
            )}

            <span className="header-divider" aria-hidden="true" />

            <button
              type="button"
              className="btn btn-icon"
              onClick={cycleTheme}
              title={`Theme: ${theme} (click to cycle)`}
              aria-label={`Theme: ${theme}`}
            >
              <Icon name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'adjust'} />
            </button>

            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setSettingsModalOpen(true)}
              title="Display & keymap settings"
              aria-label="Settings"
            >
              <Icon name="cog" />
            </button>
          </div>
        </header>

        <main className="app-main">
          {commitStatus && (
            <div className={`status-banner ${commitStatus.type === 'error' ? 'error' : ''}`}>
              {commitStatus.text}
            </div>
          )}
          {sourceOther?.layoutWarning && (
            <div className="status-banner">{sourceOther.layoutWarning}</div>
          )}

          <DefinitionsContext.Provider value={definitions}>
            {layout && activeKeymap && (
              <Keyboard
                layout={layout}
                keymap={activeKeymap}
                activeLayer={activeLayer}
                onActiveLayerChange={setActiveLayer}
                onUpdate={handleUpdateKeymap}
              />
            )}
          </DefinitionsContext.Provider>
        </main>

        {exportModalOpen && layout && activeKeymap && exportSources && (
          <ExportModal
            layout={layout}
            keymap={activeKeymap}
            sources={exportSources}
            keyboardName={sourceOther?.keyboardName || 'ZMK Keyboard'}
            activeLayer={activeLayer}
            onClose={handleCloseExportModal}
          />
        )}

        {settingsModalOpen && (
          <SettingsModal
            settings={settings}
            onChange={setSettings}
            theme={theme}
            onThemeChange={setTheme}
            sources={exportSources}
            onClose={handleCloseSettingsModal}
          />
        )}
      </Loader>

      <footer className="app-footer">
        <GitHubLink className="github-link" />
      </footer>
      </div>
    </SettingsContext.Provider>
  )
}

export default App
