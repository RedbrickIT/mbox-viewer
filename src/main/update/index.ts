import { app, ipcMain } from 'electron'
import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { UpdateInfo, UpdateProgress } from '@shared/types'
import { downloadAsset } from './download'
import { assertReplaceable, installMac } from './install-mac'
import { installWindows } from './install-win'
import { findUpdate, type Release } from './release'

const isMac = process.platform === 'darwin'
const downloadDir = () => join(app.getPath('userData'), 'update')

let checked = false
let available: Release | null = null
let installAbort: AbortController | null = null

/** Looks for an update the first time it is called, then returns null until the next launch. */
async function checkOnce(): Promise<UpdateInfo | null> {
  if (checked || !app.isPackaged) return null
  checked = true
  // Left over from the previous update.
  await rm(downloadDir(), { recursive: true, force: true }).catch(() => {})
  try {
    available = await findUpdate(app.getVersion())
  } catch (err) {
    // Being offline shouldn't bother the user; the next launch tries again.
    console.error('Update check failed', err)
  }
  return available && { version: available.version, currentVersion: app.getVersion(), releaseUrl: available.pageUrl }
}

async function install(onProgress: (p: UpdateProgress) => void, signal: AbortSignal): Promise<void> {
  if (!available) throw new Error('No update is available')
  const { asset } = available
  if (isMac) await assertReplaceable()

  await rm(downloadDir(), { recursive: true, force: true })
  await mkdir(downloadDir(), { recursive: true })
  const file = join(downloadDir(), isMac ? 'update.dmg' : 'update.exe')
  await downloadAsset(asset, file, (received) => onProgress({ phase: 'downloading', received, total: asset.size }), signal)

  onProgress({ phase: 'installing' })
  await (isMac ? installMac(file) : installWindows(file))
  app.quit()
}

export function registerUpdateIpc() {
  ipcMain.handle('update:check', () => checkOnce())

  ipcMain.handle('update:install', async (e) => {
    if (installAbort) throw new Error('An update is already being installed')
    const abort = new AbortController()
    installAbort = abort
    // Closing the window cancels the download, so the app never restarts out of nowhere.
    const onDestroyed = () => abort.abort()
    e.sender.once('destroyed', onDestroyed)
    try {
      await install((p) => {
        if (!e.sender.isDestroyed()) e.sender.send('update:progress', p)
      }, abort.signal)
    } finally {
      installAbort = null
      if (!e.sender.isDestroyed()) e.sender.removeListener('destroyed', onDestroyed)
    }
  })

  ipcMain.handle('update:cancel', () => installAbort?.abort())
}
