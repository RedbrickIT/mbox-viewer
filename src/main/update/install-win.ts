import { spawn } from 'node:child_process'
import { once } from 'node:events'

/**
 * Starts the NSIS installer silently over the existing install. It waits for the app to exit
 * and then opens the new version. The caller must quit the app once this resolves.
 */
export async function installWindows(installer: string): Promise<void> {
  const child = spawn(installer, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' })
  await once(child, 'spawn')
  child.unref()
}
