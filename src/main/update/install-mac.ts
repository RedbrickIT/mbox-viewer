import { app } from 'electron'
import { execFile, spawn } from 'node:child_process'
import { constants } from 'node:fs'
import { access, mkdir, mkdtemp, readdir, rename, rm } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { isNewer } from './release'

// Electron's built-in autoUpdater needs a Developer ID signature, which these builds don't
// have, so the app bundle is replaced directly instead.

const run = promisify(execFile)

/** <name>.app/Contents/MacOS/<executable> → <name>.app */
const bundlePath = () => resolve(process.execPath, '../../..')

const plistValue = async (bundle: string, key: string) =>
  (await run('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', join(bundle, 'Contents/Info.plist')])).stdout.trim()

/** Throws if the app can't be replaced where it is, so we find out before downloading. */
export async function assertReplaceable(): Promise<void> {
  const bundle = bundlePath()
  // macOS runs quarantined apps from a random read-only location until they are moved.
  if (bundle.includes('/AppTranslocation/')) {
    throw new Error('Move MBOX Viewer to your Applications folder and reopen it to install updates')
  }
  try {
    await access(bundle, constants.W_OK)
    await access(dirname(bundle), constants.W_OK)
  } catch {
    throw new Error(`You don't have permission to update the app in ${dirname(bundle)}`)
  }
}

async function verifyBundle(bundle: string): Promise<void> {
  await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle]).catch(() => {
    throw new Error('The update is damaged')
  })
  const [id, currentId, version] = await Promise.all([
    plistValue(bundle, 'CFBundleIdentifier'),
    plistValue(bundlePath(), 'CFBundleIdentifier'),
    plistValue(bundle, 'CFBundleShortVersionString')
  ])
  if (id !== currentId) throw new Error('The update contains a different app')
  // Guards against a release published without bumping the version in package.json, which
  // would otherwise prompt for the same update on every launch.
  if (!isNewer(version, app.getVersion())) throw new Error(`The update contains version ${version}, which isn't newer`)
}

/** Copies the app out of the disk image at `dmg` into `destDir` and returns its path. */
async function extractApp(dmg: string, destDir: string): Promise<string> {
  const mount = join(dirname(dmg), 'mount')
  await mkdir(mount, { recursive: true })
  await run('/usr/bin/hdiutil', ['attach', dmg, '-nobrowse', '-noautoopen', '-readonly', '-mountpoint', mount])
  try {
    const name = (await readdir(mount)).find((f) => f.endsWith('.app'))
    if (!name) throw new Error('The update does not contain an app')
    const dest = join(destDir, 'new.app')
    await run('/usr/bin/ditto', [join(mount, name), dest])
    return dest
  } finally {
    await run('/usr/bin/hdiutil', ['detach', mount, '-force']).catch((err) => console.error('Could not unmount update', err))
  }
}

/** Swaps the running app for the one in `dmg`. The caller must quit the app once this resolves. */
export async function installMac(dmg: string): Promise<void> {
  const bundle = bundlePath()
  // Staged next to the app so both renames below stay on one volume and are atomic.
  const staging = await mkdtemp(join(dirname(bundle), `.${basename(bundle, '.app')}-update-`))
  const previous = join(staging, 'previous.app')
  let swapping = false
  try {
    const next = await extractApp(dmg, staging)
    await verifyBundle(next)
    await rename(bundle, previous)
    swapping = true
    try {
      await rename(next, bundle)
    } catch (err) {
      await rename(previous, bundle)
      swapping = false
      throw err
    }
  } catch (err) {
    // If the rollback failed, staging holds the only copy of the app, so leave it alone.
    if (!swapping) await rm(staging, { recursive: true, force: true })
    throw err
  }

  // Outlives this process: waits for it to exit, opens the new version, removes the old one.
  const script = 'while kill -0 "$1" 2>/dev/null; do sleep 0.1; done; open "$2"; rm -rf "$3"'
  spawn('/bin/sh', ['-c', script, 'sh', String(process.pid), bundle, staging], { detached: true, stdio: 'ignore' }).unref()
}
