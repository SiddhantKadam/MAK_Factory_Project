import { getCategory } from "@/features/inventory/config"
import type {
  Assignment,
  Attrs,
  CategoryId,
  Change,
  InventoryState,
  Movement,
  PlantId,
  PurchaseOrder,
  Requirement,
  StockLine,
} from "@/features/inventory/types"

/*
 * DEMO DATA — UI only, no backend yet. Mirrors a realistic Pune / Ahmedabad
 * stock position so every screen state can be seen: fully assigned, partly
 * available, short, offcuts, a draft PO without a list and a cancelled PO
 * still holding stock.
 */

const PEOPLE = { pune: "R. Patil", ahmedabad: "K. Shah", planning: "M. Delgado" }

const at = (day: string, time = "10:30") => new Date(`${day}T${time}:00+05:30`).toISOString()

/** kg per metre for the sample member specs (until MAK's master file arrives) */
const KG_PER_M: Record<string, number> = {
  "ISMB 200": 25.4, "ISMB 300": 46.1, "ISMC 150": 16.4, "ISA 65×65×6": 5.8,
  "BU 450×200×6×10": 51.7, "BU 600×200×8×12": 73.9, "BU 750×250×8×12": 92.1,
  "Z 200×60×2.0": 5.9, "C 200×60×2.0": 5.6,
  "Eave strut 200": 6.2, "Flange brace L50": 2.3, "Girt C 200": 6.8,
}
const KG_EACH: Record<string, number> = {
  "M20×60": 0.3, "M16×50": 0.15, "M24×600 anchor": 2.4,
  "Ridge 600": 4.2, "Eave gutter 300": 6.1, "Gable trim": 3.1,
}

const counters: Record<string, number> = {}
const stock: StockLine[] = []
const movements: Movement[] = []

function addLine(
  id: string,
  category: CategoryId,
  plant: PlantId,
  attrs: Attrs,
  grade: string,
  make: string,
  qty: number,
  day: string,
  extra: Partial<StockLine> = {}
) {
  const def = getCategory(category)
  const key = `${def.prefix}-${plant}`
  counters[key] = (counters[key] ?? 0) + 1
  const lengthM = Number(attrs.length ?? 0) / 1000
  const weight =
    def.estimateWeight?.(attrs, qty) ??
    (KG_PER_M[String(attrs.spec ?? attrs.profile)] ?? 0) * lengthM * qty +
      (KG_EACH[String(attrs.size ?? attrs.profile)] ?? 0) * qty
  const line: StockLine = {
    id,
    code: `${key}-${String(counters[key]).padStart(4, "0")}`,
    category,
    plant,
    attrs,
    grade,
    make,
    qty,
    weight: Math.round(weight * 10) / 10,
    isOffcut: false,
    receivedOn: day,
    reference: extra.isOffcut ? undefined : `DC/${plant}/${day.slice(5, 7)}${day.slice(8)}-${counters[key]}`,
    createdAt: at(day, "09:40"),
    updatedAt: at(day, "09:40"),
    ...extra,
  }
  stock.push(line)
  movements.push({
    id: `m-${id}`,
    at: line.createdAt,
    by: plant === "PUN" ? PEOPLE.pune : PEOPLE.ahmedabad,
    type: extra.isOffcut ? "offcut" : "received",
    stockId: id,
    qty,
    weight: line.weight,
    note: extra.isOffcut ? "Leftover recorded after cutting" : day < "2026-10-10" ? "Opening stock" : undefined,
  })
  return line
}

