import compact from 'lodash/compact'
import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'

import * as config from '../config'
import { loadLayout } from '../layout'
import { loadKeymap } from '../keymap'
import Selector from '../Common/Selector'
import GithubPicker from './Github/Picker'
import Modal from '../Common/Modal'
import { DEMO_PRESETS, loadPreset } from '../zmk/presets'
import { fetchPublicRepoInfo, fetchPublicRepoKeymap } from '../zmk/githubPublic'
import {
  generateFallbackLayout,
  parseKeymapDts,
  parseKeymapJson,
  parseLayoutJson
} from '../zmk/parser'

const sourceChoices = compact([
  { id: 'demo', name: 'Demo Presets' },
  { id: 'github-public', name: 'GitHub Repo (Public)' },
  { id: 'file', name: 'Local Files (.keymap / .json)' },
  { id: 'clipboard', name: 'Paste .keymap' },
  config.enableLocal ? { id: 'local', name: 'Local Server' } : null,
  config.enableGitHub && config.apiBaseUrl ? { id: 'github', name: 'GitHub App' } : null
])

const savedSource = localStorage.getItem('selectedSource')
const defaultSource = sourceChoices.some(s => s.id === savedSource)
  ? savedSource
  : 'demo'

const inputStyle = {
  padding: '6px 10px',
  borderRadius: '6px',
  border: '1px solid var(--border-subtle)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-primary)',
  fontFamily: 'inherit',
  fontSize: '0.875rem'
}

