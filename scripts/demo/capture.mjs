// Runs the real app on the demo mailbox and saves the website's screenshots to web/images.
//   npm run screenshots
// Run it on macOS, on a Retina display, and leave the window alone while it works.
// Pass --keep-open to leave the demo running and explore it.
import { app, BrowserWindow } from 'electron'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { buildMailbox, certificateHtml, reportHtml } from './mailbox.mjs'

const root = resolve(import.meta.dirname, '../..')
const WIDTH = 1320
const HEIGHT = 830
const outDir = join(root, 'web/images')
const work = mkdtempSync(join(tmpdir(), 'mbox-demo-'))
app.setPath('userData', join(work, 'profile'))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function pdf(html) {
  const w = new BrowserWindow({ show: false })
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  const data = await w.webContents.printToPDF({ pageSize: 'A4' })
  w.destroy()
  return data
}

/**
 * Crops a capture and encodes it as WebP. Electron captures the page but not what macOS draws
 * over it, so this adds the window buttons (at the app's own trafficLightPosition) and rounds
 * the corners of full-window shots.
 */
function encode(source, crop) {
  const scale = source.width / WIDTH
  const canvas = new OffscreenCanvas(crop.width * scale, crop.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  if (crop.width === WIDTH && crop.height === HEIGHT) {
    ctx.roundRect(0, 0, WIDTH, HEIGHT, 12)
    ctx.clip()
  }
  ctx.translate(-crop.x, -crop.y)
  ctx.drawImage(source, 0, 0, WIDTH, HEIGHT)
  for (const [i, color] of ['#ff5f57', '#febc2e', '#28c840'].entries()) {
    ctx.beginPath()
    ctx.arc(22 + i * 20, 21, 6, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  return canvas.convertToBlob({ type: 'image/webp', quality: 0.9 })
}

async function main() {
  await app.whenReady()
  await import(join(root, 'out/main/index.js'))
  let win
  while (!(win = BrowserWindow.getAllWindows()[0])) await sleep(50)
  const js = (code) => win.webContents.executeJavaScript(code, true)
  if (win.webContents.isLoading()) await new Promise((r) => win.webContents.once('did-finish-load', r))

  const box = join(work, 'Gull Rock Lighthouse.mbox')
  writeFileSync(box, buildMailbox({ report: await pdf(reportHtml), certificate: await pdf(certificateHtml) }))
  mkdirSync(outDir, { recursive: true })

  win.setContentSize(WIDTH, HEIGHT)
  win.center()
  const theme = async (mode) => {
    await js(`localStorage.setItem('theme', '${mode}')`)
    win.webContents.reload()
    await new Promise((r) => win.webContents.once('did-finish-load', r))
    await sleep(300)
    win.webContents.send('app:open-file', box)
    await sleep(1500)
  }
  const click = async (x, y) => {
    for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 })
    await sleep(350)
  }
  /** Clicks the center of the first element matching `selector` whose text includes `text`. */
  const clickOn = async (selector, text = '') => {
    const find = `(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.textContent.includes(${JSON.stringify(text)}));
      if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] })()`
    let p = null
    for (let tries = 0; !p && tries < 40; tries++) {
      p = await js(find).catch(() => null)
      if (!p) await sleep(100)
    }
    if (!p) throw new Error(`Nothing to click: ${selector} ${text}`)
    await click(...p)
  }
  const search = async (text) => {
    await clickOn('input[placeholder=Search]')
    await js(`document.querySelector('input[placeholder=Search]').select()`)
    if (text) await win.webContents.insertText(text)
    else win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
    await sleep(500)
  }
  const park = () => win.webContents.sendInputEvent({ type: 'mouseMove', x: 700, y: 4 })
  const encoder = new BrowserWindow({ show: false })
  await encoder.loadURL('data:text/html,')
  /** Saves the window, or parts of it given as { name: crop }, to web/images. */
  const shot = async (name, crops = { [name]: {} }) => {
    await sleep(600)
    const url = (await win.webContents.capturePage()).toDataURL()
    for (const [file, crop] of Object.entries(crops)) {
      const base64 = await encoder.webContents.executeJavaScript(`(async () => {
        const WIDTH = ${WIDTH}, HEIGHT = ${HEIGHT}
        ${encode}
        const img = new Image(); img.src = ${JSON.stringify(url)}; await img.decode()
        const blob = await encode(img, ${JSON.stringify({ x: 0, y: 0, width: WIDTH, height: HEIGHT, ...crop })})
        return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob) })
      })()`)
      writeFileSync(join(outDir, `${file}.webp`), Buffer.from(base64, 'base64'))
      console.log('saved', file)
    }
  }
  const openMessage = (subject) => clickOn('[data-index] button', subject)

  await theme('light')
  if (process.argv.includes('--keep-open')) return

  await openMessage('Gerald: findings')
  park()
  await shot('inbox', { inbox: {}, 'inbox-narrow': { x: 662, y: 44, width: 658, height: 786 } })

  await clickOn('article button', 'gerald-report.pdf')
  await sleep(2500)
  park()
  await shot('preview')
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
  await sleep(400)

  // The menus are, in order: sort, export results, export message, theme.
  await js(`[...document.querySelectorAll('button[aria-haspopup=menu]')][2].setAttribute('data-export', '')`)
  await clickOn('[data-export]')
  await shot('export', { export: { x: 662, y: 0, width: 658, height: 436 } })
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
  await sleep(400)

  await search('has:pdf after:2025-06-01')
  await openMessage('Your lamp passed')
  await shot('search', { search: { x: 262, y: 0, width: 1058, height: 640 } })
  await search('')

  // Everything about Gerald, nothing from Gerald.
  await clickOn('.bg-sidebar button:not([title])', 'Gerald')
  await clickOn('[title="gerald@gullrock.example"] + button')
  await js(`document.querySelector('.bg-sidebar .overflow-y-auto').scrollBy(0, 14)`)
  await openMessage('Fwd: Complaint')
  park()
  await shot('filter', { filter: { width: 660 } })

  await theme('dark')
  await openMessage('This week: a big one')
  park()
  await shot('dark', { dark: { x: 662, y: 0, width: 658, height: 436 } })
  app.exit(0)
}

main().catch((err) => {
  console.error(err)
  app.exit(1)
})