// ── Plates ──────────────────────────────────────────────────────────
addLine("s01", "plates", "PUN", { thickness: 10, width: 1500, length: 6300 }, "E350", "SAIL", 12, "2026-10-05")
addLine("s02", "plates", "PUN", { thickness: 12, width: 1500, length: 6300 }, "E350", "JSW Steel", 8, "2026-10-05")
addLine("s03", "plates", "PUN", { thickness: 16, width: 2000, length: 6300 }, "E350", "SAIL", 6, "2026-10-05")
addLine("s04", "plates", "PUN", { thickness: 20, width: 2000, length: 6300 }, "E250", "JSW Steel", 4, "2026-10-05")
addLine("s05", "plates", "PUN", { thickness: 8, width: 1250, length: 6300 }, "E250", "SAIL", 15, "2026-10-14")
addLine("s06", "plates", "PUN", { thickness: 25, width: 2500, length: 6300 }, "E350", "AM/NS India", 3, "2026-10-21")
addLine("s07", "plates", "AMD", { thickness: 10, width: 1500, length: 6300 }, "E350", "JSW Steel", 10, "2026-10-06")
addLine("s08", "plates", "AMD", { thickness: 12, width: 2000, length: 6300 }, "E350", "SAIL", 5, "2026-10-06")
addLine("s09", "plates", "AMD", { thickness: 6, width: 1250, length: 2500 }, "E250", "Tata Steel", 20, "2026-10-16")
addLine("s10", "plates", "PUN", { thickness: 10, width: 600, length: 2100 }, "E350", "SAIL", 1, "2026-10-24", { isOffcut: true, parentId: "s01" })
addLine("s11", "plates", "PUN", { thickness: 12, width: 450, length: 1800 }, "E350", "JSW Steel", 2, "2026-10-28", { isOffcut: true, parentId: "s02" })

// ── Hotrolls, Primary, Purlin ───────────────────────────────────────
addLine("s12", "hotrolls", "PUN", { spec: "ISMB 300", length: 12000 }, "E250", "SAIL", 14, "2026-10-05")
addLine("s13", "hotrolls", "PUN", { spec: "ISMC 150", length: 12000 }, "E250", "JSW Steel", 22, "2026-10-05")
addLine("s14", "hotrolls", "PUN", { spec: "ISA 65×65×6", length: 6000 }, "E250", "SAIL", 40, "2026-10-19")
addLine("s15", "hotrolls", "AMD", { spec: "ISMB 200", length: 12000 }, "E250", "Tata Steel", 18, "2026-10-06")
addLine("s16", "primary", "PUN", { spec: "BU 450×200×6×10", length: 12000 }, "E350", "JSW Steel", 6, "2026-10-12")
addLine("s17", "primary", "PUN", { spec: "BU 600×200×8×12", length: 10500 }, "E350", "SAIL", 4, "2026-10-12")
addLine("s18", "primary", "AMD", { spec: "BU 750×250×8×12", length: 9000 }, "E350", "SAIL", 2, "2026-10-22")
addLine("s19", "purlin", "PUN", { spec: "Z 200×60×2.0", length: 7500 }, "Fy 345 · Z275", "JSW Steel", 120, "2026-10-09")
addLine("s20", "purlin", "AMD", { spec: "C 200×60×2.0", length: 6000 }, "Fy 345 · Z275", "Tata Steel", 80, "2026-10-09")

// ── Secondary, Hardwares ────────────────────────────────────────────
addLine("s21", "secondary", "PUN", { profile: "Eave strut 200", thickness: 2, length: 7500 }, "E350", "JSW Steel", 24, "2026-10-13")
addLine("s22", "secondary", "PUN", { profile: "Flange brace L50", thickness: 3, length: 1200 }, "E250", "SAIL", 150, "2026-10-13")
addLine("s23", "secondary", "AMD", { profile: "Girt C 200", thickness: 2.5, length: 6000 }, "E350", "Tata Steel", 60, "2026-10-17")
addLine("s24", "hardwares", "PUN", { size: "M20×60" }, "8.8", "Unbrako", 1200, "2026-10-08")
addLine("s25", "hardwares", "PUN", { size: "M16×50" }, "8.8", "TVS Fasteners", 2500, "2026-10-08")
addLine("s26", "hardwares", "PUN", { size: "M24×600 anchor" }, "4.6", "LPS Bossard", 64, "2026-10-20")
addLine("s27", "hardwares", "AMD", { size: "M20×60" }, "8.8", "TVS Fasteners", 800, "2026-10-10")

