import { net } from 'electron'
import { createHash } from 'node:crypto'
import { open } from 'node:fs/promises'
import type { Release } from './release'

/** Downloads a release asset to `dest`, rejecting if it doesn't match GitHub's published digest. */
export async function downloadAsset(
  asset: Release['asset'],
  dest: string,
  onProgress: (received: number) => void,
  signal: AbortSignal
): Promise<void> {
  const res = await net.fetch(asset.url, { cache: 'no-store', signal })
  if (!res.ok || !res.body) throw new Error(`The download failed (${res.status})`)

  const hash = createHash('sha256')
  const file = await open(dest, 'w')
  let received = 0
  let lastReport = 0
  try {
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      signal.throwIfAborted()
      await file.writeFile(chunk)
      hash.update(chunk)
      received += chunk.byteLength
      if (Date.now() - lastReport > 100) {
        lastReport = Date.now()
        onProgress(received)
      }
    }
  } finally {
    await file.close()
  }
  signal.throwIfAborted()
  onProgress(received)

  if (hash.digest('hex') !== asset.sha256) {
    throw new Error('The downloaded update is incomplete or damaged')
  }
}
