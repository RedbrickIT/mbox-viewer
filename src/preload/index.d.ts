import type { ExportFormat, FilterQuery, LoadProgress, MboxInfo, MessageFull } from '../shared/types'

export interface Api {
  platform: string
  openDialog(): Promise<string | null>
  recent(): Promise<string[]>
  load(path: string): Promise<MboxInfo>
  cancelLoad(): Promise<void>
  filter(query: FilterQuery): Promise<number[]>
  message(id: number): Promise<MessageFull>
  attachment(id: number, index: number): Promise<{ filename: string; mimeType: string; data: Uint8Array }>
  saveAttachment(id: number, index: number): Promise<string | null>
  saveAllAttachments(id: number): Promise<{ count: number; dir: string } | null>
  openAttachment(id: number, index: number): Promise<void>
  exportOne(id: number, format: ExportFormat): Promise<string | null>
  exportMany(ids: number[], format: ExportFormat): Promise<{ count: number; dir: string } | null>
  reveal(path: string): Promise<void>
  setTheme(mode: 'light' | 'dark' | 'system'): Promise<void>
  pathForFile(file: File): string
  onProgress(cb: (p: LoadProgress) => void): () => void
  onExportProgress(cb: (p: { done: number; total: number }) => void): () => void
  onOpenFile(cb: (path: string) => void): () => void
}

declare global {
  interface Window {
    api: Api
  }
}