// ── Sheeting, Accessories ───────────────────────────────────────────
addLine("s28", "sheeting", "PUN", { thickness: 0.5, width: 1060, length: 7500, ral: "RAL 9002" }, "AZ150 Galvalume", "Tata BlueScope", 220, "2026-10-15")
addLine("s29", "sheeting", "PUN", { thickness: 0.47, width: 1060, length: 9000, ral: "RAL 5012" }, "Z120 PPGI", "JSW Colouron+", 140, "2026-10-15")
addLine("s30", "sheeting", "AMD", { thickness: 0.5, width: 1060, length: 6000, ral: "RAL 9006" }, "AZ150 Galvalume", "Tata BlueScope", 120, "2026-10-23")
addLine("s31", "accessories", "PUN", { profile: "Ridge 600", thickness: 0.5, length: 3000 }, "AZ150 Galvalume", "Tata BlueScope", 60, "2026-10-15")
addLine("s32", "accessories", "PUN", { profile: "Eave gutter 300", thickness: 0.55, length: 3000 }, "AZ150 Galvalume", "Tata BlueScope", 40, "2026-10-15")
addLine("s33", "accessories", "AMD", { profile: "Gable trim", thickness: 0.5, length: 3000 }, "Z120 PPGI", "JSW Colouron+", 50, "2026-10-23")

// The cut that produced offcut s10: two 10 mm plates used from s01
movements.push({
  id: "m-cut-s01",
  at: at("2026-10-24", "15:10"),
  by: PEOPLE.pune,
  type: "cut",
  stockId: "s01",
  qty: -2,
  weight: -Math.round(2 * 10 * 1500 * 6300 * 7.85e-6 * 10) / 10,
  poId: "po1",
  note: "Cut for built-up flanges — leftover 600 × 2100 kept as PL-PUN-0007",
})

/** Apply a later on-hand change to a seeded line so its qty matches the log. */
function settle(id: string, qtyDelta: number) {
  const line = stock.find((s) => s.id === id)!
  const perPiece = line.weight / line.qty
  line.qty += qtyDelta
  line.weight = Math.round(line.qty * perPiece * 10) / 10
}
settle("s01", -2) // the cut above
settle("s25", -40) // the stock-count adjustment below

const purchaseOrders: PurchaseOrder[] = [
  { id: "po1", number: "PO-2026-0481", projectCode: "MAK-PUN-0142", projectName: "Warehouse Block B — structure", client: "Acme Infrastructure Ltd.", status: "active" },
  { id: "po2", number: "PO-2026-0482", projectCode: "MAK-PUN-0142", projectName: "Warehouse Block B — roofing", client: "Acme Infrastructure Ltd.", status: "active" },
  { id: "po3", number: "PO-2026-0477", projectCode: "MAK-AMD-0087", projectName: "Mezzanine floor framing", client: "Sterling Steel Projects", status: "active" },
  { id: "po4", number: "PO-2026-0468", projectCode: "MAK-PUN-0139", projectName: "Shed 2 roof truss", client: "Larsen Build Group", status: "draft" },
  { id: "po5", number: "PO-2026-0470", projectCode: "MAK-AMD-0081", projectName: "Loading dock frame", client: "Orient Structurals", status: "cancelled" },
]

const req = (id: string, poId: string, category: CategoryId, attrs: Attrs, qty: number, grade?: string, make?: string, weight?: number): Requirement => ({
  id, poId, category, attrs, qty, grade, make,
  weight: weight ?? getCategory(category).estimateWeight?.(attrs, qty) ?? undefined,
  createdAt: at("2026-10-18", "11:00"),
})

