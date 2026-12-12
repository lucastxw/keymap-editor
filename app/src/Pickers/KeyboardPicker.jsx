import compact from 'lodash/compact'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'

import * as config from '../config'
import { loadLayout } from '../layout'
import { loadKeymap } from '../keymap'
import Selector from '../Common/Selector'
import Icon from '../Common/Icon'
import GithubPicker from './Github/Picker'
import Modal from '../Common/Modal'
import { DEMO_PRESETS, KEYBOARD_LAYOUT_PRESETS, loadPreset } from '../zmk/presets'
import { fetchPublicRepoInfo, fetchPublicRepoKeymap } from '../zmk/githubPublic'
import {
  isFileSystemAccessSupported,
  loadKeymapFromLocalFiles,
  openLocalConfigFolder
} from '../zmk/localFs'
import {
  connectZmkStudio,
  disconnectZmkStudio,
  fetchStudioKeymapData,
  getStudioLockState,
  isWebBluetoothSupported,
  isWebSerialSupported
} from '../zmk/studioClient'
import {
  beginOAuthLogin,
  checkOAuthAvailable,
  extractOAuthTokenFromHash,
  fetchAuthenticatedUser,
  fetchRepoBranches,
  fetchUserRepos,
  getStoredGitHubToken,
  setStoredGitHubToken
} from '../zmk/githubAuth'
import {
  generateFallbackLayout,
  parseKeymapDts,
  parseKeymapJson,
  parseLayoutJson
} from '../zmk/parser'

const sourceChoices = compact([
  { id: 'demo', name: 'Demo Presets' },
  { id: 'github-auth', name: 'My GitHub (Private & Public)' },
  { id: 'github-public', name: 'GitHub Repo (Public URL)' },
  { id: 'file', name: 'Local Files (.keymap / .json)' },
  isFileSystemAccessSupported() ? { id: 'filesystem', name: 'Local Folder (File System)' } : null,
  (isWebSerialSupported() || isWebBluetoothSupported()) ? { id: 'zmk-studio', name: 'Live Keyboard (ZMK Studio)' } : null,
  { id: 'clipboard', name: 'Paste .keymap' },
  config.enableLocal ? { id: 'local', name: 'Local Server' } : null,
  config.enableGitHub && config.apiBaseUrl ? { id: 'github', name: 'GitHub App' } : null
])

const savedSource = localStorage.getItem('selectedSource')
const initialTokenFromHash = extractOAuthTokenFromHash()
const defaultSource = initialTokenFromHash
  ? 'github-auth'
  : (sourceChoices.some(s => s.id === savedSource) ? savedSource : 'demo')

const inputStyle = {
  padding: '6px 10px',
  borderRadius: '6px',
  border: '1px solid var(--border-subtle)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-primary)',
  fontFamily: 'inherit',
  fontSize: '0.875rem'
}

const PUBLIC_REPO_KEY = 'keymap_editor_public_repo'
const PUBLIC_BRANCH_KEY = 'keymap_editor_public_branch'
const PUBLIC_REPOS_LIST_KEY = 'keymap_editor_public_repos'

function loadSavedPublicRepos () {
  try {
    const raw = JSON.parse(localStorage.getItem(PUBLIC_REPOS_LIST_KEY) || '[]')
    const list = Array.isArray(raw) ? raw.filter(Boolean) : []
    const last = localStorage.getItem(PUBLIC_REPO_KEY)
    if (last && !list.includes(last)) {
      list.unshift(last)
    }
    return list
  } catch {
    const last = localStorage.getItem(PUBLIC_REPO_KEY)
    return last ? [last] : []
  }
}

