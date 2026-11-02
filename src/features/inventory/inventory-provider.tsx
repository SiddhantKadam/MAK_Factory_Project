import * as React from "react"

import { useAuth } from "@/features/auth/auth-context"
import { getCategory } from "@/features/inventory/config"
import { InventoryContext, type InventoryActions } from "@/features/inventory/inventory-context"
import { createSampleState } from "@/features/inventory/sample-data"
import { assignedQty, freeQty, requirementAvailability, unitWeight } from "@/features/inventory/selectors"
import type { Attrs, InventoryState, Movement, PlantId, StockLine } from "@/features/inventory/types"

/*
 * MOCK inventory store — UI only, no backend yet.
 * State lives in memory and is saved to localStorage so changes survive a
 * reload. Each action below maps 1:1 to a future API call; when the backend
 * exists, replace the bodies and keep the signatures.
 */
const STORAGE_KEY = "po-tracker.inventory.v1"

function load(): InventoryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as InventoryState
  } catch {
    // storage blocked or corrupt — fall back to demo data
  }
  return createSampleState()
}

function save(state: InventoryState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // keep working in memory
  }
}

const uid = () => crypto.randomUUID()
const now = () => new Date().toISOString()
const round = (n: number) => Math.round(n * 10) / 10

const sameAttrs = (a: Attrs, b: Attrs) =>
  Object.keys({ ...a, ...b }).every((k) => String(a[k] ?? "") === String(b[k] ?? ""))

