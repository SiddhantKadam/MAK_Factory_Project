import { getCategory } from "@/features/inventory/config"
import type { Assignment, InventoryState, PurchaseOrder, Requirement, StockLine } from "@/features/inventory/types"
import type { Tone } from "@/lib/tones"

export const isActive = (a: Assignment) => !a.releasedAt && a.qty > 0

export const unitWeight = (line: StockLine) => (line.qty > 0 ? line.weight / line.qty : 0)

export function assignmentsFor(state: InventoryState, stockId: string) {
  return state.assignments.filter((a) => a.stockId === stockId)
}

export function assignedQty(state: InventoryState, stockId: string) {
  return state.assignments.filter((a) => a.stockId === stockId && isActive(a)).reduce((sum, a) => sum + a.qty, 0)
}

/** Free = on hand − assigned. The availability check uses Free only (MOM D13). */
export function freeQty(state: InventoryState, line: StockLine) {
  return Math.max(0, line.qty - assignedQty(state, line.id))
}

export function stockSplit(state: InventoryState, line: StockLine) {
  const assigned = assignedQty(state, line.id)
  const free = Math.max(0, line.qty - assigned)
  const w = unitWeight(line)
  return { qty: line.qty, free, assigned, freeWeight: free * w, assignedWeight: assigned * w }
}

/**
 * Matching rule (MOM D11): same category and every spec field equal —
 * for plates that means exact thickness, width and length. A blank grade or
 * make on the requirement matches any stock. Cut-to-size is a later phase.
 */
export function matches(
  req: Pick<Requirement, "category" | "attrs" | "grade" | "make">,
  line: Pick<StockLine, "category" | "attrs" | "grade" | "make">
) {
  if (req.category !== line.category) return false
  const { fields } = getCategory(req.category)
  if (!fields.every((f) => String(req.attrs[f.key] ?? "") === String(line.attrs[f.key] ?? ""))) return false
  if (req.grade && req.grade !== line.grade) return false
  if (req.make && req.make !== line.make) return false
  return true
}

export type AvailabilityStatus = "assigned" | "available" | "partial" | "short"

export const availabilityStatus: Record<AvailabilityStatus, { label: string; tone: Tone }> = {
  assigned: { label: "Fully assigned", tone: "success" },
  available: { label: "Available", tone: "info" },
  partial: { label: "Partly available", tone: "warning" },
  short: { label: "Short", tone: "danger" },
}

export function requirementAvailability(state: InventoryState, req: Requirement) {
  const assigned = state.assignments
    .filter((a) => a.requirementId === req.id && !a.releasedAt)
    .reduce((sum, a) => sum + a.qty + a.consumed, 0)
  const remaining = Math.max(0, req.qty - assigned)
  const candidates = state.stock
    .filter((line) => matches(req, line))
    .map((line) => ({ line, free: freeQty(state, line) }))
    .filter((c) => c.free > 0)
  const freeMatching = candidates.reduce((sum, c) => sum + c.free, 0)
  const gap = Math.max(0, remaining - freeMatching)

  const status: AvailabilityStatus =
    remaining === 0 ? "assigned" : freeMatching >= remaining ? "available" : freeMatching > 0 ? "partial" : "short"

  return { assigned, remaining, freeMatching, gap, status, candidates }
}

export function poSummary(state: InventoryState, po: PurchaseOrder) {
  const reqs = state.requirements.filter((r) => r.poId === po.id)
  const rows = reqs.map((r) => ({ req: r, ...requirementAvailability(state, r) }))
  const required = reqs.reduce((sum, r) => sum + r.qty, 0)
  const assigned = rows.reduce((sum, r) => sum + Math.min(r.assigned, r.req.qty), 0)
  const requiredWeight = reqs.reduce((sum, r) => sum + (r.weight ?? 0), 0)
  const activeAssignments = state.assignments.filter((a) => a.poId === po.id && isActive(a))
  return {
    lines: reqs.length,
    required,
    assigned,
    requiredWeight,
    pct: required ? Math.round((assigned / required) * 100) : 0,
    short: rows.filter((r) => r.status === "short").length,
    partial: rows.filter((r) => r.status === "partial").length,
    activeAssignments,
  }
}

export const poLabel = (state: InventoryState, poId?: string) =>
  state.purchaseOrders.find((p) => p.id === poId)?.number ?? "—"
