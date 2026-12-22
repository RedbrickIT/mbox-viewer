import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, shell, type MenuItemConstructorOptions } from 'electron'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { ExportFormat, FilterQuery } from '@shared/types'
import { compileFilter, sortMessages } from '@shared/filter'
import { Mailbox } from './mbox'
import { exportBaseName, exportMany, renderExport, sanitizeFilename } from './export'
import { registerUpdateIpc } from './update'
import icon from '../../resources/icon.png?asset'

const isMac = process.platform === 'darwin'
let win: BrowserWindow | null = null
let mailbox: Mailbox | null = null
let loadAbort: AbortController | null = null
let pendingOpen: string | null = null

const recentFile = () => join(app.getPath('userData'), 'recent.json')

async function getRecent(): Promise<string[]> {
  try {
    const list = JSON.parse(await readFile(recentFile(), 'utf8')) as string[]
    return list.filter((p) => existsSync(p))
  } catch {
    return []
  }
}

async function addRecent(path: string) {
  const list = [path, ...(await getRecent()).filter((p) => p !== path)].slice(0, 8)
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(recentFile(), JSON.stringify(list))
  if (isMac) app.addRecentDocument(path)
}

function overlayColors() {
  const dark = nativeTheme.shouldUseDarkColors
  return { color: dark ? '#141416' : '#f7f7f8', symbolColor: dark ? '#e4e4e7' : '#3f3f46', height: 44 }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 560,
    show: false,
    title: 'MBOX Viewer',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#141416' : '#ffffff',
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    trafficLightPosition: { x: 16, y: 15 },
    ...(isMac ? {} : { titleBarOverlay: overlayColors() }),
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      plugins: true
    }
  })

  win.once('ready-to-show', () => win?.show())
  win.on('closed', () => (win = null))

  // Links clicked inside emails open in the default browser / mail client.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (url !== win?.webContents.getURL()) {
      e.preventDefault()
      if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url)
    }
  })
  win.webContents.on('did-finish-load', () => {
    if (pendingOpen) {
      win?.webContents.send('app:open-file', pendingOpen)
      pendingOpen = null
    }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function requestOpen(path: string) {
  if (win && !win.webContents.isLoading()) {
    win.webContents.send('app:open-file', path)
    if (win.isMinimized()) win.restore()
    win.focus()
  } else {
    pendingOpen = path
  }
}

async function showOpenDialog(): Promise<string | null> {
  const res = await dialog.showOpenDialog(win!, {
    properties: ['openFile'],
    filters: [
      { name: 'Mailbox', extensions: ['mbox', 'mbx', 'eml', 'txt'] },
      { name: 'All files', extensions: ['*'] }
    ]
  })
  return res.canceled ? null : res.filePaths[0]
}

function buildMenu() {
  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Open…',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const p = await showOpenDialog()
            if (p) requestOpen(p)
          }
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ type: 'separator' as const }, { role: 'reload' as const }, { role: 'toggleDevTools' as const }])
      ]
    },
    { role: 'windowMenu' }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function registerIpc() {
  ipcMain.handle('dialog:open', () => showOpenDialog())
  ipcMain.handle('recent:list', () => getRecent())

  ipcMain.handle('mbox:load', async (e, path: string) => {
    loadAbort?.abort()
    const abort = new AbortController()
    loadAbort = abort
    const box = new Mailbox(path)
    const info = await box.load((p) => {
      if (!e.sender.isDestroyed()) e.sender.send('mbox:progress', p)
    }, abort.signal)
    if (abort.signal.aborted) throw new Error('aborted')
    mailbox = box
    loadAbort = null
    void addRecent(path)
    win?.setRepresentedFilename?.(path)
    return info
  })

  ipcMain.handle('mbox:cancel', () => {
    loadAbort?.abort()
    loadAbort = null
  })

  ipcMain.handle('mbox:filter', (_e, query: FilterQuery) => {
    if (!mailbox) return []
    const test = compileFilter(query)
    const metas = mailbox.entries.filter(test).map((e) => e.meta)
    return sortMessages(metas, query.sort).map((m) => m.id)
  })

  ipcMain.handle('mbox:message', (_e, id: number) => mailbox!.full(id))

  ipcMain.handle('mbox:attachment', async (_e, id: number, index: number) => {
    const a = await mailbox!.attachment(id, index)
    return { filename: a.filename, mimeType: a.mimeType, data: new Uint8Array(a.data) }
  })

  ipcMain.handle('attachment:save', async (_e, id: number, index: number) => {
    const a = await mailbox!.attachment(id, index)
    const res = await dialog.showSaveDialog(win!, { defaultPath: sanitizeFilename(a.filename, 'attachment') })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, a.data)
    return res.filePath
  })

  ipcMain.handle('attachment:saveAll', async (_e, id: number) => {
    const meta = mailbox!.get(id)?.meta
    if (!meta) return null
    const res = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'], buttonLabel: 'Save' })
    if (res.canceled || !res.filePaths[0]) return null
    const used = new Set<string>()
    let count = 0
    for (const m of meta.attachments.filter((a) => !a.inline)) {
      const a = await mailbox!.attachment(id, m.index)
      let name = sanitizeFilename(a.filename, 'attachment')
      for (let n = 2; used.has(name.toLowerCase()); n++) name = name.replace(/(\.[^.]*)?$/, ` (${n})$1`)
      used.add(name.toLowerCase())
      await writeFile(join(res.filePaths[0], name), a.data)
      count++
    }
    return { count, dir: res.filePaths[0] }
  })

  ipcMain.handle('attachment:open', async (_e, id: number, index: number) => {
    const a = await mailbox!.attachment(id, index)
    const dir = await mkdtemp(join(tmpdir(), 'mbox-viewer-'))
    const file = join(dir, sanitizeFilename(a.filename, 'attachment'))
    await writeFile(file, a.data)
    const err = await shell.openPath(file)
    if (err) throw new Error(err)
  })

  ipcMain.handle('export:one', async (_e, id: number, format: ExportFormat) => {
    const meta = mailbox!.get(id)!.meta
    const ext = format === 'html' ? 'html' : format === 'text' ? 'txt' : 'eml'
    const res = await dialog.showSaveDialog(win!, {
      defaultPath: `${exportBaseName(meta.subject, meta.date)}.${ext}`,
      filters: [{ name: ext.toUpperCase(), extensions: [ext] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, await renderExport(mailbox!, id, format))
    return res.filePath
  })

  ipcMain.handle('export:many', async (e, ids: number[], format: ExportFormat) => {
    const res = await dialog.showOpenDialog(win!, {
      properties: ['openDirectory', 'createDirectory'],
      buttonLabel: 'Export'
    })
    if (res.canceled || !res.filePaths[0]) return null
    const dir = res.filePaths[0]
    const count = await exportMany(mailbox!, ids, format, dir, (done) => {
      if (!e.sender.isDestroyed()) e.sender.send('export:progress', { done, total: ids.length })
    })
    return { count, dir }
  })

  ipcMain.handle('shell:reveal', (_e, path: string) => shell.showItemInFolder(path))

  ipcMain.handle('theme:set', (_e, mode: 'light' | 'dark' | 'system') => {
    nativeTheme.themeSource = mode
    if (!isMac && win) win.setTitleBarOverlay(overlayColors())
    win?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#141416' : '#ffffff')
  })
}

const fileFromArgv = (argv: string[]) => argv.slice(1).find((a) => /\.(mbox|mbx|eml)$/i.test(a) && existsSync(a))

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_e, argv) => {
    const file = fileFromArgv(argv)
    if (file) requestOpen(file)
    else if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  app.on('open-file', (e, path) => {
    e.preventDefault()
    requestOpen(path)
  })

  app.whenReady().then(() => {
    app.setName('MBOX Viewer')
    const initial = fileFromArgv(process.argv)
    if (initial) pendingOpen = initial
    nativeTheme.on('updated', () => {
      if (!isMac && win) win.setTitleBarOverlay(overlayColors())
    })
    registerIpc()
    registerUpdateIpc()
    buildMenu()
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (!isMac) app.quit()
  })
}