function KeyboardPicker ({ onSelect, refreshSignal = 0 }) {
  const [source, setSource] = useState(defaultSource)
  const [presetId, setPresetId] = useState(DEMO_PRESETS[0].id)

  // Public GitHub state
  const [savedPublicRepos, setSavedPublicRepos] = useState(() => loadSavedPublicRepos())
  const [addingPublicRepo, setAddingPublicRepo] = useState(() => loadSavedPublicRepos().length === 0)
  const [repoInput, setRepoInput] = useState(() => localStorage.getItem(PUBLIC_REPO_KEY) || '')
  const [branches, setBranches] = useState([])
  const [selectedBranch, setSelectedBranch] = useState(() => localStorage.getItem(PUBLIC_BRANCH_KEY) || '')
  const [publicKeymapFiles, setPublicKeymapFiles] = useState([])
  const [selectedPublicKeymap, setSelectedPublicKeymap] = useState('')
  const [loadingRepo, setLoadingRepo] = useState(false)
  const [repoError, setRepoError] = useState(null)

  // Authenticated GitHub state (OAuth + PAT)
  const [ghToken, setGhToken] = useState(() => initialTokenFromHash || getStoredGitHubToken())
  const [oauthAvailable, setOauthAvailable] = useState(false)
  const [ghUser, setGhUser] = useState(null)
  const [userRepos, setUserRepos] = useState([])
  const [repoFilter, setRepoFilter] = useState('')
  const [authRepo, setAuthRepo] = useState(() => localStorage.getItem('keymap_editor_auth_repo') || '')
  const [authBranches, setAuthBranches] = useState([])
  const [authBranch, setAuthBranch] = useState('')
  const [authKeymapFiles, setAuthKeymapFiles] = useState([])
  const [selectedAuthKeymap, setSelectedAuthKeymap] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState(null)
  const [patModalOpen, setPatModalOpen] = useState(false)
  const [patInput, setPatInput] = useState('')

  // File / Paste / File System state
  const [pasteModalOpen, setPasteModalOpen] = useState(false)
  const [pastePresetId, setPastePresetId] = useState('auto')
  const [pasteDts, setPasteDts] = useState('')
  const [pasteLayoutText, setPasteLayoutText] = useState('')
  const [pasteError, setPasteError] = useState(null)
  const [uploadedLayout, setUploadedLayout] = useState(null)
  const [fileError, setFileError] = useState(null)
  const [fsState, setFsState] = useState(null)
  const [fsSelectedPath, setFsSelectedPath] = useState('')
  const [fsError, setFsError] = useState(null)

  // ZMK Studio Live connection state
  const [studioSession, setStudioSession] = useState(null)
  const [studioLastTransport, setStudioLastTransport] = useState('serial')
  const [studioDeviceName, setStudioDeviceName] = useState('')
  const [studioUnlocked, setStudioUnlocked] = useState(false)
  const [studioConnecting, setStudioConnecting] = useState(false)
  const [studioStep, setStudioStep] = useState('')
  const [studioUnlockModalOpen, setStudioUnlockModalOpen] = useState(false)
  const [studioErrorModal, setStudioErrorModal] = useState(null)

  const studioSessionRef = useRef(null)
  const studioSnapshotRef = useRef(null)
  const publicRepoSnapshotRef = useRef(null)

  useEffect(() => {
    studioSessionRef.current = studioSession
  }, [studioSession])

  const dynamicSourceChoices = useMemo(() => {
    return sourceChoices.map(choice => (
      choice.id === 'zmk-studio' && studioSession
        ? { ...choice, name: 'Live Keyboard (ZMK Studio — Connected)' }
        : choice
    ))
  }, [studioSession])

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
    checkOAuthAvailable().then(setOauthAvailable)
  }, [])

  useEffect(() => {
    localStorage.setItem('selectedSource', source)
    if (source === 'demo') {
      emitSelection('demo', loadPreset(presetId))
    } else if (source === 'local') {
      fetchLocalKeyboard()
    }
  }, [source, presetId, emitSelection, fetchLocalKeyboard])

  // Load authenticated user + repo list when ghToken is present and github-auth is active
  useEffect(() => {
    if (source !== 'github-auth' || !ghToken) return
    let cancelled = false
    setAuthLoading(true)
    setAuthError(null)

    Promise.all([fetchAuthenticatedUser(ghToken), fetchUserRepos(ghToken)])
      .then(([user, repos]) => {
        if (cancelled) return
        setGhUser(user)
        setUserRepos(repos)

        const persistedExists = repos.some(r => r.full_name === authRepo)
        const nextRepo = persistedExists ? authRepo : (repos[0]?.full_name || '')
        if (nextRepo && nextRepo !== authRepo) {
          setAuthRepo(nextRepo)
        }
      })
      .catch(err => {
        if (cancelled) return
        if (err.response?.status === 401) {
          setStoredGitHubToken('')
          setGhToken('')
          setGhUser(null)
          setUserRepos([])
          setAuthError('GitHub session expired or token is invalid. Please sign in again.')
        } else {
          setAuthError(err.response?.data?.message || err.message || 'Failed to load GitHub account.')
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [source, ghToken]) // eslint-disable-line react-hooks/exhaustive-deps

  // Load branches when authRepo changes
  useEffect(() => {
    if (source !== 'github-auth' || !ghToken || !authRepo) return
    let cancelled = false
    localStorage.setItem('keymap_editor_auth_repo', authRepo)
    setAuthLoading(true)
    setAuthError(null)

    fetchRepoBranches(authRepo, ghToken)
      .then(branchList => {
        if (cancelled) return
        setAuthBranches(branchList)
        const repoMeta = userRepos.find(r => r.full_name === authRepo)
        const defaultBranch = repoMeta?.default_branch
        const savedBranch = localStorage.getItem(`keymap_editor_auth_branch:${authRepo}`)
        const nextBranch = branchList.includes(savedBranch)
          ? savedBranch
          : branchList.includes(defaultBranch)
            ? defaultBranch
            : (branchList[0] || '')
        setAuthBranch(nextBranch)
      })
      .catch(err => {
        if (!cancelled) {
          setAuthError(err.response?.data?.message || err.message || 'Failed to load branches.')
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [source, ghToken, authRepo, userRepos])

  const loadAuthenticatedRepoKeymap = useCallback(async (repoFullName, branchName, preferredFile = '') => {
    if (!ghToken || !repoFullName || !branchName) return
    setAuthLoading(true)
    setAuthError(null)
    try {
      const loaded = await fetchPublicRepoKeymap(repoFullName, branchName, ghToken, preferredFile)
      setAuthKeymapFiles(loaded.availableKeymapFiles || [])
      setSelectedAuthKeymap(loaded.fileName || '')
      emitSelection('github-auth', {
        ...loaded,
        githubToken: ghToken
      })
    } catch (err) {
      setAuthError(err.response?.data?.message || err.message || 'Failed to load keymap from repo.')
    } finally {
      setAuthLoading(false)
    }
  }, [ghToken, emitSelection])

  // Auto-load keymap when authRepo + authBranch resolve
  useEffect(() => {
    if (source !== 'github-auth' || !ghToken || !authRepo || !authBranch) return
    localStorage.setItem(`keymap_editor_auth_branch:${authRepo}`, authBranch)
    loadAuthenticatedRepoKeymap(authRepo, authBranch)
  }, [source, ghToken, authRepo, authBranch, loadAuthenticatedRepoKeymap])

  const filteredRepoChoices = useMemo(() => {
    const q = repoFilter.trim().toLowerCase()
    return userRepos
      .filter(r => !q || r.full_name.toLowerCase().includes(q))
      .map(r => ({
        id: r.full_name,
        name: r.private ? `${r.full_name} (Private)` : r.full_name
      }))
  }, [userRepos, repoFilter])

  const handleSavePat = useCallback(() => {
    const trimmed = patInput.trim()
    if (!trimmed) return
    setStoredGitHubToken(trimmed)
    setGhToken(trimmed)
    setPatInput('')
    setPatModalOpen(false)
  }, [patInput])

  const handleLogout = useCallback(() => {
    setStoredGitHubToken('')
    setGhToken('')
    setGhUser(null)
    setUserRepos([])
    setAuthRepo('')
    setAuthBranches([])
    setAuthBranch('')
    setAuthError(null)
  }, [])

  const handleLoadPublicRepo = useCallback(async (branchOverride, targetRepo = repoInput, preferredFile = '') => {
    const trimmedRepo = targetRepo.trim()
    if (!trimmedRepo) return

    setLoadingRepo(true)
    setRepoError(null)
    try {
      let branchToUse = branchOverride
      const info = await fetchPublicRepoInfo(trimmedRepo)
      setBranches(info.branches)
      if (!branchToUse || !info.branches.includes(branchToUse)) {
        branchToUse = info.defaultBranch
      }
      setSelectedBranch(branchToUse)

      const loaded = await fetchPublicRepoKeymap(trimmedRepo, branchToUse, undefined, preferredFile)
      const canonicalRepo = loaded.repo || trimmedRepo
      setPublicKeymapFiles(loaded.availableKeymapFiles || [])
      setSelectedPublicKeymap(loaded.fileName || '')
      setRepoInput(canonicalRepo)
      localStorage.setItem(PUBLIC_REPO_KEY, canonicalRepo)
      localStorage.setItem(PUBLIC_BRANCH_KEY, branchToUse)
      localStorage.setItem(`keymap_editor_public_branch:${canonicalRepo}`, branchToUse)
      setSavedPublicRepos(prev => {
        const next = [canonicalRepo, ...prev.filter(r => r !== canonicalRepo)]
        localStorage.setItem(PUBLIC_REPOS_LIST_KEY, JSON.stringify(next))
        return next
      })
      setAddingPublicRepo(false)
      publicRepoSnapshotRef.current = loaded
      emitSelection('github-public', loaded)
    } catch (err) {
      setRepoError(err.response?.data?.message || err.message || 'Failed to load repository.')
    } finally {
      setLoadingRepo(false)
    }
  }, [repoInput, emitSelection])

  // Support external Refresh trigger from App toolbar
  useEffect(() => {
    if (!refreshSignal) return
    if (source === 'github-auth' && authRepo && authBranch) {
      loadAuthenticatedRepoKeymap(authRepo, authBranch, selectedAuthKeymap)
    } else if (source === 'github-public' && repoInput.trim()) {
      handleLoadPublicRepo(selectedBranch || undefined, repoInput, selectedPublicKeymap)
    }
  }, [refreshSignal]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-restore last loaded public repo on mount or when switching back to github-public
  useEffect(() => {
    if (source !== 'github-public') return
    if (publicRepoSnapshotRef.current) {
      emitSelection('github-public', publicRepoSnapshotRef.current)
      return
    }
    const savedRepo = localStorage.getItem(PUBLIC_REPO_KEY)
    const savedBranch = localStorage.getItem(PUBLIC_BRANCH_KEY)
    if (savedRepo && savedRepo === repoInput.trim() && branches.length === 0) {
      handleLoadPublicRepo(savedBranch || undefined, savedRepo)
    }
  }, [source]) // eslint-disable-line react-hooks/exhaustive-deps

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
      } else if (pastePresetId !== 'auto') {
        const preset = KEYBOARD_LAYOUT_PRESETS.find(p => p.id === pastePresetId)
        layout = preset ? preset.layout : generateFallbackLayout(keymap.layers[0]?.length || 0)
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
  }, [pasteDts, pasteLayoutText, pastePresetId, emitSelection])

  const handleOpenFolder = useCallback(async () => {
    setFsError(null)
    try {
      const opened = await openLocalConfigFolder()
      setFsState(opened)
      const firstFile = opened.keymapFiles[0]
      setFsSelectedPath(firstFile.path)
      const loaded = await loadKeymapFromLocalFiles(opened.allFiles, firstFile)
      emitSelection('filesystem', loaded)
    } catch (err) {
      if (err.name !== 'AbortError') {
        setFsError(err.message || 'Failed to open local folder.')
      }
    }
  }, [emitSelection])

  const buildStudioHints = useCallback((transportType, errMsg = '') => {
    const hints = []
    if (/Another|in use|open|NetworkError/i.test(errMsg)) {
      hints.push('Close or disconnect zmk.studio (or any serial terminal) if it is still holding the USB serial port.')
    }
    if (transportType === 'serial') {
      hints.push('Ensure your central/dongle build in build.yaml includes snippet: studio-rpc-usb-uart and -DCONFIG_ZMK_STUDIO=y.')
      hints.push('On split keyboards, plug the USB cable into the central half (or dongle), not the peripheral half.')
    } else {
      hints.push('Ensure CONFIG_ZMK_STUDIO=y is enabled on your central/dongle target and the keyboard is paired.')
    }
    hints.push('If your firmware was built with locking enabled, make sure &studio_unlock is bound on a layer or combo.')
    return hints
  }, [])

  const loadUnlockedStudioKeymap = useCallback(async (session) => {
    if (!session?.conn) return
    setStudioConnecting(true)
    setStudioStep('Reading keymap from keyboard…')
    try {
      const snapshot = await fetchStudioKeymapData(session.conn, session.deviceInfo, {
        onStatus: msg => setStudioStep(msg)
      })
      const payload = {
        ...snapshot,
        studioConn: session.conn
      }
      studioSnapshotRef.current = payload
      setStudioUnlockModalOpen(false)
      setStudioUnlocked(true)
      emitSelection('zmk-studio', payload)
    } catch (err) {
      setStudioErrorModal({
        title: 'Failed to Read ZMK Studio Keymap',
        message: err.message || 'Could not load keymap data from the connected keyboard.',
        hints: buildStudioHints(studioLastTransport, err.message)
      })
    } finally {
      setStudioConnecting(false)
      setStudioStep('')
    }
  }, [emitSelection, buildStudioHints, studioLastTransport])

  const handleDisconnectStudio = useCallback(async () => {
    const existing = studioSessionRef.current
    studioSessionRef.current = null
    studioSnapshotRef.current = null
    setStudioSession(null)
    setStudioDeviceName('')
    setStudioUnlocked(false)
    setStudioConnecting(false)
    setStudioStep('')
    setStudioUnlockModalOpen(false)
    await disconnectZmkStudio(existing)
  }, [])

  useEffect(() => {
    const onUnload = () => {
      disconnectZmkStudio(studioSessionRef.current)
    }
    window.addEventListener('pagehide', onUnload)
    return () => {
      window.removeEventListener('pagehide', onUnload)
      disconnectZmkStudio(studioSessionRef.current)
    }
  }, [])

  // Restore live Studio keymap when switching back to zmk-studio
  useEffect(() => {
    if (source !== 'zmk-studio') return
    const activeSession = studioSessionRef.current
    if (!activeSession?.conn) return

    let cancelled = false
    if (studioSnapshotRef.current) {
      emitSelection('zmk-studio', studioSnapshotRef.current)
    }

    getStudioLockState(activeSession.conn)
      .then(unlocked => {
        if (cancelled) return
        setStudioUnlocked(unlocked)
        if (!unlocked) {
          setStudioUnlockModalOpen(true)
        } else if (!studioSnapshotRef.current) {
          loadUnlockedStudioKeymap(activeSession)
        }
      })
      .catch(() => {
        if (!cancelled) {
          handleDisconnectStudio()
        }
      })

    return () => {
      cancelled = true
    }
  }, [source, emitSelection, loadUnlockedStudioKeymap, handleDisconnectStudio])

  const handleConnectStudio = useCallback(async (transportType) => {
    if (studioSessionRef.current) {
      const existing = studioSessionRef.current
      studioSessionRef.current = null
      studioSnapshotRef.current = null
      setStudioSession(null)
      await disconnectZmkStudio(existing)
    }
    setStudioLastTransport(transportType)
    setStudioConnecting(true)
    setStudioErrorModal(null)
    setStudioUnlockModalOpen(false)
    setStudioStep(transportType === 'ble' ? 'Waiting for Bluetooth device…' : 'Waiting for USB serial port…')

    try {
      let activeSession = null
      const session = await connectZmkStudio(transportType, {
        onStatus: msg => setStudioStep(msg),
        onLockStateChange: unlocked => {
          setStudioUnlocked(unlocked)
          if (unlocked && activeSession) {
            setStudioUnlockModalOpen(false)
            loadUnlockedStudioKeymap(activeSession)
          }
        },
        onDisconnect: () => {
          studioSessionRef.current = null
          studioSnapshotRef.current = null
          setStudioSession(null)
          setStudioDeviceName('')
          setStudioUnlocked(false)
          setStudioUnlockModalOpen(false)
        }
      })
      activeSession = session
      studioSessionRef.current = session
      setStudioSession(session)
      setStudioDeviceName(session.deviceInfo?.name || 'ZMK Studio Device')
      setStudioUnlocked(session.isUnlocked)

      if (session.isUnlocked) {
        await loadUnlockedStudioKeymap(session)
      } else {
        setStudioConnecting(false)
        setStudioStep('')
        setStudioUnlockModalOpen(true)
      }
    } catch (err) {
      setStudioConnecting(false)
      setStudioStep('')
      if (err.name === 'NotFoundError' || /cancelled/i.test(err.message || '')) {
        return
      }
      setStudioErrorModal({
        title: 'ZMK Studio Connection Failed',
        message: err.message || 'Could not establish an RPC connection with the keyboard.',
        hints: buildStudioHints(transportType, err.message)
      })
    }
  }, [loadUnlockedStudioKeymap, buildStudioHints])

  const handleReloadStudio = useCallback(async () => {
    if (!studioSession?.conn) return
    setStudioErrorModal(null)
    try {
      const unlocked = await getStudioLockState(studioSession.conn)
      setStudioUnlocked(unlocked)
      if (!unlocked) {
        setStudioUnlockModalOpen(true)
        return
      }
      await loadUnlockedStudioKeymap(studioSession)
    } catch (err) {
      setStudioErrorModal({
        title: 'Failed to Refresh ZMK Studio Device',
        message: err.message || 'Could not communicate with the keyboard.',
        hints: buildStudioHints(studioLastTransport, err.message)
      })
    }
  }, [studioSession, loadUnlockedStudioKeymap, buildStudioHints, studioLastTransport])

  return (
    <div className="source-panel">
      <Selector
        id="source"
        label="Source"
        value={source}
        choices={dynamicSourceChoices}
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

      {source === 'github-auth' && (
        <>
          {!ghToken ? (
            <>
              {oauthAvailable && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={beginOAuthLogin}
                >
                  <Icon collection="brands" name="github" />
                  <span>Login with GitHub</span>
                </button>
              )}
              <button
                type="button"
                className={`btn ${oauthAvailable ? '' : 'btn-primary'}`}
                onClick={() => setPatModalOpen(true)}
              >
                <Icon name="key" />
                <span>{oauthAvailable ? 'Or Use Token (PAT)' : 'Connect with GitHub Token (PAT)'}</span>
              </button>
            </>
          ) : (
            <>
              <div style={{ display: 'inline-flex', flexDirection: 'column', gap: '3px' }}>
                <label htmlFor="auth-repo-filter" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  Filter Repos
                </label>
                <input
                  id="auth-repo-filter"
                  type="text"
                  style={{ ...inputStyle, width: '130px' }}
                  value={repoFilter}
                  onChange={e => setRepoFilter(e.target.value)}
                  placeholder="Filter..."
                />
              </div>

              {filteredRepoChoices.length > 0 && (
                <Selector
                  id="auth-repo-select"
                  label="Repository"
                  value={authRepo}
                  choices={filteredRepoChoices}
                  onUpdate={val => setAuthRepo(val)}
                />
              )}

              {authBranches.length > 0 && (
                <Selector
                  id="auth-branch-select"
                  label="Branch"
                  value={authBranch}
                  choices={authBranches.map(b => ({ id: b, name: b }))}
                  onUpdate={val => setAuthBranch(val)}
                />
              )}

              {authKeymapFiles.length > 1 && (
                <Selector
                  id="auth-keymap-select"
                  label="Keymap"
                  value={selectedAuthKeymap}
                  choices={authKeymapFiles.map(f => ({ id: f, name: f }))}
                  onUpdate={file => {
                    setSelectedAuthKeymap(file)
                    loadAuthenticatedRepoKeymap(authRepo, authBranch, file)
                  }}
                />
              )}

              <button
                type="button"
                className="btn"
                disabled={authLoading || !authRepo || !authBranch}
                onClick={() => loadAuthenticatedRepoKeymap(authRepo, authBranch)}
                title="Reload keymap from GitHub"
              >
                <Icon name="sync" />
              </button>

              <button
                type="button"
                className="btn"
                onClick={handleLogout}
                title={ghUser ? `Signed in as @${ghUser.login}` : 'Log out'}
              >
                <Icon name="sign-out-alt" />
                <span>{ghUser ? `@${ghUser.login}` : 'Log out'}</span>
              </button>
            </>
          )}
          {authLoading && (
            <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>Loading...</span>
          )}
          {authError && (
            <span style={{ color: '#d9534f', fontSize: '0.82rem' }}>{authError}</span>
          )}
        </>
      )}

      {source === 'github-public' && (
        <>
          {!addingPublicRepo && savedPublicRepos.length > 0 ? (
            <>
              <Selector
                id="public-repo-select"
                label="Repository"
                value={repoInput}
                choices={savedPublicRepos.map(r => ({ id: r, name: r }))}
                onUpdate={repo => {
                  const perRepoBranch = localStorage.getItem(`keymap_editor_public_branch:${repo}`) || undefined
                  setRepoInput(repo)
                  handleLoadPublicRepo(perRepoBranch, repo)
                }}
              />
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setRepoInput('')
                  setRepoError(null)
                  setAddingPublicRepo(true)
                }}
                title="Add another public GitHub repository"
              >
                <Icon name="plus" />
                <span>Add Repo</span>
              </button>
            </>
          ) : (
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
                  autoFocus={addingPublicRepo && savedPublicRepos.length > 0}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={loadingRepo || !repoInput.trim()}
                onClick={() => handleLoadPublicRepo()}
              >
                {loadingRepo ? 'Loading...' : 'Load Repo'}
              </button>
              {savedPublicRepos.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const fallbackRepo = localStorage.getItem(PUBLIC_REPO_KEY) || savedPublicRepos[0] || ''
                    setRepoInput(fallbackRepo)
                    setRepoError(null)
                    setAddingPublicRepo(false)
                  }}
                >
                  Cancel
                </button>
              )}
            </>
          )}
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
          {publicKeymapFiles.length > 1 && (
            <Selector
              id="public-keymap-select"
              label="Keymap"
              value={selectedPublicKeymap}
              choices={publicKeymapFiles.map(f => ({ id: f, name: f }))}
              onUpdate={file => {
                setSelectedPublicKeymap(file)
                handleLoadPublicRepo(selectedBranch || undefined, repoInput, file)
              }}
            />
          )}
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

      {source === 'filesystem' && (
        <>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenFolder}
          >
            <Icon name="folder-open" />
            <span>{fsState ? 'Switch Folder' : 'Open Config Folder'}</span>
          </button>
          {fsState?.keymapFiles?.length > 1 && (
            <Selector
              id="fs-keymap-select"
              label="Keymap"
              value={fsSelectedPath}
              choices={fsState.keymapFiles.map(f => ({ id: f.path, name: f.path }))}
              onUpdate={async path => {
                setFsSelectedPath(path)
                const found = fsState.keymapFiles.find(f => f.path === path)
                if (found) {
                  const loaded = await loadKeymapFromLocalFiles(fsState.allFiles, found)
                  emitSelection('filesystem', loaded)
                }
              }}
            />
          )}
          {fsError && (
            <span style={{ color: '#d9534f', fontSize: '0.82rem' }}>{fsError}</span>
          )}
        </>
      )}

      {source === 'zmk-studio' && (
        <>
          {!studioSession ? (
            <>
              {isWebSerialSupported() && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={studioConnecting}
                  onClick={() => handleConnectStudio('serial')}
                >
                  <Icon name="plug" />
                  <span>{studioConnecting ? 'Connecting…' : 'Connect USB (Serial)'}</span>
                </button>
              )}
              {isWebBluetoothSupported() && (
                <button
                  type="button"
                  className="btn"
                  disabled={studioConnecting}
                  onClick={() => handleConnectStudio('ble')}
                >
                  <Icon collection="brands" name="bluetooth-b" />
                  <span>Connect BLE</span>
                </button>
              )}
            </>
          ) : (
            <>
              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                {studioDeviceName} ({studioUnlocked ? 'Unlocked' : 'Locked'})
              </span>
              {!studioUnlocked && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStudioUnlockModalOpen(true)}
                >
                  Unlock
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={studioConnecting}
                onClick={handleReloadStudio}
                title="Reload live keymap from keyboard"
              >
                <Icon name="sync-alt" />
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleDisconnectStudio}
              >
                Disconnect
              </button>
            </>
          )}
          {studioConnecting && studioStep && (
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>{studioStep}</span>
              <button
                type="button"
                className="btn"
                style={{ fontSize: '0.74rem', padding: '2px 8px' }}
                onClick={handleDisconnectStudio}
              >
                Cancel
              </button>
            </span>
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

      {studioUnlockModalOpen && studioSession && (
        <Modal
          ariaLabelledBy="studio-unlock-title"
          onClose={() => setStudioUnlockModalOpen(false)}
        >
          <div style={{ padding: '18px 22px', width: 'min(90vw, 480px)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 id="studio-unlock-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              Unlock {studioDeviceName} to Continue
            </h2>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Connected to your keyboard, but ZMK Studio is currently <strong>locked</strong>. Press your <code>&amp;studio_unlock</code> key on the keyboard — your keymap will load automatically once unlocked.
            </p>
            <a
              href="https://zmk.dev/docs/keymaps/behaviors/studio-unlock"
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: '0.84rem', color: 'var(--selection)' }}
            >
              ZMK Docs: Studio Unlock Behavior →
            </a>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button type="button" className="btn" onClick={handleDisconnectStudio}>
                Disconnect
              </button>
              <button type="button" className="btn btn-primary" onClick={handleReloadStudio}>
                Check Unlock Status
              </button>
            </div>
          </div>
        </Modal>
      )}

      {studioErrorModal && (
        <Modal
          ariaLabelledBy="studio-error-title"
          onClose={() => setStudioErrorModal(null)}
        >
          <div style={{ padding: '18px 22px', width: 'min(90vw, 520px)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 id="studio-error-title" style={{ margin: 0, fontSize: '1.1rem', color: '#d9534f' }}>
                {studioErrorModal.title}
              </h2>
              <button type="button" className="btn" onClick={() => setStudioErrorModal(null)}>
                Close
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 600 }}>
              {studioErrorModal.message}
            </p>
            {studioErrorModal.hints?.length > 0 && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-subtle)' }}>
                <strong style={{ fontSize: '0.8rem', display: 'block', marginBottom: '6px' }}>Troubleshooting Tips:</strong>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {studioErrorModal.hints.map((hint, idx) => <li key={idx}>{hint}</li>)}
                </ul>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn" onClick={() => setStudioErrorModal(null)}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setStudioErrorModal(null)
                  handleConnectStudio(studioLastTransport)
                }}
              >
                Retry Connection
              </button>
            </div>
          </div>
        </Modal>
      )}

      {patModalOpen && (
        <Modal
          ariaLabelledBy="pat-modal-title"
          onClose={() => setPatModalOpen(false)}
        >
          <div style={{ padding: '18px 20px', width: 'min(88vw, 460px)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 id="pat-modal-title" style={{ margin: 0, fontSize: '1.1rem' }}>
              Connect with GitHub Personal Access Token
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Create a Fine-Grained Personal Access Token on GitHub scoped to your ZMK config repository (Contents: Read-only, or Read &amp; Write if you want to commit changes). Your token stays in your browser&apos;s local storage.
            </p>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.85rem', fontWeight: 600 }}>
              GitHub Token
              <input
                type="password"
                style={inputStyle}
                placeholder="github_pat_..."
                value={patInput}
                onChange={e => setPatInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleSavePat() }}
                autoFocus
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn" onClick={() => setPatModalOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!patInput.trim()}
                onClick={handleSavePat}
              >
                Connect
              </button>
            </div>
          </div>
        </Modal>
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
              Keyboard Physical Layout Preset
              <select
                style={inputStyle}
                value={pastePresetId}
                onChange={e => setPastePresetId(e.target.value)}
              >
                <option value="auto">Auto-detect grid (or use pasted JSON below)</option>
                {KEYBOARD_LAYOUT_PRESETS.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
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
  onSelect: PropTypes.func.isRequired,
  refreshSignal: PropTypes.number
}

export default KeyboardPicker
