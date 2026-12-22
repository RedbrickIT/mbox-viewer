import { net } from 'electron'

const LATEST_RELEASE_URL = 'https://api.github.com/repos/RedbrickIT/mbox-viewer/releases/latest'

export interface Release {
  version: string
  pageUrl: string
  asset: { url: string; size: number; sha256: string }
}

interface GitHubRelease {
  tag_name: string
  html_url: string
  assets: { name: string; size: number; digest: string | null; browser_download_url: string }[]
}

/** Matches the installers produced by `npm run dist:mac` and `npm run dist:win`. */
function assetPattern(): RegExp | null {
  if (process.platform === 'darwin' && process.arch === 'arm64') return /arm64\.dmg$/i
  if (process.platform === 'win32') return /x64\.exe$/i
  return null
}

function parseVersion(version: string): number[] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version)
  return m && m.slice(1).map(Number)
}

/** Versions that aren't plain x.y.z are never considered newer. */
export function isNewer(candidate: string, current: string): boolean {
  const a = parseVersion(candidate)
  const b = parseVersion(current)
  if (!a || !b) return false
  const i = a.findIndex((n, idx) => n !== b[idx])
  return i !== -1 && a[i] > b[i]
}

/**
 * Returns the latest published release if it is newer than `currentVersion` and has an
 * installer for this platform. GitHub leaves drafts and pre-releases out of "latest".
 */
export async function findUpdate(currentVersion: string): Promise<Release | null> {
  const pattern = assetPattern()
  if (!pattern) return null

  const res = await net.fetch(LATEST_RELEASE_URL, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000)
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GitHub responded with ${res.status}`)

  const release = (await res.json()) as GitHubRelease
  if (!isNewer(release.tag_name, currentVersion)) return null

  const asset = release.assets.find((a) => pattern.test(a.name))
  const sha256 = /^sha256:([0-9a-f]{64})$/i.exec(asset?.digest ?? '')?.[1].toLowerCase()
  if (!asset || !sha256) return null

  return {
    version: release.tag_name.replace(/^v/, ''),
    pageUrl: release.html_url,
    asset: { url: asset.browser_download_url, size: asset.size, sha256 }
  }
}
