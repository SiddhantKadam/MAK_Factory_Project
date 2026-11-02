import type * as React from "react"
import {
  ArrowDownToLineIcon,
  ArrowRightLeftIcon,
  LinkIcon,
  PencilIcon,
  ScissorsIcon,
  SlidersHorizontalIcon,
  UnlinkIcon,
} from "lucide-react"

import type { MovementType, PoStatus } from "@/features/inventory/types"
import type { Tone } from "@/lib/tones"

/** How PO statuses look in inventory screens. */
export const poStatus: Record<PoStatus, { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "success" },
  draft: { label: "Draft", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "danger" },
}

/** How each movement type looks in logs and timelines. */
export const movementTypes: Record<MovementType, { label: string; tone: Tone; icon: React.ElementType }> = {
  received: { label: "Received", tone: "success", icon: ArrowDownToLineIcon },
  assigned: { label: "Assigned", tone: "info", icon: LinkIcon },
  released: { label: "Released", tone: "neutral", icon: UnlinkIcon },
  cut: { label: "Cut", tone: "brand", icon: ScissorsIcon },
  offcut: { label: "Offcut", tone: "warning", icon: ArrowRightLeftIcon },
  adjusted: { label: "Adjusted", tone: "danger", icon: SlidersHorizontalIcon },
}

/** Data-change entries in the stock timeline. */
export const changeMeta: { label: string; tone: Tone; icon: React.ElementType } = {
  label: "Edited",
  tone: "neutral",
  icon: PencilIcon,
}
