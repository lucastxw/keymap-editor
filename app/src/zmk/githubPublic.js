import axios from 'axios'
import {
  generateFallbackLayout,
  parseKeymapDts,
  parseKeymapJson,
  parseLayoutJsonAll
} from './parser'
import {
  parseKeymapSensorsDts,
  parseMatrixTransformDts,
  parsePhysicalLayoutDts
} from './dtsLayoutParser'

const GITHUB_API = 'https://api.github.com'

export function buildGitHubHeaders (token, extra = {}) {
  const headers = { ...extra }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

export function parseRepoInput (input) {
  const trimmed = String(input || '').trim()
  const urlMatch = trimmed.match(/github\.com\/([^/]+)\/([^/#?]+)/i)
  if (urlMatch) {
    return `${urlMatch[1]}/${urlMatch[2].replace(/\.git$/, '')}`
  }
  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/)
  if (slugMatch) {
    return `${slugMatch[1]}/${slugMatch[2].replace(/\.git$/, '')}`
  }
  throw new Error('Enter a GitHub repository as "owner/repo" or a full GitHub URL.')
}

export async function fetchPublicRepoInfo (repoInput, token) {
  const repo = parseRepoInput(repoInput)
  const headers = buildGitHubHeaders(token)
  const [{ data: meta }, { data: branches }] = await Promise.all([
    axios.get(`${GITHUB_API}/repos/${repo}`, { headers }),
    axios.get(`${GITHUB_API}/repos/${repo}/branches?per_page=100`, { headers })
  ])

  return {
    repo,
    defaultBranch: meta.default_branch,
    branches: branches.map(b => b.name)
  }
}

async function fetchGitHubFileText (file, token) {
  if (token && file.url) {
    const res = await axios.get(file.url, {
      headers: buildGitHubHeaders(token, { Accept: 'application/vnd.github.raw+json' }),
      responseType: 'text',
      transformResponse: [data => data]
    })
    return res.data
  }

  const res = await axios.get(file.download_url, {
    responseType: 'text',
    transformResponse: [data => data]
  })
  return res.data
}

export async function fetchPublicRepoKeymap (repoInput, branch, token, preferredFileName = '') {
  const repo = parseRepoInput(repoInput)
  const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : ''
  const headers = buildGitHubHeaders(token)

  const { data: configFiles } = await axios.get(
    `${GITHUB_API}/repos/${repo}/contents/config${refQuery}`,
    { headers }
  )

  if (!Array.isArray(configFiles)) {
    throw new Error(`No config/ directory found in ${repo}.`)
  }

  const availableKeymapFiles = configFiles
    .filter(f => f.type === 'file' && (f.name.endsWith('.keymap') || f.name === 'keymap.json'))
    .map(f => f.name)

  const keymapFile =
    (preferredFileName && configFiles.find(f => f.type === 'file' && f.name === preferredFileName)) ||
    configFiles.find(f => f.type === 'file' && f.name.endsWith('.keymap')) ||
    configFiles.find(f => f.type === 'file' && f.name === 'keymap.json')

  if (!keymapFile) {
    throw new Error(`No .keymap or keymap.json file found in ${repo}/config/.`)
  }

  const baseName = keymapFile.name.replace(/\.(keymap|json)$/, '')
  const layoutFile =
    configFiles.find(f => f.type === 'file' && f.name === `${baseName}.json`) ||
    configFiles.find(f => f.type === 'file' && f.name === 'info.json') ||
    configFiles.find(f => f.type === 'file' && f.name.endsWith('.json') && f.name !== 'keymap.json')

  const keymapText = await fetchGitHubFileText(keymapFile, token)

  let keymap
  let rawDts = null
  if (keymapFile.name.endsWith('.keymap')) {
    const parsed = parseKeymapDts(keymapText)
    keymap = parsed.keymap
    rawDts = parsed.rawDts
  } else {
    keymap = parseKeymapJson(JSON.parse(keymapText))
  }

  const confFile =
    configFiles.find(f => f.type === 'file' && f.name === `${baseName}.conf`) ||
    configFiles.find(f => f.type === 'file' && f.name.endsWith('.conf'))
  const allConfMeta = configFiles.filter(f => f.type === 'file' && f.name.endsWith('.conf'))
  const westFile = configFiles.find(f => f.type === 'file' && f.name === 'west.yml')
  const kconfigDefFile = configFiles.find(f => f.type === 'file' && f.name === 'Kconfig.defconfig')
  const overlayFile =
    configFiles.find(f => f.type === 'file' && (f.name === `${baseName}.overlay` || f.name === `${baseName}.dtsi`)) ||
    configFiles.find(f => f.type === 'file' && (f.name.endsWith('.overlay') || f.name.endsWith('.dtsi')))

  const [allConfFiles, westText, overlayText, kconfigDefconfigText, buildYamlText] = await Promise.all([
    Promise.all(
      allConfMeta.map(async f => ({
        name: f.name,
        path: f.path,
        text: await fetchGitHubFileText(f, token).catch(() => '')
      }))
    ),
    westFile ? fetchGitHubFileText(westFile, token).catch(() => '') : Promise.resolve(''),
    overlayFile ? fetchGitHubFileText(overlayFile, token).catch(() => '') : Promise.resolve(''),
    kconfigDefFile ? fetchGitHubFileText(kconfigDefFile, token).catch(() => '') : Promise.resolve(''),
    axios
      .get(`${GITHUB_API}/repos/${repo}/contents/build.yaml${refQuery}`, {
        headers: buildGitHubHeaders(token, { Accept: 'application/vnd.github.raw+json' }),
        responseType: 'text',
        transformResponse: [data => data]
      })
      .then(res => res.data || '')
      .catch(() => '')
  ])

  const confText = (confFile && allConfFiles.find(f => f.name === confFile.name)?.text) || allConfFiles[0]?.text || ''

  if (overlayText) {
    const sensorNames = parseKeymapSensorsDts(overlayText)
    if (sensorNames.length > 0) {
      keymap = { ...keymap, sensor_names: sensorNames }
    }
  }

  let layout
  let layouts = {}
  let layoutNames = []
  let activeLayoutName = 'default'
  let layoutWarning = null
  if (layoutFile) {
    try {
      const layoutText = await fetchGitHubFileText(layoutFile, token)
      const parsedLayouts = parseLayoutJsonAll(JSON.parse(layoutText))
      layouts = parsedLayouts.layouts
      layoutNames = parsedLayouts.layoutNames
      activeLayoutName = parsedLayouts.defaultLayoutName
      layout = layouts[activeLayoutName]
    } catch (err) {
      layoutWarning = `Could not parse ${layoutFile.name} (${err.message}); using auto-generated grid layout.`
      layout = generateFallbackLayout(keymap.layers[0]?.length || 0)
    }
  } else {
    const dtsLayout =
      (overlayText && (parsePhysicalLayoutDts(overlayText) || parseMatrixTransformDts(overlayText))) ||
      (rawDts && (parsePhysicalLayoutDts(rawDts) || parseMatrixTransformDts(rawDts)))
    if (dtsLayout) {
      layout = dtsLayout
    } else {
      layoutWarning = `No info.json or ${baseName}.json found in config/; using auto-generated grid layout.`
      layout = generateFallbackLayout(keymap.layers[0]?.length || 0)
    }
  }

  return {
    keyboardName: `${repo} (${baseName})`,
    fileName: keymapFile.name,
    filePath: keymapFile.path,
    availableKeymapFiles,
    repo,
    branch,
    layout,
    layouts,
    layoutNames,
    activeLayoutName,
    keymap,
    rawDts,
    confFile: confFile ? { name: confFile.name, path: confFile.path, text: confText } : null,
    allConfFiles,
    buildYamlText,
    kconfigDefconfigText,
    overlayText,
    westFile: westFile ? { name: westFile.name, path: westFile.path, text: westText } : null,
    layoutWarning
  }
}
