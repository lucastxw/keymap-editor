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

export function isFileSystemAccessSupported () {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'
}

async function collectFilesFromDir (dirHandle, prefix = '') {
  const results = []
  for await (const [name, handle] of dirHandle.entries()) {
    const path = prefix ? `${prefix}/${name}` : name
    if (handle.kind === 'file') {
      results.push({ name, path, handle })
    } else if (handle.kind === 'directory' && (name === 'config' || prefix === '')) {
      const nested = await collectFilesFromDir(handle, path)
      results.push(...nested)
    }
  }
  return results
}

export async function openLocalConfigFolder () {
  if (!isFileSystemAccessSupported()) {
    throw new Error('Your browser does not support the File System Access API. Try Chromium/Edge or use Local Files.')
  }

  const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' })
  const allFiles = await collectFilesFromDir(dirHandle)
  const keymapFiles = allFiles.filter(f => f.name.endsWith('.keymap') || f.name === 'keymap.json')

  if (keymapFiles.length === 0) {
    throw new Error('No .keymap or keymap.json files found in the selected folder.')
  }

  return { dirHandle, allFiles, keymapFiles }
}

export async function loadKeymapFromLocalFiles (allFiles, targetFile) {
  const keymapFileObj = await targetFile.handle.getFile()
  const keymapText = await keymapFileObj.text()

  let keymap
  let rawDts = null
  if (targetFile.name.endsWith('.keymap')) {
    const parsed = parseKeymapDts(keymapText)
    keymap = parsed.keymap
    rawDts = parsed.rawDts
  } else {
    keymap = parseKeymapJson(JSON.parse(keymapText))
  }

  const baseName = targetFile.name.replace(/\.(keymap|json)$/, '')
  const layoutEntry =
    allFiles.find(f => f.name === `${baseName}.json`) ||
    allFiles.find(f => f.name === 'info.json') ||
    allFiles.find(f => f.name.endsWith('.json') && f.name !== 'keymap.json')

  const confEntry =
    allFiles.find(f => f.name === `${baseName}.conf`) ||
    allFiles.find(f => f.name.endsWith('.conf'))
  const allConfEntries = allFiles.filter(f => f.name.endsWith('.conf'))
  const westEntry = allFiles.find(f => f.name === 'west.yml')
  const buildYamlEntry = allFiles.find(f => f.name === 'build.yaml')
  const kconfigDefEntry = allFiles.find(f => f.name === 'Kconfig.defconfig')
  const overlayEntry =
    allFiles.find(f => f.name === `${baseName}.overlay` || f.name === `${baseName}.dtsi`) ||
    allFiles.find(f => f.name.endsWith('.overlay') || f.name.endsWith('.dtsi'))

  const allConfFiles = await Promise.all(
    allConfEntries.map(async f => ({
      name: f.name,
      path: f.path,
      text: await (await f.handle.getFile()).text()
    }))
  )
  const confText = (confEntry && allConfFiles.find(f => f.name === confEntry.name)?.text) || allConfFiles[0]?.text || ''
  const westText = westEntry ? await (await westEntry.handle.getFile()).text() : ''
  const buildYamlText = buildYamlEntry ? await (await buildYamlEntry.handle.getFile()).text() : ''
  const kconfigDefconfigText = kconfigDefEntry ? await (await kconfigDefEntry.handle.getFile()).text() : ''
  const overlayText = overlayEntry ? await (await overlayEntry.handle.getFile()).text() : ''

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

  if (layoutEntry) {
    try {
      const layoutFile = await layoutEntry.handle.getFile()
      const parsedLayouts = parseLayoutJsonAll(JSON.parse(await layoutFile.text()))
      layouts = parsedLayouts.layouts
      layoutNames = parsedLayouts.layoutNames
      activeLayoutName = parsedLayouts.defaultLayoutName
      layout = layouts[activeLayoutName]
    } catch (err) {
      layoutWarning = `Could not parse ${layoutEntry.name} (${err.message}); using auto-generated grid layout.`
      layout = generateFallbackLayout(keymap.layers[0]?.length || 0)
    }
  } else {
    const dtsLayout =
      (overlayText && (parsePhysicalLayoutDts(overlayText) || parseMatrixTransformDts(overlayText))) ||
      (rawDts && (parsePhysicalLayoutDts(rawDts) || parseMatrixTransformDts(rawDts)))
    if (dtsLayout) {
      layout = dtsLayout
    } else {
      layoutWarning = `No info.json or ${baseName}.json found; using auto-generated grid layout.`
      layout = generateFallbackLayout(keymap.layers[0]?.length || 0)
    }
  }

  return {
    keyboardName: targetFile.path,
    fileName: targetFile.name,
    fileHandle: targetFile.handle,
    layout,
    layouts,
    layoutNames,
    activeLayoutName,
    keymap,
    rawDts,
    confFile: confEntry ? { name: confEntry.name, path: confEntry.path, text: confText, handle: confEntry.handle } : null,
    allConfFiles,
    buildYamlText,
    kconfigDefconfigText,
    overlayText,
    westFile: westEntry ? { name: westEntry.name, path: westEntry.path, text: westText, handle: westEntry.handle } : null,
    layoutWarning
  }
}

export async function writeKeymapToLocalHandle (fileHandle, content) {
  const writable = await fileHandle.createWritable()
  await writable.write(content)
  await writable.close()
}