function KeyboardPicker ({ onSelect }) {
  const [source, setSource] = useState(defaultSource)
  const [presetId, setPresetId] = useState(DEMO_PRESETS[0].id)

  // Public GitHub state
  const [repoInput, setRepoInput] = useState('lucastxw/zmk-config-totem')
  const [branches, setBranches] = useState([])
  const [selectedBranch, setSelectedBranch] = useState('')
  const [loadingRepo, setLoadingRepo] = useState(false)
  const [repoError, setRepoError] = useState(null)

  // File / Paste state
  const [pasteModalOpen, setPasteModalOpen] = useState(false)
  const [pasteDts, setPasteDts] = useState('')
  const [pasteLayoutText, setPasteLayoutText] = useState('')
  const [pasteError, setPasteError] = useState(null)
  const [uploadedLayout, setUploadedLayout] = useState(null)
  const [fileError, setFileError] = useState(null)

  const emitSelection = useCallback((src, payload) => {
    const { layout, keymap, ...rest } = payload
    const layerNames = keymap.layer_names || keymap.layers.map((_, i) => `Layer ${i}`)
    onSelect({
      source: src,
      layout,
      keymap: { ...keymap, layer_names: layerNames },
      ...rest
    })
  }, [onSelect])

  const fetchLocalKeyboard = useCallback(async () => {
    const [layout, keymap] = await Promise.all([
      loadLayout(),
      loadKeymap()
    ])
    emitSelection('local', { layout, keymap, keyboardName: 'Local Keymap' })
  }, [emitSelection])

  useEffect(() => {
    localStorage.setItem('selectedSource', source)
    if (source === 'demo') {
      emitSelection('demo', loadPreset(presetId))
    } else if (source === 'local') {
      fetchLocalKeyboard()
    }
  }, [source, presetId, emitSelection, fetchLocalKeyboard])

  const handleLoadPublicRepo = useCallback(async (branchOverride) => {
    setLoadingRepo(true)
    setRepoError(null)
    try {
      let branchToUse = branchOverride
      if (!branchToUse) {
        const info = await fetchPublicRepoInfo(repoInput)
        setBranches(info.branches)
        branchToUse = info.defaultBranch
        setSelectedBranch(branchToUse)
      }
      const loaded = await fetchPublicRepoKeymap(repoInput, branchToUse)
      emitSelection('github-public', loaded)
    } catch (err) {
      setRepoError(err.response?.data?.message || err.message || 'Failed to load repository.')
    } finally {
      setLoadingRepo(false)
    }
  }, [repoInput, emitSelection])

  const handleKeymapFileChange = useCallback(async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileError(null)
    try {
      const text = await file.text()
      let keymap
      let rawDts = null
      if (file.name.endsWith('.json')) {
        keymap = parseKeymapJson(JSON.parse(text))
      } else {
        const parsed = parseKeymapDts(text)
        keymap = parsed.keymap
        rawDts = parsed.rawDts
      }

      const keyCount = keymap.layers[0]?.length || 0
      const layout = uploadedLayout || generateFallbackLayout(keyCount)
      const layoutWarning = uploadedLayout
        ? null
        : 'No layout JSON uploaded yet; showing auto-generated grid layout. Upload info.json or <keyboard>.json for physical key positions.'

      emitSelection('file', {
        keyboardName: file.name.replace(/\.(keymap|json)$/, ''),
        fileName: file.name,
        layout,
        keymap,
        rawDts,
        layoutWarning
      })
    } catch (err) {
      setFileError(err.message)
    }
  }, [uploadedLayout, emitSelection])

  const handleLayoutFileChange = useCallback(async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileError(null)
    try {
      const text = await file.text()
      const parsedLayout = parseLayoutJson(JSON.parse(text))
      setUploadedLayout(parsedLayout)
    } catch (err) {
      setFileError(`Invalid layout JSON: ${err.message}`)
    }
  }, [])

  const handleApplyPastedKeymap = useCallback(() => {
    setPasteError(null)
    try {
      const trimmed = pasteDts.trim()
      if (!trimmed) {
        setPasteError('Paste your .keymap or keymap.json contents first.')
        return
      }

      let keymap
      let rawDts = null
      if (trimmed.startsWith('{')) {
        keymap = parseKeymapJson(JSON.parse(trimmed))
      } else {
        const parsed = parseKeymapDts(trimmed)
        keymap = parsed.keymap
        rawDts = parsed.rawDts
      }

      let layout
      let layoutWarning = null
      if (pasteLayoutText.trim()) {
        layout = parseLayoutJson(JSON.parse(pasteLayoutText))
      } else {
        layout = generateFallbackLayout(keymap.layers[0]?.length || 0)
        layoutWarning = 'No layout JSON provided; showing auto-generated grid layout.'
      }

      setPasteModalOpen(false)
      emitSelection('clipboard', {
        keyboardName: 'Pasted Keymap',
        fileName: 'keymap.keymap',
        layout,
        keymap,
        rawDts,
        layoutWarning
      })
    } catch (err) {
      setPasteError(err.message)
    }
  }, [pasteDts, pasteLayoutText, emitSelection])

  return (
    <div className="source-panel">
      <Selector
        id="source"
        label="Source"
        value={source}
        choices={sourceChoices}
        onUpdate={value => setSource(value)}
      />

      {source === 'demo' && (
        <Selector
          id="demo-preset"
          label="Keyboard"
          value={presetId}
          choices={DEMO_PRESETS.map(p => ({ id: p.id, name: p.name }))}
          onUpdate={id => setPresetId(id)}
        />
      )}

      {source === 'github-public' && (
        <>
          <div style={{ display: 'inline-flex', flexDirection: 'column', gap: '3px' }}>
            <label htmlFor="public-repo-input" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              GitHub Repository (owner/repo)
            </label>
            <input
              id="public-repo-input"
              type="text"
              style={{ ...inputStyle, width: '220px' }}
              value={repoInput}
              onChange={e => setRepoInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleLoadPublicRepo() }}
              placeholder="owner/zmk-config"
            />
          </div>
          {branches.length > 0 && (
            <Selector
              id="public-repo-branch"
              label="Branch"
              value={selectedBranch}
              choices={branches.map(b => ({ id: b, name: b }))}
              onUpdate={branch => {
                setSelectedBranch(branch)
                handleLoadPublicRepo(branch)
              }}
            />
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={loadingRepo || !repoInput.trim()}
            onClick={() => handleLoadPublicRepo()}
          >
            {loadingRepo ? 'Loading...' : 'Load Repo'}
          </button>
          {repoError && (
            <span style={{ color: '#d9534f', fontSize: '0.82rem' }}>{repoError}</span>
          )}
        </>
      )}

      {source === 'file' && (
        <>
          <label className="btn">
            Load .keymap / keymap.json
            <input
              type="file"
              accept=".keymap,.dtsi,.json"
              style={{ display: 'none' }}
              onChange={handleKeymapFileChange}
            />
          </label>
          <label className="btn">
            {uploadedLayout ? 'Layout JSON Loaded ✓' : 'Optional: Load Layout .json'}
            <input
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={handleLayoutFileChange}
            />
          </label>
          {fileError && (
            <span style={{ color: '#d9534f', fontSize: '0.82rem' }}>{fileError}</span>
          )}
        </>
      )}

      {source === 'clipboard' && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setPasteModalOpen(true)}
        >
          Paste .keymap / Layout
        </button>
      )}

      {source === 'github' && (
        <GithubPicker onSelect={payload => emitSelection('github', payload)} />
      )}

      {pasteModalOpen && (
        <Modal
          ariaLabelledBy="paste-keymap-title"
          onClose={() => setPasteModalOpen(false)}
        >
          <div style={{ padding: '18px 20px', width: 'min(88vw, 540px)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 id="paste-keymap-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              Paste ZMK Keymap
            </h2>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.85rem', fontWeight: 600 }}>
              .keymap (devicetree) or keymap.json
              <textarea
                rows={8}
                style={{ ...inputStyle, fontFamily: 'monospace', resize: 'vertical' }}
                placeholder="Paste your .keymap file contents here..."
                value={pasteDts}
                onChange={e => setPasteDts(e.target.value)}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.85rem', fontWeight: 600 }}>
              Optional: info.json or &lt;keyboard&gt;.json layout
              <textarea
                rows={4}
                style={{ ...inputStyle, fontFamily: 'monospace', resize: 'vertical' }}
                placeholder="Optional: paste info.json / keyboard.json for physical key positions..."
                value={pasteLayoutText}
                onChange={e => setPasteLayoutText(e.target.value)}
              />
            </label>
            {pasteError && (
              <div style={{ color: '#d9534f', fontSize: '0.85rem' }}>{pasteError}</div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn" onClick={() => setPasteModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleApplyPastedKeymap}>
                Load Keymap
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

KeyboardPicker.propTypes = {
  onSelect: PropTypes.func.isRequired
}

export default KeyboardPicker
