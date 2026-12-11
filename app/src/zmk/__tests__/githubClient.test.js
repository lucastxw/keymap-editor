import { describe, expect, it, vi } from 'vitest'
import { buildGitHubHeaders, parseRepoInput } from '../githubPublic'
import { extractOAuthTokenFromHash } from '../githubAuth'

describe('githubPublic helpers', () => {
  it('parses owner/repo slugs and full GitHub URLs', () => {
    expect(parseRepoInput('owner/zmk-config')).toBe('owner/zmk-config')
    expect(parseRepoInput('https://github.com/owner/zmk-config.git')).toBe('owner/zmk-config')
    expect(() => parseRepoInput('invalid')).toThrow()
  })

  it('attaches Authorization header only when token is provided', () => {
    expect(buildGitHubHeaders('')).toEqual({})
    expect(buildGitHubHeaders('example-token-123', { Accept: 'application/json' })).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer example-token-123'
    })
  })
})

describe('githubAuth helpers', () => {
  it('extracts #github_token from URL hash, stores it, and strips hash', () => {
    const replaceState = vi.fn()
    const fakeLocation = {
      pathname: '/',
      search: '',
      hash: '#github_token=example-token-123'
    }

    const token = extractOAuthTokenFromHash(fakeLocation, { replaceState })
    expect(token).toBe('example-token-123')
    expect(localStorage.getItem('keymap_editor_gh_token')).toBe('example-token-123')
    expect(replaceState).toHaveBeenCalledWith({}, '', '/')
  })
})
