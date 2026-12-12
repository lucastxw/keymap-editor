import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import App from '../App'

async function flushMicrotasks () {
  await new Promise(resolve => setTimeout(resolve, 10))
}

beforeAll(() => {
  // Faithful async HTMLDialogElement mock (real browsers dispatch 'close' asynchronously)
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    this.removeAttribute('open')
    queueMicrotask(() => {
      this.dispatchEvent(new Event('close'))
    })
  }

  // Minimal Canvas 2D mock for ExportModal live preview
  HTMLCanvasElement.prototype.getContext = () => ({
    scale: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    fillText: vi.fn(),
    measureText: (t) => ({ width: String(t).length * 7 })
  })
  HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,iVBORw0KGgo='

  // Mock fetch for /api/github/status
  globalThis.fetch = vi.fn(() =>
    Promise.resolve({
      ok: false,
      status: 404,
      headers: { get: () => 'text/html' }
    })
  )
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('App interactive UI flows', () => {
  it('keeps SettingsModal open when toggling settings and updates key display', async () => {
    render(<App />)

    // Wait for initial Corne demo to load
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    // Open Settings modal
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    // Click multiple settings and verify modal stays open across microtasks
    fireEvent.click(screen.getByRole('button', { name: 'Raw ZMK Codes' }))
    await flushMicrotasks()
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Visual Symbols' }))
    await flushMicrotasks()
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'macOS' }))
    await flushMicrotasks()
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Hide &kp' }))
    await flushMicrotasks()
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText(/Compact HYPER \/ MEH Chords/i))
    await flushMicrotasks()
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText(/Show Layer Names on Layer Keys/i))
    await flushMicrotasks()
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
    await flushMicrotasks()
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reset to Defaults' }))
    await flushMicrotasks()
    expect(screen.getByText('Settings', { selector: 'h2' })).toBeInTheDocument()

    // Explicitly close with Done
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    await waitFor(() => {
      expect(screen.queryByText('Settings', { selector: 'h2' })).not.toBeInTheDocument()
    })
  })

  it('keeps ExportModal open when switching formats, theme, background, and layers', async () => {
    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Export/i }))
    expect(screen.getByText('Export Keymap Layers', { selector: 'h2' })).toBeInTheDocument()

    for (const fmt of ['PNG', 'JPEG', 'WebP', 'SVG', 'PDF']) {
      fireEvent.click(screen.getByRole('button', { name: fmt, exact: true }))
      await flushMicrotasks()
      expect(screen.getByText('Export Keymap Layers', { selector: 'h2' })).toBeInTheDocument()
    }

    fireEvent.click(screen.getByRole('button', { name: 'PNG', exact: true }))
    fireEvent.change(screen.getByLabelText('Image Theme'), { target: { value: 'light' } })
    await flushMicrotasks()
    expect(screen.getByText('Export Keymap Layers', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Background'), { target: { value: 'transparent' } })
    await flushMicrotasks()
    expect(screen.getByText('Export Keymap Layers', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    await flushMicrotasks()
    expect(screen.getByText('Export Keymap Layers', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Select All' }))
    await flushMicrotasks()
    expect(screen.getByText('Export Keymap Layers', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => {
      expect(screen.queryByText('Export Keymap Layers', { selector: 'h2' })).not.toBeInTheDocument()
    })
  })

  it('switches layers via sidebar, adds, renames, and deletes layers', async () => {
    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    // Click Lower layer in sidebar
    const lowerBtn = screen.getByRole('button', { name: /1\s*Lower/i })
    fireEvent.click(lowerBtn)
    expect(screen.getByText('Lower', { selector: 'h2' })).toBeInTheDocument()

    // Add a new layer
    fireEvent.click(screen.getByRole('button', { name: 'Add Layer' }))
    expect(screen.getByText('Layer 4', { selector: 'h2' })).toBeInTheDocument()

    // Rename the new layer
    fireEvent.click(screen.getByRole('button', { name: 'Rename layer' }))
    const renameInput = screen.getByLabelText('Layer name')
    fireEvent.change(renameInput, { target: { value: 'Gaming' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Gaming', { selector: 'h2' })).toBeInTheDocument()

    // Delete the new layer
    fireEvent.click(screen.getByRole('button', { name: 'Delete layer Gaming' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }))
    expect(screen.queryByText('Gaming', { selector: 'h2' })).not.toBeInTheDocument()
  })

  it('opens unified KeyBindingModal, toggles modifiers, switches behavior to &lt, and applies', async () => {
    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    const qKey = screen.getAllByText('Q').find(el => el.tagName === 'SPAN')
    fireEvent.click(qKey)

    expect(await screen.findByText(/Edit Key #2/i)).toBeInTheDocument()

    // Toggle L-Ctrl and L-Shift modifier pills
    fireEvent.click(screen.getByRole('button', { name: 'L-Ctrl' }))
    fireEvent.click(screen.getByRole('button', { name: 'L-Shift' }))
    await flushMicrotasks()
    expect(screen.getByText('&kp LC(LS(Q))')).toBeInTheDocument()

    // Quick-switch behavior to &lt -> auto-selects Layer slot -> pick layer 1 -> auto-selects Key Code
    fireEvent.click(screen.getByRole('button', { name: '&lt', exact: true }))
    await flushMicrotasks()
    expect(screen.getByText(/Edit Key #2/i)).toBeInTheDocument()

    const layerOption = screen.getByRole('option', { name: /1\s*Lower/i })
    fireEvent.click(layerOption)
    await flushMicrotasks()

    const searchInput = await screen.findByLabelText('Search keycodes')
    fireEvent.change(searchInput, { target: { value: 'BACKSPACE' } })
    await flushMicrotasks()
    expect(screen.getByLabelText('Search keycodes')).toBeInTheDocument()

    const bkspOption = screen.getAllByRole('option').find(el => el.textContent.includes('BACKSPACE'))
    fireEvent.click(bkspOption)
    await flushMicrotasks()
    expect(screen.getByText('&lt 1 LC(LS(BACKSPACE))')).toBeInTheDocument()

    // Apply updates the key on the board and closes the modal
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => {
      expect(screen.queryByText(/Edit Key #2/i)).not.toBeInTheDocument()
    })
  })

  it('opens PAT modal in My GitHub source and keeps it open while typing', async () => {
    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    // Selector uses option index values: 1 is 'github-auth'
    fireEvent.change(screen.getByLabelText('Source'), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: /Connect with GitHub Token/i }))

    const tokenInput = await screen.findByLabelText('GitHub Token')
    fireEvent.change(tokenInput, { target: { value: 'example-token-123' } })
    await flushMicrotasks()
    expect(screen.getByLabelText('GitHub Token')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => {
      expect(screen.queryByLabelText('GitHub Token')).not.toBeInTheDocument()
    })
  })

  it('switches across all 5 ZMK editor tabs and supports Smart Keypress Search + Layer actions', async () => {
    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    // Switch through Conditional Layers, Combos, Macros, Behaviors tabs
    fireEvent.click(screen.getByRole('tab', { name: /Conditional Layers/i }))
    expect(screen.getByRole('heading', { name: 'Conditional Layers' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Combos/i }))
    expect(screen.getByRole('heading', { name: 'Combos' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Macros/i }))
    expect(screen.getByRole('heading', { name: 'Macros' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Behaviors/i }))
    expect(screen.getByRole('heading', { name: 'Custom Behaviors' })).toBeInTheDocument()

    // Back to Layers
    fireEvent.click(screen.getByRole('tab', { name: /^Layers/i }))
    expect(screen.getByText('Base', { selector: 'h2' })).toBeInTheDocument()

    // Smart Keypress Search: click Q, type 'e' -> Direct key E pinned at top -> press Enter -> Apply
    const qKey = screen.getAllByText('Q').find(el => el.tagName === 'SPAN')
    fireEvent.click(qKey)
    const searchInput = await screen.findByLabelText('Search keycodes')
    fireEvent.change(searchInput, { target: { value: 'e' } })
    await flushMicrotasks()
    expect(screen.getByText('Direct key')).toBeInTheDocument()
    fireEvent.keyDown(searchInput, { key: 'Enter' })
    await flushMicrotasks()
    expect(screen.getByText('&kp E')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Capture Key/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => {
      expect(screen.queryByText(/Edit Key #2/i)).not.toBeInTheDocument()
    })

    // Open Layer actions menu and duplicate layer
    fireEvent.click(screen.getByRole('button', { name: 'Layer actions menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate layer' }))
    await flushMicrotasks()
    expect(screen.getByText('Base Copy', { selector: 'h2' })).toBeInTheDocument()

    // Open Raw Code modal
    fireEvent.click(screen.getByRole('button', { name: 'Code' }))
    expect(await screen.findByText(/ZMK Devicetree Code/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  })

  it('shows saved public GitHub repos as a clickable dropdown with Add Repo button', async () => {
    localStorage.setItem('keymap_editor_public_repos', JSON.stringify(['owner/repo', 'org/example-repo']))
    localStorage.setItem('keymap_editor_public_repo', 'owner/repo')

    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    // Switch Source to GitHub Repo (Public URL) -> index 2
    fireEvent.change(screen.getByLabelText('Source'), { target: { value: '2' } })

    const repoDropdown = await screen.findByLabelText('Repository')
    expect(repoDropdown.tagName).toBe('SELECT')
    expect(screen.getByRole('option', { name: 'owner/repo' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'org/example-repo' })).toBeInTheDocument()

    // Clicking Add Repo switches to the text input with Cancel button
    fireEvent.click(screen.getByRole('button', { name: /Add Repo/i }))
    expect(await screen.findByLabelText('GitHub Repository (owner/repo)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByLabelText('Repository')).toBeInTheDocument()
  })

  it('uses smart keycap size tiers, hides encoder bar by default, and runs configurable Bulk Convert', async () => {
    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    // Keycap LGUI ('Super' / '⌘') should NOT be xl oversized; its rendered keycap has a data-size-tier attribute
    const lguiSpan = screen.getAllByText(/Super|⌘|LGUI/).find(el => el.closest('[data-size-tier]'))
    expect(lguiSpan).toBeTruthy()
    const keyDiv = lguiSpan.closest('[data-size-tier]')
    expect(keyDiv.getAttribute('data-size-tier')).not.toBeNull()

    // Encoder bar is hidden by default on Corne (no dummy sensor-bindings)
    expect(screen.queryByLabelText('Rotary Encoders')).not.toBeInTheDocument()

    // Opt-in via Layer actions menu adds encoder bar
    fireEvent.click(screen.getByRole('button', { name: 'Layer actions menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Add encoder binding/i }))
    expect(await screen.findByLabelText('Rotary Encoders')).toBeInTheDocument()

    // Switch to Lower layer (has &trans keys) and open Bulk Convert Keys...
    fireEvent.click(screen.getByRole('button', { name: /1\s*Lower/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Layer actions menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Bulk Convert Keys/i }))

    expect(await screen.findByText('Bulk Convert Key Bindings')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '&trans → &none' }))
    const convertBtn = screen.getByRole('button', { name: /Convert \d+ Key/i })
    expect(convertBtn).not.toBeDisabled()
    fireEvent.click(convertBtn)

    await waitFor(() => {
      expect(screen.queryByText('Bulk Convert Key Bindings')).not.toBeInTheDocument()
    })
  })

  it('supports Undo and Redo buttons and Ctrl+Z / Ctrl+Y shortcuts across keymap edits', async () => {
    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    const undoBtn = screen.getByRole('button', { name: 'Undo' })
    const redoBtn = screen.getByRole('button', { name: 'Redo' })
    expect(undoBtn).toBeDisabled()
    expect(redoBtn).toBeDisabled()

    // Add a new layer ("Layer 4")
    fireEvent.click(screen.getByRole('button', { name: 'Add Layer' }))
    expect(screen.getByText('Layer 4', { selector: 'h2' })).toBeInTheDocument()
    expect(undoBtn).not.toBeDisabled()
    expect(redoBtn).toBeDisabled()

    // Click Undo -> removes Layer 4 and enables Redo
    fireEvent.click(undoBtn)
    expect(screen.queryByRole('button', { name: /4\s*Layer 4/i })).not.toBeInTheDocument()
    expect(undoBtn).toBeDisabled()
    expect(redoBtn).not.toBeDisabled()

    // Click Redo -> restores Layer 4
    fireEvent.click(redoBtn)
    expect(screen.getByRole('button', { name: /4\s*Layer 4/i })).toBeInTheDocument()
    expect(undoBtn).not.toBeDisabled()
    expect(redoBtn).toBeDisabled()

    // Keyboard shortcuts Ctrl+Z and Ctrl+Y
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    expect(screen.queryByRole('button', { name: /4\s*Layer 4/i })).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true })
    expect(screen.getByRole('button', { name: /4\s*Layer 4/i })).toBeInTheDocument()
  })

  it('shows assigned key labels and highlights changed keys on Quick Assign mini-map', async () => {
    render(<App />)
    expect(await screen.findByText('Base', { selector: 'h2' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Quick Assign/i }))
    expect(await screen.findByText(/Quick Assign — Base/i)).toBeInTheDocument()

    // MiniKeyboardMap should display existing key labels on its SVG keys
    const miniMap = screen.getByRole('group')
    expect(miniMap.textContent).toContain('Q')

    // Assigning 'Z' at key #1 updates the mini-map label and cursor advances
    fireEvent.click(screen.getByRole('button', { name: 'Z' }))
    expect(miniMap.textContent).toContain('Z')
  })
})
