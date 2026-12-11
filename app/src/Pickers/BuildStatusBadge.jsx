import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import Icon from '../Common/Icon'
import Spinner from '../Common/Spinner'
import {
  downloadWorkflowArtifact,
  fetchLatestWorkflowRun,
  fetchWorkflowRunArtifacts
} from '../zmk/githubAuth'

const IN_PROGRESS_STATUSES = new Set([
  'queued',
  'in_progress',
  'waiting',
  'pending',
  'requested'
])

function formatRelativeTime (isoDate) {
  if (!isoDate) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000))
  if (diffSec < 60) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  return `${diffDay}d ago`
}

export default function BuildStatusBadge ({ repo, branch, token, commitCount }) {
  const [run, setRun] = useState(null)
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState(null)

  const refreshStatus = useCallback(async () => {
    if (!repo || !branch) return
    setLoading(true)
    setError(null)
    try {
      const latest = await fetchLatestWorkflowRun(repo, branch, token)
      setRun(latest)
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to fetch build status')
    } finally {
      setLoading(false)
    }
  }, [repo, branch, token])

  // Fetch on mount / repo / branch / commitCount change
  useEffect(() => {
    if (!repo || !branch) {
      setRun(null)
      return
    }

    let cancelled = false
    let followUpTimer = null

    const load = async () => {
      if (cancelled) return
      await refreshStatus()
    }
    load()

    // GitHub Actions can take 2-3 seconds after a commit to register the new run
    if (commitCount > 0) {
      followUpTimer = setTimeout(() => {
        if (!cancelled) refreshStatus()
      }, 3000)
    }

    return () => {
      cancelled = true
      if (followUpTimer) clearTimeout(followUpTimer)
    }
  }, [repo, branch, commitCount, refreshStatus])

  // Poll every 8s while a build is queued or in progress
  useEffect(() => {
    if (!run || !IN_PROGRESS_STATUSES.has(run.status)) return undefined
    const timer = setTimeout(() => {
      refreshStatus()
    }, 8000)
    return () => clearTimeout(timer)
  }, [run, refreshStatus])

  const handleDownloadFirmware = useCallback(async () => {
    if (!run || !repo || !token) return
    setDownloading(true)
    try {
      const artifacts = await fetchWorkflowRunArtifacts(repo, run.id, token)
      const validArtifact = artifacts.find(a => !a.expired)
      if (!validArtifact) {
        window.open(run.htmlUrl, '_blank', 'noopener,noreferrer')
        return
      }
      await downloadWorkflowArtifact(repo, validArtifact.id, validArtifact.name, token)
    } catch {
      window.open(run.htmlUrl, '_blank', 'noopener,noreferrer')
    } finally {
      setDownloading(false)
    }
  }, [run, repo, token])

  if (!repo || !branch) return null

  const isRunning = Boolean(run && IN_PROGRESS_STATUSES.has(run.status))
  const isSuccess = Boolean(run && !isRunning && run.conclusion === 'success')
  const isFailure = Boolean(run && !isRunning && run.conclusion && run.conclusion !== 'success')

  let stateClass = 'build-status-neutral'
  if (isRunning) stateClass = 'build-status-running'
  else if (isSuccess) stateClass = 'build-status-success'
  else if (isFailure || error) stateClass = 'build-status-failure'

  const statusText = loading && !run
    ? 'Checking build…'
    : error
      ? 'Build check failed'
      : !run
        ? 'No builds'
        : isRunning
          ? `Building${run.headSha ? ` (${run.headSha})` : ''}`
          : isSuccess
            ? `Build passed${run.headSha ? ` (${run.headSha})` : ''}`
            : `Build ${run.conclusion || 'failed'}${run.headSha ? ` (${run.headSha})` : ''}`

  const timeLabel = run?.updatedAt ? formatRelativeTime(run.updatedAt) : ''

  return (
    <div className={`build-status-group ${stateClass}`} data-testid="build-status-badge">
      {run?.htmlUrl ? (
        <a
          href={run.htmlUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="build-status-link"
          title={`${run.name || 'GitHub Actions'}: ${run.conclusion || run.status}${timeLabel ? ` (${timeLabel})` : ''} — Click to view on GitHub`}
        >
          {isRunning || (loading && !run) ? (
            <Spinner />
          ) : isSuccess ? (
            <Icon name="check-circle" />
          ) : (
            <Icon name="times-circle" />
          )}
          <span className="build-status-label">{statusText}</span>
          {timeLabel && <span className="build-status-time">{timeLabel}</span>}
        </a>
      ) : (
        <span className="build-status-link" title={error || 'No GitHub Actions workflow runs found for this branch'}>
          {loading ? <Spinner /> : <Icon name={error ? 'exclamation-circle' : 'clock'} />}
          <span className="build-status-label">{statusText}</span>
        </span>
      )}

      {isSuccess && token && (
        <button
          type="button"
          className="build-status-action"
          onClick={handleDownloadFirmware}
          disabled={downloading}
          title="Download compiled firmware artifact (.zip)"
          aria-label="Download firmware"
        >
          {downloading ? <Spinner /> : <Icon name="download" />}
        </button>
      )}

      <button
        type="button"
        className="build-status-action"
        onClick={refreshStatus}
        disabled={loading}
        title="Refresh GitHub Actions build status"
        aria-label="Refresh build status"
      >
        <Icon name="sync-alt" className={loading ? 'fa-spin' : ''} />
      </button>
    </div>
  )
}

BuildStatusBadge.propTypes = {
  repo: PropTypes.string,
  branch: PropTypes.string,
  token: PropTypes.string,
  commitCount: PropTypes.number
}

BuildStatusBadge.defaultProps = {
  repo: '',
  branch: '',
  token: '',
  commitCount: 0
}
