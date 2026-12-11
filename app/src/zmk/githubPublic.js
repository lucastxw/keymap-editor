import axios from 'axios'
import {
  generateFallbackLayout,
  parseKeymapDts,
  parseKeymapJson,
  parseLayoutJson
} from './parser'

const GITHUB_API = 'https://api.github.com'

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

export async function fetchPublicRepoInfo (repoInput) {
  const repo = parseRepoInput(repoInput)
  const [{ data: meta }, { data: branches }] = await Promise.all([
    axios.get(`${GITHUB_API}/repos/${repo}`),
    axios.get(`${GITHUB_API}/repos/${repo}/branches`)
  ])

  return {
    repo,
    defaultBranch: meta.default_branch,
    branches: branches.map(b => b.name)
  }
}

export async function fetchPublicRepoKeymap (repoInput, branch) {
  const repo = parseRepoInput(repoInput)
  const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : ''
  const { data: configFiles } = await axios.get(
    `${GITHUB_API}/repos/${repo}/contents/config${refQuery}`
  )

  if (!Array.isArray(configFiles)) {
    throw new Error(`No config/ directory found in ${repo}.`)
  }

  const keymapFile =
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

  const keymapResponse = await axios.get(keymapFile.download_url, {
    responseType: 'text',
    transformResponse: [data => data]
  })

  let keymap
  let rawDts = null
  if (keymapFile.name.endsWith('.keymap')) {
    const parsed = parseKeymapDts(keymapResponse.data)
    keymap = parsed.keymap
    rawDts = parsed.rawDts
  } else {
    keymap = parseKeymapJson(JSON.parse(keymapResponse.data))
  }

  let layout
  let layoutWarning = null
  if (layoutFile) {
    try {
      const layoutResponse = await axios.get(layoutFile.download_url)
      layout = parseLayoutJson(layoutResponse.data)
    } catch (err) {
      layoutWarning = `Could not parse ${layoutFile.name} (${err.message}); using auto-generated grid layout.`
      layout = generateFallbackLayout(keymap.layers[0]?.length || 0)
    }
  } else {
    layoutWarning = `No info.json or ${baseName}.json found in config/; using auto-generated grid layout.`
    layout = generateFallbackLayout(keymap.layers[0]?.length || 0)
  }

  return {
    keyboardName: `${repo} (${baseName})`,
    fileName: keymapFile.name,
    layout,
    keymap,
    rawDts,
    layoutWarning
  }
}
