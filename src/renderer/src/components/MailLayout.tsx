import { useRef, useState } from 'react'
import type { PanelImperativeHandle } from 'react-resizable-panels'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Sidebar } from './Sidebar'
import { MessageList } from './MessageList'
import { MessageView } from './MessageView'

export function MailLayout({ onBrowse, onClose }: { onBrowse: () => void; onClose: () => void }) {
  const sidebar = useRef<PanelImperativeHandle | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const toggleSidebar = () => {
    const p = sidebar.current
    if (!p) return
    if (p.isCollapsed()) p.expand()
    else p.collapse()
  }

  return (
    <ResizablePanelGroup orientation="horizontal" className="h-full">
      <ResizablePanel
        id="sidebar"
        panelRef={sidebar}
        defaultSize={240}
        minSize={190}
        maxSize={380}
        collapsible
        collapsedSize={0}
        className="bg-sidebar"
        onResize={(size) => setCollapsed(size.inPixels < 1)}
      >
        <Sidebar onBrowse={onBrowse} onClose={onClose} />
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel id="list" defaultSize={400} minSize={320} maxSize={680}>
        <MessageList onToggleSidebar={toggleSidebar} sidebarCollapsed={collapsed} />
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel id="view" minSize={380}>
        <MessageView />
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
