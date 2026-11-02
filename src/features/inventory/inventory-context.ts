import { createContext, useContext } from "react"

import type { Attrs, CategoryId, InventoryState, PlantId, Requirement } from "@/features/inventory/types"

export type NewStockLine = {
  category: CategoryId
  attrs: Attrs
  grade: string
  make: string
  qty: number
  weight: number
  /** Assign on arrival to a line of a PO's material list (MOM D13) */
  assignTo?: { poId: string; requirementId: string }
}

export type NewRequirement = Omit<Requirement, "id" | "poId" | "createdAt">

export type InventoryActions = {
  /** Returns the codes touched; identical material at the same plant tops up the existing line */
  addStock: (input: { plant: PlantId; receivedOn: string; reference?: string; lines: NewStockLine[] }) => {
    created: string[]
    toppedUp: string[]
    assigned: number
  }
  assign: (input: { stockId: string; requirementId: string; qty: number }) => void
  release: (input: { assignmentId: string; note?: string }) => void
  /** For cancelled POs (MOM D14). Returns the number of assignments released. */
  releaseAllForPo: (poId: string, note?: string) => number
  /** Plates only (MOM D15). Returns the codes of the offcut lines created. */
  recordCut: (input: {
    stockId: string
    qty: number
    fromAssignmentId?: string
    leftovers: { width: number; length: number; qty: number }[]
    note?: string
  }) => string[]
  adjust: (input: { stockId: string; qty: number; weight: number; reason: string }) => void
  /** Returns how many fields changed (each one is written to the audit log) */
  editDetails: (input: { stockId: string; attrs: Attrs; grade: string; make: string }) => number
  addRequirements: (poId: string, lines: NewRequirement[]) => void
  removeRequirement: (id: string) => void
  /** Dev helper: back to the demo data */
  reset: () => void
}

export const InventoryContext = createContext<{ state: InventoryState; actions: InventoryActions } | null>(null)

export function useInventory() {
  const ctx = useContext(InventoryContext)
  if (!ctx) throw new Error("useInventory must be used inside <InventoryProvider>")
  return ctx
}
