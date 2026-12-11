import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import BuildStatusBadge from '../Pickers/BuildStatusBadge'
import * as githubAuth from '../zmk/githubAuth'

vi.mock('../zmk/githubAuth', () => ({
  fetchLatestWorkflowRun: vi.fn(),
  fetchWorkflowRunArtifacts: vi.fn(),
  downloadWorkflowArtifact: vi.fn()
}))

describe('BuildStatusBadge', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows passed status, GitHub run link, and firmware download button when authenticated', async () => {
    githubAuth.fetchLatestWorkflowRun.mockResolvedValue({
      id: 42,
      name: 'Build',
      status: 'completed',
      conclusion: 'success',
      headSha: 'abc1234',
      htmlUrl: 'https://github.com/owner/repo/actions/runs/42',
      updatedAt: new Date().toISOString()
    })
    githubAuth.fetchWorkflowRunArtifacts.mockResolvedValue([
      { id: 99, name: 'firmware', expired: false }
    ])
    githubAuth.downloadWorkflowArtifact.mockResolvedValue()

    render(
      <BuildStatusBadge
        repo="owner/repo"
        branch="main"
        token="example-token-123"
        commitCount={0}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Build passed (abc1234)')).toBeTruthy()
    })

    const link = screen.getByRole('link')
    expect(link.getAttribute('href')).toBe('https://github.com/owner/repo/actions/runs/42')

    const downloadBtn = screen.getByRole('button', { name: 'Download firmware' })
    fireEvent.click(downloadBtn)

    await waitFor(() => {
      expect(githubAuth.fetchWorkflowRunArtifacts).toHaveBeenCalledWith('owner/repo', 42, 'example-token-123')
      expect(githubAuth.downloadWorkflowArtifact).toHaveBeenCalledWith('owner/repo', 99, 'firmware', 'example-token-123')
    })
  })

  it('shows running state without download button when workflow is in progress', async () => {
    githubAuth.fetchLatestWorkflowRun.mockResolvedValue({
      id: 43,
      name: 'Build',
      status: 'in_progress',
      conclusion: null,
      headSha: 'def5678',
      htmlUrl: 'https://github.com/owner/repo/actions/runs/43',
      updatedAt: new Date().toISOString()
    })

    render(
      <BuildStatusBadge
        repo="owner/repo"
        branch="main"
        token="example-token-123"
        commitCount={1}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Building (def5678)')).toBeTruthy()
    })

    expect(screen.queryByRole('button', { name: 'Download firmware' })).toBeNull()
  })

  it('shows failure state when latest workflow failed', async () => {
    githubAuth.fetchLatestWorkflowRun.mockResolvedValue({
      id: 44,
      name: 'Build',
      status: 'completed',
      conclusion: 'failure',
      headSha: '999aaaa',
      htmlUrl: 'https://github.com/owner/repo/actions/runs/44',
      updatedAt: new Date().toISOString()
    })

    render(
      <BuildStatusBadge
        repo="owner/repo"
        branch="main"
        commitCount={0}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Build failure (999aaaa)')).toBeTruthy()
    })
    expect(screen.queryByRole('button', { name: 'Download firmware' })).toBeNull()
  })
})
