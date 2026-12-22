import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'

function on<T>(channel: string, cb: (payload: T) => void) {
  const listener = (_e: IpcRendererEvent, payload: T) => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api = {
  platform: process.platform,
  openDialog: () => ipcRenderer.invoke('dialog:open'),
  recent: () => ipcRenderer.invoke('recent:list'),
  load: (path: string) => ipcRenderer.invoke('mbox:load', path),
  cancelLoad: () => ipcRenderer.invoke('mbox:cancel'),
  filter: (query: unknown) => ipcRenderer.invoke('mbox:filter', query),
  message: (id: number) => ipcRenderer.invoke('mbox:message', id),
  attachment: (id: number, index: number) => ipcRenderer.invoke('mbox:attachment', id, index),
  saveAttachment: (id: number, index: number) => ipcRenderer.invoke('attachment:save', id, index),
  saveAllAttachments: (id: number) => ipcRenderer.invoke('attachment:saveAll', id),
  openAttachment: (id: number, index: number) => ipcRenderer.invoke('attachment:open', id, index),
  exportOne: (id: number, format: string) => ipcRenderer.invoke('export:one', id, format),
  exportMany: (ids: number[], format: string) => ipcRenderer.invoke('export:many', ids, format),
  reveal: (path: string) => ipcRenderer.invoke('shell:reveal', path),
  setTheme: (mode: string) => ipcRenderer.invoke('theme:set', mode),
  checkForUpdate: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  cancelUpdate: () => ipcRenderer.invoke('update:cancel'),
  pathForFile: (file: File) => webUtils.getPathForFile(file),
  onProgress: (cb: (p: unknown) => void) => on('mbox:progress', cb),
  onExportProgress: (cb: (p: unknown) => void) => on('export:progress', cb),
  onUpdateProgress: (cb: (p: unknown) => void) => on('update:progress', cb),
  onOpenFile: (cb: (path: string) => void) => on('app:open-file', cb)
}

contextBridge.exposeInMainWorld('api', api)
