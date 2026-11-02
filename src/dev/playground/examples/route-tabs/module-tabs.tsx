import { ClipboardListIcon, HistoryIcon, PackageIcon } from "lucide-react"

import { RouteTabs } from "@/components/layout/route-tabs"

// These are real links — clicking one opens that inventory page.
export default function RouteTabsExample() {
  return (
    <RouteTabs
      className="w-full"
      items={[
        { label: "Stock", to: "/inventory", end: true, icon: PackageIcon, count: 33 },
        { label: "Material lists", to: "/inventory/material-lists", icon: ClipboardListIcon, count: 5 },
        { label: "Movements", to: "/inventory/movements", icon: HistoryIcon },
      ]}
    />
  )
}