const requirements: Requirement[] = [
  req("r01", "po1", "plates", { thickness: 10, width: 1500, length: 6300 }, 8, "E350"),
  req("r02", "po1", "plates", { thickness: 16, width: 2000, length: 6300 }, 6, "E350"),
  req("r03", "po1", "plates", { thickness: 32, width: 2000, length: 6300 }, 2, "E350"),
  req("r04", "po1", "primary", { spec: "BU 450×200×6×10", length: 12000 }, 6, "E350", undefined, 3722),
  req("r05", "po1", "secondary", { profile: "Eave strut 200", thickness: 2, length: 7500 }, 20, undefined, undefined, 930),
  req("r06", "po1", "hardwares", { size: "M20×60" }, 600, "8.8", undefined, 180),
  req("r07", "po2", "sheeting", { thickness: 0.5, width: 1060, length: 7500, ral: "RAL 9002" }, 180, "AZ150 Galvalume"),
  req("r08", "po2", "accessories", { profile: "Ridge 600", thickness: 0.5, length: 3000 }, 40, undefined, undefined, 168),
  req("r09", "po2", "purlin", { spec: "Z 200×60×2.0", length: 7500 }, 140, undefined, undefined, 6195),
  req("r10", "po3", "plates", { thickness: 12, width: 2000, length: 6300 }, 4, "E350"),
  req("r11", "po3", "hotrolls", { spec: "ISMB 200", length: 12000 }, 10, "E250", undefined, 3048),
  req("r12", "po5", "plates", { thickness: 6, width: 1250, length: 2500 }, 10, "E250"),
]

const assign = (id: string, stockId: string, poId: string, requirementId: string, qty: number, day: string, consumed = 0): Assignment => ({
  id, stockId, poId, requirementId, qty, consumed,
  assignedAt: at(day, "12:15"),
  by: stock.find((s) => s.id === stockId)?.plant === "AMD" ? PEOPLE.ahmedabad : PEOPLE.pune,
})

const assignments: Assignment[] = [
  assign("a01", "s01", "po1", "r01", 6, "2026-10-19", 2),
  assign("a02", "s16", "po1", "r04", 6, "2026-10-19"),
  assign("a03", "s24", "po1", "r06", 600, "2026-10-19"),
  assign("a04", "s28", "po2", "r07", 120, "2026-10-20"),
  assign("a05", "s15", "po3", "r11", 10, "2026-10-21"),
  assign("a06", "s09", "po5", "r12", 10, "2026-10-17"),
  {
    ...assign("a07", "s21", "po1", "r05", 4, "2026-10-19"),
    releasedAt: at("2026-10-22", "16:40"),
    releasedBy: PEOPLE.planning,
    releaseNote: "Wrong length picked — re-assigning after drawing check",
  },
]

for (const a of assignments) {
  const line = stock.find((s) => s.id === a.stockId)!
  const qty = a.qty + a.consumed
  movements.push({ id: `m-${a.id}`, at: a.assignedAt, by: a.by, type: "assigned", stockId: a.stockId, qty, weight: (line.weight / line.qty) * qty, poId: a.poId })
  if (a.releasedAt) {
    movements.push({ id: `m-${a.id}-rel`, at: a.releasedAt, by: a.releasedBy!, type: "released", stockId: a.stockId, qty, weight: (line.weight / line.qty) * qty, poId: a.poId, note: a.releaseNote })
  }
}

movements.push({
  id: "m-adj-s25",
  at: at("2026-10-30", "17:20"),
  by: PEOPLE.pune,
  type: "adjusted",
  stockId: "s25",
  qty: -40,
  weight: -6,
  note: "Monthly count — 40 bolts short in bin B-12",
})

const changes: Change[] = [
  { id: "c01", at: at("2026-10-15", "18:05"), by: PEOPLE.pune, entity: "stock", entityId: "s29", record: "SH-PUN-0002", field: "RAL code", from: "RAL 5015", to: "RAL 5012" },
  { id: "c02", at: at("2026-10-23", "11:30"), by: PEOPLE.ahmedabad, entity: "stock", entityId: "s18", record: "PR-AMD-0001", field: "Make", from: "JSW Steel", to: "SAIL" },
  { id: "c03", at: at("2026-10-26", "10:00"), by: PEOPLE.planning, entity: "requirement", entityId: "r09", record: "PO-2026-0482", field: "Qty", from: "120", to: "140" },
]

export function createSampleState(): InventoryState {
  return structuredClone({
    stock,
    purchaseOrders,
    requirements,
    assignments,
    movements: movements.sort((a, b) => b.at.localeCompare(a.at)),
    changes: changes.sort((a, b) => b.at.localeCompare(a.at)),
  })
}
