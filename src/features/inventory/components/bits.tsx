import { cn } from "cn"
import { ScissorsIcon } from "lucide-react"

import { StatusBadge } from "@/components/data-display/status-badge"
import { Tag } from "@/components/data-display/tag"
import { getCategory, plantLabel } from "@/features/inventory/config"
import { movementTypes, poStatus } from "@/features/inventory/meta"
import type { CategoryId, MovementType, PlantId, PoStatus } from "@/features/inventory/types"
import { formatCount } from "@/lib/format"
import { tones } from "@/lib/tones"

/** Category icon + label. */
export function CategoryBadge({ category, className }: { category: CategoryId; className?: string }) {
  const { icon: Icon, label } = getCategory(category)
  return (
    <Tag variant="soft" shape="square" font="sans" className={cn("gap-1.5", className)}>
      <Icon className="size-3.5!" />
      {label}
    </Tag>
  )
}

export function PlantBadge({ plant }: { plant: PlantId }) {
  return (
    <StatusBadge appearance="outline" tone={plant === "PUN" ? "brand" : "info"}>
      {plantLabel(plant)}
    </StatusBadge>
  )
}

export function OffcutTag() {
  return (
    <Tag tone="warning" variant="soft" shape="square" size="sm" uppercase>
      <ScissorsIcon /> Offcut
    </Tag>
  )
}

export function PoStatusTag({ status }: { status: PoStatus }) {
  return <StatusBadge tone={poStatus[status].tone}>{poStatus[status].label}</StatusBadge>
}

export function MovementTag({ type }: { type: MovementType }) {
  const { label, tone, icon: Icon } = movementTypes[type]
  return (
    <Tag tone={tone} variant="soft" shape="square" font="sans" className="gap-1.5">
      <Icon className="size-3.5!" />
      {label}
    </Tag>
  )
}

/**
 * Free vs assigned split for one stock line. The bar is green for free and
 * blue for assigned; the availability check only uses the free part.
 */
export function AvailabilityMeter({
  free,
  assigned,
  className,
}: {
  free: number
  assigned: number
  className?: string
}) {
  const total = free + assigned
  const freePct = total ? (free / total) * 100 : 0
  return (
    <div className={cn("w-36 space-y-1.5", className)}>
      <div
        className="flex h-1.5 overflow-hidden rounded-full bg-neutral-soft"
        role="img"
        aria-label={`${free} free, ${assigned} assigned`}
      >
        <span className={cn("h-full", tones.success.dot)} style={{ width: `${freePct}%` }} />
        <span className={cn("h-full", tones.info.dot)} style={{ width: `${100 - freePct}%`, opacity: total ? 1 : 0 }} />
      </div>
      <div className="flex justify-between gap-2 font-mono text-[11px] whitespace-nowrap">
        <span className={free ? "text-success" : "text-subtle-foreground"}>{formatCount(free)} free</span>
        <span className={assigned ? "text-info-foreground" : "text-subtle-foreground"}>{formatCount(assigned)} asgd</span>
      </div>
    </div>
  )
}

/** "Any" placeholder for blank grade/make on requirements. */
export function AnyValue({ value }: { value?: string }) {
  return value ? <>{value}</> : <span className="text-subtle-foreground italic">Any</span>
}
