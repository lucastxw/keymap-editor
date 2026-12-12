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
import RawCodeModal from './Common/RawCodeModal'
import DeprecationsModal from './Common/DeprecationsModal'
import CommitModal from './Common/CommitModal'
import ConditionalLayersTab from './Tabs/ConditionalLayersTab'
import CombosTab from './Tabs/CombosTab'
import MacrosTab from './Tabs/MacrosTab'
import BehaviorsTab from './Tabs/BehaviorsTab'
import PointingTab from './Tabs/PointingTab'
import ConfigTab from './Tabs/ConfigTab'
import { generateKeymapDts, generateKeymapJson } from './zmk/generator'
import { commitKeymapToRepo } from './zmk/githubAuth'
import { writeKeymapToLocalHandle } from './zmk/localFs'
import { detectDeprecations, encodeKeyBinding } from './zmk/parser'
import {
  discardStudioKeymap,
  saveStudioKeymap,
  setStudioLayerBinding
} from './zmk/studioClient'

const THEME_STORAGE_KEY = 'keymap_editor_theme'
const MAX_UNDO_HISTORY = 50

function App () {
  const [definitions, setDefinitions] = useState(null)
  const [source, setSource] = useState(null)
  const [sourceOther, setSourceOther] = useState(null)
  const [layout, setLayout] = useState(null)
  const [keymap, setKeymap] = useState(null)
  const [editingKeymap, setEditingKeymap] = useState(null)
  const [undoStack, setUndoStack] = useState([])
  const [redoStack, setRedoStack] = useState([])
  const [activeLayer, setActiveLayer] = useState(0)
  const [saving, setSaving] = useState(false)
  const [commitStatus, setCommitStatus] = useState(null)
  const [commitCount, setCommitCount] = useState(0)
  const [copied, setCopied] = useState(false)
  const [activeTab, setActiveTab] = useState('layers')
  const [refreshSignal, setRefreshSignal] = useState(0)
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)
  const [codeModalOpen, setCodeModalOpen] = useState(false)
  const [deprecationsModalOpen, setDeprecationsModalOpen] = useState(false)
  const [commitModalOpen, setCommitModalOpen] = useState(false)
  const [confText, setConfText] = useState('')
  const [confDirty, setConfDirty] = useState(false)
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

  const handleCommitChanges = useCallback(async (commitMessage = 'Update keymap via ZMK Keymap Editor') => {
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
          message: commitMessage,
          token: sourceOther.githubToken
        })
        if (confDirty && sourceOther?.confFile?.path) {
          await commitKeymapToRepo({
            repo: sourceOther.repo,
            branch: sourceOther.branch,
            filePath: sourceOther.confFile.path,
            content: confText,
            message: `${commitMessage} (.conf)`,
            token: sourceOther.githubToken
          })
          setConfDirty(false)
        }
        setKeymap(editingKeymap)
        setEditingKeymap(null)
        setCommitModalOpen(false)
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
      setCommitModalOpen(false)
    } finally {
      setSaving(false)
    }
  }, [source, layout, editingKeymap, sourceOther, settings.preferDisplayName])

  const handleSaveToDisk = useCallback(async () => {
    if (!sourceOther?.fileHandle || !layout || !activeKeymap) return
    setSaving(true)
    setCommitStatus(null)
    try {
      const isJson = sourceOther.fileName?.endsWith('.json')
      const content = isJson
        ? generateKeymapJson(layout, activeKeymap)
        : generateKeymapDts(layout, activeKeymap, sourceOther.rawDts, {
          preferDisplayName: settings.preferDisplayName
        })
      await writeKeymapToLocalHandle(sourceOther.fileHandle, content)
      setKeymap(activeKeymap)
      setEditingKeymap(null)
      if (!isJson) {
        setSourceOther(prev => ({ ...prev, rawDts: content }))
      }
      setCommitStatus({ type: 'success', text: `Saved ${sourceOther.fileName} to local folder.` })
    } catch (err) {
      setCommitStatus({ type: 'error', text: err.message || 'Failed to save file to disk.' })
    } finally {
      setSaving(false)
    }
  }, [sourceOther, layout, activeKeymap, settings.preferDisplayName])

  const handleKeyboardSelected = useCallback(event => {
    if (!event || typeof event !== 'object') return
    const { source: nextSource, layout: nextLayout, keymap: nextKeymap, ...other } = event

    setSource(nextSource)
    setSourceOther(other)
    setLayout(nextLayout)
    setKeymap(nextKeymap)
    setEditingKeymap(null)
    setUndoStack([])
    setRedoStack([])
    setConfText(other?.confFile?.text || '')
    setConfDirty(false)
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

  const syncStudioLayerDiff = useCallback(async (prev, next) => {
    if (source !== 'zmk-studio' || !sourceOther?.studioConn || !prev?.layers || !next?.layers) return
    const layerIds = sourceOther.studioMeta?.layerIds || []
    const codeMap = sourceOther.studioMeta?.codeToBehaviorId || {}
    for (let lIdx = 0; lIdx < next.layers.length; lIdx++) {
      const layerId = layerIds[lIdx]
      if (layerId === undefined) continue
      const oldLayer = prev.layers[lIdx] || []
      const newLayer = next.layers[lIdx] || []
      for (let kIdx = 0; kIdx < newLayer.length; kIdx++) {
        if (encodeKeyBinding(oldLayer[kIdx]) !== encodeKeyBinding(newLayer[kIdx])) {
          try {
            await setStudioLayerBinding(sourceOther.studioConn, layerId, kIdx, newLayer[kIdx], codeMap, sourceOther.studioMeta)
            setCommitStatus({ type: 'success', text: `Live updated key #${kIdx + 1} on ZMK Studio device.` })
          } catch (err) {
            setCommitStatus({ type: 'error', text: err.message || 'Failed to push binding to ZMK Studio device.' })
          }
        }
      }
    }
  }, [source, sourceOther])

  const applyKeymapEdit = useCallback(async updated => {
    const prev = editingKeymap || keymap
    if (prev) {
      setUndoStack(stack => [...stack.slice(-(MAX_UNDO_HISTORY - 1)), prev])
      setRedoStack([])
    }
    setEditingKeymap(updated)
    await syncStudioLayerDiff(prev, updated)
  }, [editingKeymap, keymap, syncStudioLayerDiff])

  const handleUpdateKeymap = applyKeymapEdit

  const handleUndo = useCallback(async () => {
    if (undoStack.length === 0) return
    const prevSnapshot = undoStack[undoStack.length - 1]
    const currentSnapshot = editingKeymap || keymap
    setUndoStack(stack => stack.slice(0, -1))
    if (currentSnapshot) {
      setRedoStack(stack => [...stack.slice(-(MAX_UNDO_HISTORY - 1)), currentSnapshot])
    }
    setEditingKeymap(prevSnapshot === keymap ? null : prevSnapshot)
    await syncStudioLayerDiff(currentSnapshot, prevSnapshot)
  }, [undoStack, editingKeymap, keymap, syncStudioLayerDiff])

  const handleRedo = useCallback(async () => {
    if (redoStack.length === 0) return
    const nextSnapshot = redoStack[redoStack.length - 1]
    const currentSnapshot = editingKeymap || keymap
    setRedoStack(stack => stack.slice(0, -1))
    if (currentSnapshot) {
      setUndoStack(stack => [...stack.slice(-(MAX_UNDO_HISTORY - 1)), currentSnapshot])
    }
    setEditingKeymap(nextSnapshot === keymap ? null : nextSnapshot)
    await syncStudioLayerDiff(currentSnapshot, nextSnapshot)
  }, [redoStack, editingKeymap, keymap, syncStudioLayerDiff])

  useEffect(() => {
    const onKeyDown = e => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return
      const target = e.target
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      if (document.querySelector('[role="dialog"]')) return

      const key = e.key.toLowerCase()
      if (key === 'z' && !e.shiftKey) {
        if (undoStack.length > 0) {
          e.preventDefault()
          handleUndo()
        }
      } else if ((key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey)) {
        if (redoStack.length > 0) {
          e.preventDefault()
          handleRedo()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [undoStack.length, redoStack.length, handleUndo, handleRedo])

  const handleDownloadConf = useCallback(() => {
    const blob = new Blob([confText || ''], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = sourceOther?.confFile?.name || 'keymap.conf'
    link.click()
    URL.revokeObjectURL(url)
  }, [confText, sourceOther])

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

  const generatedDtsPreview = useMemo(() => {
    if (!layout || !activeKeymap) return ''
    return generateKeymapDts(layout, activeKeymap, sourceOther?.rawDts, {
      preferDisplayName: settings.preferDisplayName
    })
  }, [layout, activeKeymap, sourceOther?.rawDts, settings.preferDisplayName])

  const deprecations = useMemo(() => {
    if (!activeKeymap) return []
    return detectDeprecations(sourceOther?.rawDts || generatedDtsPreview, activeKeymap)
  }, [sourceOther?.rawDts, generatedDtsPreview, activeKeymap])

  const handleAutoFixDeprecation = useCallback(fixId => {
    if (!activeKeymap) return
    if (fixId === 'legacy-reset') {
      const fixedLayers = activeKeymap.layers.map(layer =>
        layer.map(b => (b?.value === '&reset' ? { ...b, value: '&sys_reset' } : b))
      )
      applyKeymapEdit({ ...activeKeymap, layers: fixedLayers })
      if (sourceOther?.rawDts) {
        setSourceOther(prev => ({ ...prev, rawDts: prev.rawDts.replace(/&reset\b/g, '&sys_reset') }))
      }
    } else if (fixId === 'layer-label-prop') {
      setSettings(prev => ({ ...prev, preferDisplayName: true }))
      const fixedDts = generateKeymapDts(layout, activeKeymap, sourceOther?.rawDts, {
        preferDisplayName: true
      })
      setSourceOther(prev => ({ ...prev, rawDts: fixedDts }))
      applyKeymapEdit({ ...activeKeymap })
    } else if (fixId === 'bt-missing-index') {
      const fixedLayers = activeKeymap.layers.map(layer =>
        layer.map(b => {
          if (
            b?.value === '&bt' &&
            (b.params?.[0]?.value === 'BT_SEL' || b.params?.[0]?.value === 'BT_DISC') &&
            b.params.length < 2
          ) {
            return { ...b, params: [b.params[0], { value: '0', params: [] }] }
          }
          return b
        })
      )
      applyKeymapEdit({ ...activeKeymap, layers: fixedLayers })
    }
  }, [activeKeymap, applyKeymapEdit, layout, sourceOther?.rawDts])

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
              <a
                href="https://lucastxw.github.io/"
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(210, 153, 34, 0.16)',
                  color: '#d29922',
                  border: '1px solid rgba(210, 153, 34, 0.45)',
                  textDecoration: 'none'
                }}
                title="Experimental branch — click to open stable version"
              >
                Experimental
              </a>
            </div>
            <span className="header-divider" aria-hidden="true" />
            <KeyboardPicker
              onSelect={handleKeyboardSelected}
              refreshSignal={refreshSignal}
            />
          </div>

          <div className="app-toolbar-right">
            {layout && activeKeymap && (
              <div id="actions">
                <button
                  type="button"
                  className="btn btn-icon"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                  title="Undo (Ctrl+Z)"
                  aria-label="Undo"
                >
                  <Icon name="undo" />
                </button>
                <button
                  type="button"
                  className="btn btn-icon"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
                  aria-label="Redo"
                >
                  <Icon name="redo" />
                </button>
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
                  onClick={() => setCodeModalOpen(true)}
                  title="View or edit raw .keymap devicetree code"
                >
                  <Icon name="code" />
                  <span>Code</span>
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
                {(source === 'github-public' || source === 'github-auth') && (
                  <button
                    type="button"
                    className="btn btn-icon"
                    onClick={() => setRefreshSignal(s => s + 1)}
                    title="Refresh keymap from GitHub"
                    aria-label="Refresh repository"
                  >
                    <Icon name="sync-alt" />
                  </button>
                )}
                {deprecations.length > 0 && (
                  <button
                    type="button"
                    className="btn"
                    style={{ borderColor: '#d29922', color: '#d29922' }}
                    onClick={() => setDeprecationsModalOpen(true)}
                    title="View ZMK deprecation warnings"
                  >
                    <Icon name="exclamation-triangle" />
                    <span>{deprecations.length}</span>
                  </button>
                )}
                {source === 'filesystem' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!editingKeymap || saving}
                    onClick={handleSaveToDisk}
                  >
                    <Icon name="save" />
                    <span>{saving ? 'Saving' : 'Save to Disk'}</span>
                  </button>
                )}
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
                {source === 'zmk-studio' && sourceOther?.studioConn && (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={saving}
                      onClick={async () => {
                        setSaving(true)
                        try {
                          await saveStudioKeymap(sourceOther.studioConn)
                          setKeymap(activeKeymap)
                          setEditingKeymap(null)
                          setCommitStatus({ type: 'success', text: 'Saved keymap to keyboard flash memory.' })
                        } catch (err) {
                          setCommitStatus({ type: 'error', text: err.message || 'Failed to save to flash.' })
                        } finally {
                          setSaving(false)
                        }
                      }}
                    >
                      <Icon name="save" />
                      <span>Save to Flash</span>
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={saving}
                      onClick={async () => {
                        try {
                          await discardStudioKeymap(sourceOther.studioConn)
                          setEditingKeymap(null)
                          setUndoStack([])
                          setRedoStack([])
                          setCommitStatus({ type: 'success', text: 'Discarded unsaved Studio changes on device.' })
                        } catch (err) {
                          setCommitStatus({ type: 'error', text: err.message || 'Failed to discard changes.' })
                        }
                      }}
                    >
                      Discard
                    </button>
                  </>
                )}
                {(source === 'github' || source === 'github-auth') && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    title="Review diff and commit keymap changes to GitHub repository"
                    disabled={(!editingKeymap && !confDirty) || saving}
                    onClick={() => {
                      if (source === 'github-auth') setCommitModalOpen(true)
                      else handleCommitChanges()
                    }}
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

        {layout && activeKeymap && (
          <nav className="app-tabs" aria-label="Editor sections">
            {[
              { id: 'layers', label: 'Layers', count: activeKeymap.layers?.length || 0 },
              { id: 'conditional-layers', label: 'Conditional Layers', count: activeKeymap.conditionalLayers?.length || 0 },
              { id: 'combos', label: 'Combos', count: activeKeymap.combos?.length || 0 },
              { id: 'macros', label: 'Macros', count: activeKeymap.macros?.length || 0 },
              { id: 'behaviors', label: 'Behaviors', count: (activeKeymap.behaviors?.length || 0) + (activeKeymap.reconfigurations?.length || 0) },
              { id: 'pointing', label: 'Pointing', count: activeKeymap.inputListeners?.length || 0 },
              { id: 'config', label: 'Config', count: confText ? 1 : 0 }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`app-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span>{tab.label}</span>
                <span className="app-tab-count">{tab.count}</span>
              </button>
            ))}
          </nav>
        )}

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
            {layout && activeKeymap && activeTab === 'layers' && (
              <Keyboard
                layout={layout}
                keymap={activeKeymap}
                activeLayer={activeLayer}
                onActiveLayerChange={setActiveLayer}
                onUpdate={handleUpdateKeymap}
                availableLayouts={sourceOther?.layoutNames || []}
                activeLayoutName={sourceOther?.activeLayoutName || ''}
                onSelectLayoutName={name => {
                  const chosen = sourceOther?.layouts?.[name]
                  if (!chosen) return
                  setLayout(chosen)
                  setSourceOther(prev => ({ ...prev, activeLayoutName: name }))
                }}
              />
            )}
            {layout && activeKeymap && activeTab === 'conditional-layers' && (
              <ConditionalLayersTab keymap={activeKeymap} onUpdate={handleUpdateKeymap} />
            )}
            {layout && activeKeymap && activeTab === 'combos' && (
              <CombosTab layout={layout} keymap={activeKeymap} onUpdate={handleUpdateKeymap} />
            )}
            {layout && activeKeymap && activeTab === 'macros' && (
              <MacrosTab keymap={activeKeymap} onUpdate={handleUpdateKeymap} />
            )}
            {layout && activeKeymap && activeTab === 'behaviors' && (
              <BehaviorsTab layout={layout} keymap={activeKeymap} onUpdate={handleUpdateKeymap} />
            )}
            {layout && activeKeymap && activeTab === 'pointing' && (
              <PointingTab keymap={activeKeymap} onUpdate={handleUpdateKeymap} />
            )}
            {layout && activeKeymap && activeTab === 'config' && (
              <ConfigTab
                layout={layout}
                keymap={activeKeymap}
                confText={confText}
                allConfFiles={sourceOther?.allConfFiles || []}
                buildYamlText={sourceOther?.buildYamlText || ''}
                kconfigDefconfigText={sourceOther?.kconfigDefconfigText || ''}
                overlayText={sourceOther?.overlayText || ''}
                rawDts={sourceOther?.rawDts || ''}
                onUpdateConf={nextConf => {
                  setConfText(nextConf)
                  setConfDirty(true)
                }}
                westText={sourceOther?.westFile?.text || ''}
                onDownloadConf={handleDownloadConf}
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

        {codeModalOpen && layout && activeKeymap && (
          <RawCodeModal
            code={generatedDtsPreview}
            onApplyCode={(parsedKeymap, newRawDts) => {
              applyKeymapEdit(parsedKeymap)
              setSourceOther(prev => ({ ...prev, rawDts: newRawDts }))
            }}
            onClose={() => setCodeModalOpen(false)}
          />
        )}

        {deprecationsModalOpen && (
          <DeprecationsModal
            warnings={deprecations}
            onAutoFix={handleAutoFixDeprecation}
            onClose={() => setDeprecationsModalOpen(false)}
          />
        )}

        {commitModalOpen && sourceOther?.repo && (
          <CommitModal
            repo={sourceOther.repo}
            branch={sourceOther.branch}
            filePath={sourceOther.filePath}
            beforeContent={sourceOther.rawDts || ''}
            afterContent={generatedDtsPreview}
            saving={saving}
            onConfirm={msg => handleCommitChanges(msg)}
            onClose={() => setCommitModalOpen(false)}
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
