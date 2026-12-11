import axios from 'axios'
import { buildGitHubHeaders } from './githubPublic'

const GITHUB_API = 'https://api.github.com'
const TOKEN_STORAGE_KEY = 'keymap_editor_gh_token'

export function getStoredGitHubToken () {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || ''
}

export function setStoredGitHubToken (token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

/**
 * Extract `#github_token=...` from the URL hash after OAuth redirect and clean the URL.
 * @returns {string | null}
 */
export function extractOAuthTokenFromHash (locationObj = window.location, historyObj = window.history) {
  const hash = locationObj?.hash || ''
  if (!hash.startsWith('#')) return null

  const params = new URLSearchParams(hash.slice(1))
  const token = params.get('github_token')
  if (!token) return null

  params.delete('github_token')
  const remaining = params.toString()
  const cleanUrl = `${locationObj.pathname}${locationObj.search}${remaining ? `#${remaining}` : ''}`
  historyObj?.replaceState?.({}, '', cleanUrl)
  setStoredGitHubToken(token)
  return token
}

export async function checkOAuthAvailable () {
  try {
    const res = await fetch('./api/github/status', { cache: 'no-store' })
    if (!res.ok) return false
    const contentType = res.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) return false
    const data = await res.json()
    return Boolean(data?.oauthConfigured)
  } catch {
    return false
  }
}

export function beginOAuthLogin () {
  window.location.href = './api/github/authorize'
}

export async function fetchAuthenticatedUser (token) {
  const { data } = await axios.get(`${GITHUB_API}/user`, {
    headers: buildGitHubHeaders(token)
  })
  return data
}

export async function fetchUserRepos (token) {
  const { data } = await axios.get(
    `${GITHUB_API}/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member`,
    { headers: buildGitHubHeaders(token) }
  )
  return data
}

export async function fetchRepoBranches (repoFullName, token) {
  const { data } = await axios.get(
    `${GITHUB_API}/repos/${repoFullName}/branches?per_page=100`,
    { headers: buildGitHubHeaders(token) }
  )
  return data.map(b => b.name)
}

function encodeBase64Utf8 (text) {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

export async function commitKeymapToRepo ({
  repo,
  branch,
  filePath,
  content,
  message = 'Update keymap via ZMK Keymap Editor',
  token
}) {
  const headers = buildGitHubHeaders(token)
  const fileUrl = `${GITHUB_API}/repos/${repo}/contents/${filePath}`

  const { data: existing } = await axios.get(
    `${fileUrl}?ref=${encodeURIComponent(branch)}`,
    { headers }
  )

  const { data: result } = await axios.put(
    fileUrl,
    {
      message,
      content: encodeBase64Utf8(content),
      sha: existing.sha,
      branch
    },
    { headers }
  )

  return result
}

export async function fetchLatestWorkflowRun (repo, branch, token) {
  const headers = buildGitHubHeaders(token)
  const { data } = await axios.get(
    `${GITHUB_API}/repos/${repo}/actions/runs?branch=${encodeURIComponent(branch)}&per_page=1`,
    { headers }
  )
  const run = data?.workflow_runs?.[0]
  if (!run) return null

  return {
    id: run.id,
    name: run.name,
    status: run.status,
    conclusion: run.conclusion,
    headSha: run.head_sha ? run.head_sha.slice(0, 7) : '',
    htmlUrl: run.html_url,
    createdAt: run.created_at,
    updatedAt: run.updated_at
  }
}

export async function fetchWorkflowRunArtifacts (repo, runId, token) {
  const headers = buildGitHubHeaders(token)
  const { data } = await axios.get(
    `${GITHUB_API}/repos/${repo}/actions/runs/${runId}/artifacts`,
    { headers }
  )
  return data?.artifacts || []
}

export async function downloadWorkflowArtifact (repo, artifactId, artifactName, token) {
  const headers = buildGitHubHeaders(token)
  const { data: blob } = await axios.get(
    `${GITHUB_API}/repos/${repo}/actions/artifacts/${artifactId}/zip`,
    { headers, responseType: 'blob' }
  )

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${artifactName || 'firmware'}.zip`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
