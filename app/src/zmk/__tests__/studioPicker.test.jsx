import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const studioMocks = vi.hoisted(() => ({
  connectZmkStudio: vi.fn(),
  disconnectZmkStudio: vi.fn(),
  fetchStudioKeymapData: vi.fn(),
  getStudioLockState: vi.fn()
}))

vi.mock('../studioClient', () => ({
  isWebSerialSupported: () => true,
  isWebBluetoothSupported: () => false,
  connectZmkStudio: studioMocks.connectZmkStudio,
  disconnectZmkStudio: studioMocks.disconnectZmkStudio,
  fetchStudioKeymapData: studioMocks.fetchStudioKeymapData,
  getStudioLockState: studioMocks.getStudioLockState
}))

import KeyboardPicker from '../../Pickers/KeyboardPicker'

describe('KeyboardPicker ZMK Studio source switching', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()

    studioMocks.connectZmkStudio.mockResolvedValue({
      conn: { id: 'mock-conn' },
      transport: { close: vi.fn() },
      deviceInfo: { name: 'Example Split' },
      isUnlocked: true
    })
    studioMocks.fetchStudioKeymapData.mockResolvedValue({
      keyboardName: 'Example Split',
      layout: [{ row: 0, col: 0, x: 0, y: 0, u: 1, h: 1, r: 0, rx: 0, ry: 0 }],
      keymap: {
        layer_names: ['Base'],
        layers: [[{ value: '&kp', params: [{ value: 'A', params: [] }] }]],
        customBehaviors: {}
      },
      studioMeta: { layerIds: [0], studioBehaviors: {}, codeToBehaviorId: {} }
    })
    studioMocks.getStudioLockState.mockResolvedValue(true)
    studioMocks.disconnectZmkStudio.mockResolvedValue(undefined)
  })

  it('keeps Studio connected when switching to another source and restores it on return', async () => {
    const onSelect = vi.fn()
    render(<KeyboardPicker onSelect={onSelect} />)

    const sourceSelect = screen.getByLabelText('Source')
    const studioOpt = Array.from(sourceSelect.options).find(o => o.textContent.includes('ZMK Studio'))
    expect(studioOpt).toBeDefined()

    // Switch to ZMK Studio and connect
    fireEvent.change(sourceSelect, { target: { value: studioOpt.value } })
    fireEvent.click(await screen.findByRole('button', { name: /Connect USB/i }))

    await waitFor(() => {
      expect(screen.getByText(/Example Split \(Unlocked\)/)).toBeInTheDocument()
    })
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({
      source: 'zmk-studio',
      keyboardName: 'Example Split'
    }))

    // Switch away to Demo Presets (index 0)
    onSelect.mockClear()
    fireEvent.change(sourceSelect, { target: { value: '0' } })
    await waitFor(() => {
      expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ source: 'demo' }))
    })
    expect(studioMocks.disconnectZmkStudio).not.toHaveBeenCalled()
    expect(screen.getByRole('option', { name: /Live Keyboard \(ZMK Studio — Connected\)/i })).toBeInTheDocument()

    // Switch back to ZMK Studio -> restores cached keymap & live connection without reconnecting
    onSelect.mockClear()
    fireEvent.change(sourceSelect, { target: { value: studioOpt.value } })
    await waitFor(() => {
      expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({
        source: 'zmk-studio',
        keyboardName: 'Example Split'
      }))
    })
    expect(studioMocks.connectZmkStudio).toHaveBeenCalledTimes(1)
    expect(studioMocks.disconnectZmkStudio).not.toHaveBeenCalled()
    expect(screen.getByText(/Example Split \(Unlocked\)/)).toBeInTheDocument()

    // Explicit Disconnect closes the session cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }))
    await waitFor(() => {
      expect(studioMocks.disconnectZmkStudio).toHaveBeenCalledTimes(1)
    })
    expect(screen.getByRole('button', { name: /Connect USB/i })).toBeInTheDocument()
  })
})
