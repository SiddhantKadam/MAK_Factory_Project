import { useInventory } from "@/features/inventory/inventory-context"

/** Breadcrumb labels that need store data (codes, PO numbers). */
export function StockCrumb({ id }: { id?: string }) {
  const { state } = useInventory()
  return <span className="font-mono">{state.stock.find((s) => s.id === id)?.code ?? "Stock line"}</span>
}

export function PoCrumb({ id }: { id?: string }) {
  const { state } = useInventory()
  return <span className="font-mono">{state.purchaseOrders.find((p) => p.id === id)?.number ?? "PO"}</span>
}
