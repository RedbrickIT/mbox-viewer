import type { Address } from '@shared/types'
import { cn } from '@/lib/utils'
import { hue, initials } from '@/lib/format'

export function Avatar({ address, className }: { address: Address; className?: string }) {
  const h = hue(address.address || address.name)
  return (
    <div
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full text-[0.8em] font-semibold tracking-tight text-white select-none',
        className
      )}
      style={{ background: `linear-gradient(140deg, oklch(0.72 0.13 ${h}), oklch(0.56 0.15 ${(h + 25) % 360}))` }}
    >
      {initials(address)}
    </div>
  )
}
