// The download buttons link to the latest release page. When GitHub answers, point them
// straight at the installers instead, so they never need updating by hand.
const INSTALLERS = { mac: /arm64\.dmg$/i, windows: /x64\.exe$/i }

const button = (os) => document.querySelector(`[data-download="${os}"]`)

if (/windows/i.test(navigator.userAgent)) {
  button('windows').classList.replace('outline', 'primary')
  button('mac').classList.replace('primary', 'outline')
  button('mac').before(button('windows'))
}

fetch('https://api.github.com/repos/RedbrickIT/mbox-viewer/releases/latest')
  .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
  .then((release) => {
    for (const [os, pattern] of Object.entries(INSTALLERS)) {
      const asset = release.assets.find((a) => pattern.test(a.name))
      if (asset) button(os).href = asset.browser_download_url
    }
    document.querySelector('[data-version]').textContent = `Free. Version ${release.tag_name.replace(/^v/, '')}.`
  })
  .catch(() => {})

document.querySelector('[data-copy]').addEventListener('click', async ({ currentTarget: el }) => {
  try {
    await navigator.clipboard.writeText(el.previousElementSibling.textContent)
    el.textContent = 'Copied'
  } catch {
    getSelection().selectAllChildren(el.previousElementSibling)
    el.textContent = 'Selected'
  }
  setTimeout(() => (el.textContent = 'Copy'), 2000)
})
