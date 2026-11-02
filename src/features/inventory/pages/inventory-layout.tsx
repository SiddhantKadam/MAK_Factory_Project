import { ArrowDownToLineIcon, ClipboardListIcon, HistoryIcon, PackageIcon } from "lucide-react"
import { Link, Outlet } from "react-router"

import { PageHeader } from "@/components/layout/page-header"
import { RouteTabs } from "@/components/layout/route-tabs"
import { Button } from "@/components/ui/button"
import { useInventory } from "@/features/inventory/inventory-context"
import { isActive } from "@/features/inventory/selectors"

/** Shell for the list views; Add stock and stock detail render without it. */
export function InventoryLayout() {
  const { state } = useInventory()
  const activePos = state.purchaseOrders.filter((p) => p.status !== "cancelled" || state.assignments.some((a) => a.poId === p.id && isActive(a)))

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-8 pt-8 pb-12">
      <PageHeader
        title="Inventory"
        description="Raw material at Pune and Ahmedabad. Only free stock counts towards a PO's availability."
        actions={
          <Button size="lg" asChild>
            <Link to="/inventory/add">
              <ArrowDownToLineIcon /> Add stock
            </Link>
          </Button>
        }
      />
      <RouteTabs
        items={[
          { label: "Stock", to: "/inventory", end: true, icon: PackageIcon, count: state.stock.filter((s) => s.qty > 0).length },
          { label: "Material lists", to: "/inventory/material-lists", icon: ClipboardListIcon, count: activePos.length },
          { label: "Movements", to: "/inventory/movements", icon: HistoryIcon },
        ]}
      />
      <Outlet />
    </div>
  )
}
