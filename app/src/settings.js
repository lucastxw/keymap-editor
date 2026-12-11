export const SETTINGS_STORAGE_KEY = 'keymap_editor_settings'

export const DEFAULT_SETTINGS = {
  displayMode: 'symbols', // 'symbols' | 'raw'
  platform: 'auto', // 'auto' | 'macos' | 'windows' | 'linux'
  compactModChords: true, // Collapse 4-mod -> HYPER, 3-mod -> MEH for display
  resolveLayerNames: true, // Show layer names instead of numbers on &mo/&lt/&to/&tog
  showBehaviorBadges: 'all', // 'all' | 'non-kp' | 'none'
  preferDisplayName: true // Emit `display-name` instead of legacy `label` in .keymap
}

export function detectPlatform () {
  if (typeof navigator === 'undefined') return 'linux'
  const ua = `${navigator.userAgent || ''} ${navigator.platform || ''}`.toLowerCase()
  if (ua.includes('mac') || ua.includes('iphone') || ua.includes('ipad')) return 'macos'
  if (ua.includes('win')) return 'windows'
  return 'linux'
}

export function resolvePlatform (platformSetting) {
  if (!platformSetting || platformSetting === 'auto') {
    return detectPlatform()
  }
  return platformSetting
}

export function loadSettings () {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings (settings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
