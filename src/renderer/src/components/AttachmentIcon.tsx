import {
  CalendarDotsIcon,
  EnvelopeSimpleIcon,
  FileArchiveIcon,
  FileAudioIcon,
  FileCodeIcon,
  FileDocIcon,
  FileIcon,
  FilePdfIcon,
  FilePptIcon,
  FileVideoIcon,
  FileXlsIcon,
  ImageIcon,
  type IconProps
} from '@phosphor-icons/react'
import { categorize, type AttachmentCategory } from '@shared/attachments'

const ICONS: Record<AttachmentCategory, React.ComponentType<IconProps>> = {
  image: ImageIcon,
  pdf: FilePdfIcon,
  document: FileDocIcon,
  spreadsheet: FileXlsIcon,
  presentation: FilePptIcon,
  archive: FileArchiveIcon,
  audio: FileAudioIcon,
  video: FileVideoIcon,
  calendar: CalendarDotsIcon,
  text: FileCodeIcon,
  email: EnvelopeSimpleIcon,
  other: FileIcon
}

export const CATEGORY_COLORS: Record<AttachmentCategory, string> = {
  image: 'text-sky-500',
  pdf: 'text-red-500',
  document: 'text-blue-500',
  spreadsheet: 'text-emerald-500',
  presentation: 'text-orange-500',
  archive: 'text-amber-600',
  audio: 'text-pink-500',
  video: 'text-violet-500',
  calendar: 'text-indigo-500',
  text: 'text-zinc-500',
  email: 'text-teal-500',
  other: 'text-muted-foreground'
}

export function CategoryIcon({ category, ...props }: { category: AttachmentCategory } & IconProps) {
  const Icon = ICONS[category]
  return <Icon weight="duotone" {...props} />
}

export function AttachmentIcon({ mimeType, filename, ...props }: { mimeType: string; filename: string } & IconProps) {
  const category = categorize(mimeType, filename)
  return <CategoryIcon category={category} {...props} />
}