function nextCode(state: InventoryState, prefix: string, plant: PlantId) {
  const stem = `${prefix}-${plant}-`
  const max = state.stock
    .filter((s) => s.code.startsWith(stem))
    .reduce((m, s) => Math.max(m, Number(s.code.slice(stem.length)) || 0), 0)
  return `${stem}${String(max + 1).padStart(4, "0")}`
}

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const by = user?.name ?? "Guest"

  const [state, setState] = React.useState<InventoryState>(load)
  // Actions read and write through a ref so several can run back-to-back
  // in one event handler and still see each other's results.
  const stateRef = React.useRef(state)

  const actions = React.useMemo<InventoryActions>(() => {
    const commit = (next: InventoryState) => {
      stateRef.current = next
      setState(next)
      save(next)
    }
    const draft = () => structuredClone(stateRef.current)
    const log = (s: InventoryState, m: Omit<Movement, "id" | "at" | "by">) =>
      s.movements.unshift({ id: uid(), at: now(), by, ...m })

    const assignInto = (s: InventoryState, stockId: string, requirementId: string, wanted: number) => {
      const line = s.stock.find((l) => l.id === stockId)
      const req = s.requirements.find((r) => r.id === requirementId)
      if (!line || !req) return 0
      const qty = Math.min(wanted, freeQty(s, line), requirementAvailability(s, req).remaining)
      if (qty <= 0) return 0
      s.assignments.push({ id: uid(), stockId, poId: req.poId, requirementId, qty, consumed: 0, assignedAt: now(), by })
      log(s, { type: "assigned", stockId, qty, weight: round(qty * unitWeight(line)), poId: req.poId })
      return qty
    }

    return {
      addStock: ({ plant, receivedOn, reference, lines }) => {
        const s = draft()
        const created: string[] = []
        const toppedUp: string[] = []
        let assigned = 0
        for (const input of lines) {
          const existing = s.stock.find(
            (l) =>
              !l.isOffcut &&
              l.plant === plant &&
              l.category === input.category &&
              l.grade === input.grade &&
              l.make === input.make &&
              sameAttrs(l.attrs, input.attrs)
          )
          let line: StockLine
          if (existing) {
            existing.qty += input.qty
            existing.weight = round(existing.weight + input.weight)
            existing.updatedAt = now()
            line = existing
            toppedUp.push(line.code)
          } else {
            line = {
              id: uid(),
              code: nextCode(s, getCategory(input.category).prefix, plant),
              category: input.category,
              plant,
              attrs: input.attrs,
              grade: input.grade,
              make: input.make,
              qty: input.qty,
              weight: round(input.weight),
              isOffcut: false,
              receivedOn,
              reference,
              createdAt: now(),
              updatedAt: now(),
            }
            s.stock.push(line)
            created.push(line.code)
          }
          log(s, { type: "received", stockId: line.id, qty: input.qty, weight: round(input.weight), note: reference })
          if (input.assignTo) assigned += assignInto(s, line.id, input.assignTo.requirementId, input.qty)
        }
        commit(s)
        return { created, toppedUp, assigned }
      },

      assign: ({ stockId, requirementId, qty }) => {
        const s = draft()
        if (assignInto(s, stockId, requirementId, qty) > 0) commit(s)
      },

      release: ({ assignmentId, note }) => {
        const s = draft()
        const a = s.assignments.find((x) => x.id === assignmentId)
        const line = a && s.stock.find((l) => l.id === a.stockId)
        if (!a || !line || a.releasedAt) return
        a.releasedAt = now()
        a.releasedBy = by
        a.releaseNote = note
        log(s, { type: "released", stockId: line.id, qty: a.qty, weight: round(a.qty * unitWeight(line)), poId: a.poId, note })
        commit(s)
      },

      releaseAllForPo: (poId, note) => {
        const s = draft()
        let count = 0
        for (const a of s.assignments) {
          if (a.poId !== poId || a.releasedAt || a.qty <= 0) continue
          const line = s.stock.find((l) => l.id === a.stockId)
          a.releasedAt = now()
          a.releasedBy = by
          a.releaseNote = note
          if (line) log(s, { type: "released", stockId: line.id, qty: a.qty, weight: round(a.qty * unitWeight(line)), poId, note })
          count++
        }
        if (count) commit(s)
        return count
      },

      recordCut: ({ stockId, qty, fromAssignmentId, leftovers, note }) => {
        const s = draft()
        const line = s.stock.find((l) => l.id === stockId)
        if (!line || qty <= 0) return []
        const perPiece = unitWeight(line)
        const assignment = fromAssignmentId ? s.assignments.find((a) => a.id === fromAssignmentId) : undefined
        if (assignment) {
          assignment.qty -= qty
          assignment.consumed += qty
        }
        line.qty -= qty
        line.weight = round(line.qty * perPiece)
        line.updatedAt = now()
        log(s, { type: "cut", stockId, qty: -qty, weight: -round(qty * perPiece), poId: assignment?.poId, note })

        const codes: string[] = []
        const estimate = getCategory(line.category).estimateWeight
        for (const piece of leftovers) {
          const attrs = { ...line.attrs, width: piece.width, length: piece.length }
          const weight = round(estimate?.(attrs, piece.qty) ?? 0)
          const offcut: StockLine = {
            id: uid(),
            code: nextCode(s, getCategory(line.category).prefix, line.plant),
            category: line.category,
            plant: line.plant,
            attrs,
            grade: line.grade,
            make: line.make,
            qty: piece.qty,
            weight,
            isOffcut: true,
            parentId: line.id,
            receivedOn: now().slice(0, 10),
            createdAt: now(),
            updatedAt: now(),
          }
          s.stock.push(offcut)
          codes.push(offcut.code)
          log(s, { type: "offcut", stockId: offcut.id, qty: piece.qty, weight, note: `Leftover from ${line.code}` })
        }
        commit(s)
        return codes
      },

      adjust: ({ stockId, qty, weight, reason }) => {
        const s = draft()
        const line = s.stock.find((l) => l.id === stockId)
        if (!line || qty < assignedQty(s, stockId)) return
        log(s, { type: "adjusted", stockId, qty: qty - line.qty, weight: round(weight - line.weight), note: reason })
        line.qty = qty
        line.weight = round(weight)
        line.updatedAt = now()
        commit(s)
      },

      editDetails: ({ stockId, attrs, grade, make }) => {
        const s = draft()
        const line = s.stock.find((l) => l.id === stockId)
        if (!line) return 0
        const changes: [string, string, string][] = []
        for (const f of getCategory(line.category).fields) {
          const from = String(line.attrs[f.key] ?? "")
          const to = String(attrs[f.key] ?? "")
          if (from !== to) changes.push([f.label, from, to])
        }
        if (line.grade !== grade) changes.push(["Grade", line.grade, grade])
        if (line.make !== make) changes.push(["Make", line.make, make])
        if (!changes.length) return 0
        for (const [field, from, to] of changes) {
          s.changes.unshift({ id: uid(), at: now(), by, entity: "stock", entityId: line.id, record: line.code, field, from, to })
        }
        line.attrs = attrs
        line.grade = grade
        line.make = make
        line.updatedAt = now()
        commit(s)
        return changes.length
      },

      addRequirements: (poId, lines) => {
        const s = draft()
        const po = s.purchaseOrders.find((p) => p.id === poId)
        for (const input of lines) {
          const id = uid()
          s.requirements.push({ ...input, id, poId, createdAt: now() })
          s.changes.unshift({
            id: uid(), at: now(), by, entity: "requirement", entityId: id, record: po?.number ?? poId,
            field: "Material list", from: "—", to: `Added ${getCategory(input.category).label} × ${input.qty}`,
          })
        }
        commit(s)
      },

      removeRequirement: (id) => {
        const s = draft()
        const req = s.requirements.find((r) => r.id === id)
        if (!req) return
        const po = s.purchaseOrders.find((p) => p.id === req.poId)
        s.requirements = s.requirements.filter((r) => r.id !== id)
        s.changes.unshift({
          id: uid(), at: now(), by, entity: "requirement", entityId: id, record: po?.number ?? req.poId,
          field: "Material list", from: `${getCategory(req.category).label} × ${req.qty}`, to: "Removed",
        })
        commit(s)
      },

      reset: () => commit(createSampleState()),
    }
  }, [by])

  const value = React.useMemo(() => ({ state, actions }), [state, actions])
  return <InventoryContext value={value}>{children}</InventoryContext>
}
