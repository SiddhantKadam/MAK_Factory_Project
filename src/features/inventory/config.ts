import type * as React from "react"
import {
  BoltIcon,
  Building2Icon,
  ColumnsIcon,
  ComponentIcon,
  FlameIcon,
  RectangleHorizontalIcon,
  Rows3Icon,
  RulerIcon,
  WavesIcon,
} from "lucide-react"

import type { Attrs, CategoryId, PlantId } from "@/features/inventory/types"

/*
 * Category-driven inventory (MOM D19).
 * Categories, their fields and the master lists are configuration: forms,
 * tables, filters, matching and descriptions all read from here. Adding a
 * field or switching on Consumables should only need a change in this file.
 */

export const plants: { id: PlantId; label: string; city: string }[] = [
  { id: "PUN", label: "Pune", city: "Khed Shivapur" },
  { id: "AMD", label: "Ahmedabad", city: "Moti Bhoyan" },
]

export const plantLabel = (id: PlantId) => plants.find((p) => p.id === id)?.label ?? id

/**
 * SAMPLE master lists — placeholders until MAK shares the master file
 * (grades, thicknesses, makes, RAL codes, member specs, profiles; MOM D18, A1).
 */
export const masters = {
  steelGrade: ["E250", "E350", "E410", "E450"],
  purlinGrade: ["Fy 345 · Z275", "Fy 450 · Z275", "Fy 550 · AZ150"],
  sheetGrade: ["AZ150 Galvalume", "Z120 PPGI", "Z180 PPGI"],
  boltGrade: ["4.6", "8.8", "10.9"],
  steelMake: ["SAIL", "JSW Steel", "Tata Steel", "AM/NS India", "JSPL"],
  sheetMake: ["Tata BlueScope", "JSW Colouron+", "AM/NS India"],
  boltMake: ["Unbrako", "TVS Fasteners", "LPS Bossard"],
  plateThickness: [5, 6, 8, 10, 12, 16, 20, 25, 32, 40],
  sheetThickness: [0.4, 0.45, 0.47, 0.5, 0.55, 0.6],
  lightThickness: [1.6, 2, 2.5, 3, 4, 5],
  hotrollSpec: ["ISMB 150", "ISMB 200", "ISMB 250", "ISMB 300", "ISMB 400", "ISMC 100", "ISMC 150", "ISMC 200", "ISA 50×50×5", "ISA 65×65×6", "ISA 75×75×6", "ISHB 200", "ISHB 250"],
  primarySpec: ["BU 300×150×6×8", "BU 450×200×6×10", "BU 600×200×8×12", "BU 750×250×8×12", "BU 900×250×10×16"],
  purlinSpec: ["Z 200×60×1.8", "Z 200×60×2.0", "Z 250×65×2.0", "C 150×60×1.6", "C 200×60×2.0"],
  secondaryProfile: ["Eave strut 200", "Flange brace L50", "Girt C 200", "Base angle", "Sag rod Ø12", "Cross bracing rod Ø20"],
  boltSize: ["M12×40", "M16×50", "M16×60", "M20×60", "M20×75", "M24×75", "M24×600 anchor", "M30×900 anchor"],
  ral: ["RAL 9002", "RAL 5012", "RAL 9006", "RAL 3009", "RAL 7035", "RAL 6005"],
  accessoryProfile: ["Ridge 600", "Gable trim", "Eave gutter 300", "Corner flashing", "Down-take pipe Ø100", "Drip trim"],
} satisfies Record<string, (string | number)[]>

export type MasterKey = keyof typeof masters

export type FieldDef = {
  key: string
  label: string
  /** select = picked from a master list; number = typed */
  kind: "select" | "number"
  master?: MasterKey
  /** Shown after the value, e.g. "mm" */
  unit?: string
  /** Kept when the entry form resets after "Add" — speeds up entering many sizes */
  sticky?: boolean
}

export type CategoryDef = {
  id: CategoryId
  label: string
  /** "plate", "member" — used in sentences */
  noun: string
  /** Code prefix, e.g. PL → PL-PUN-0007 */
  prefix: string
  icon: React.ElementType
  hint: string
  fields: FieldDef[]
  gradeMaster?: MasterKey
  makeMaster?: MasterKey
  /** Plates only in Phase 1 (MOM D15) */
  offcuts?: boolean
  /** Suggested total kg for qty pieces; user can override */
  estimateWeight?: (attrs: Attrs, qty: number) => number | null
  /** One-line description for tables, e.g. "10 mm · 1500 × 6300" */
  describe: (attrs: Attrs) => string
  /** false = listed but not built yet */
  enabled: boolean
}

const STEEL_DENSITY = 7.85e-6 // kg per mm³

const num = (v: string | number | undefined) => (v === undefined || v === "" ? NaN : Number(v))
const mm = (v: string | number | undefined) => (Number.isFinite(num(v)) ? num(v).toLocaleString("en-IN") : "—")

/** Volume-based steel weight for flat material (plates, sheets). */
function flatWeight(attrs: Attrs, qty: number) {
  const t = num(attrs.thickness)
  const w = num(attrs.width)
  const l = num(attrs.length)
  if (![t, w, l, qty].every((n) => Number.isFinite(n) && n > 0)) return null
  return t * w * l * STEEL_DENSITY * qty
}

const memberFields = (master: MasterKey): FieldDef[] => [
  { key: "spec", label: "Member specs", kind: "select", master, sticky: true },
  { key: "length", label: "Length", kind: "number", unit: "mm" },
]
const describeMember = (a: Attrs) => `${a.spec ?? "—"} · L ${mm(a.length)}`

export const categories: CategoryDef[] = [
  {
    id: "plates",
    label: "Plates",
    noun: "plate",
    prefix: "PL",
    icon: RectangleHorizontalIcon,
    hint: "Cut for built-up members and base plates",
    fields: [
      { key: "thickness", label: "Thickness", kind: "select", master: "plateThickness", unit: "mm", sticky: true },
      { key: "width", label: "Width", kind: "number", unit: "mm" },
      { key: "length", label: "Length", kind: "number", unit: "mm" },
    ],
    gradeMaster: "steelGrade",
    makeMaster: "steelMake",
    offcuts: true,
    estimateWeight: flatWeight,
    describe: (a) => `${a.thickness ?? "—"} mm · ${mm(a.width)} × ${mm(a.length)}`,
    enabled: true,
  },
  {
    id: "hotrolls",
    label: "Hotrolls",
    noun: "member",
    prefix: "HR",
    icon: ColumnsIcon,
    hint: "Rolled sections — ISMB, ISMC, ISA, ISHB",
    fields: memberFields("hotrollSpec"),
    gradeMaster: "steelGrade",
    makeMaster: "steelMake",
    describe: describeMember,
    enabled: true,
  },
  {
    id: "primary",
    label: "Primary",
    noun: "member",
    prefix: "PR",
    icon: Building2Icon,
    hint: "Built-up columns and rafters",
    fields: memberFields("primarySpec"),
    gradeMaster: "steelGrade",
    makeMaster: "steelMake",
    describe: describeMember,
    enabled: true,
  },
  {
    id: "purlin",
    label: "Purlin",
    noun: "purlin",
    prefix: "PU",
    icon: Rows3Icon,
    hint: "Cold-formed Z and C sections",
    fields: memberFields("purlinSpec"),
    gradeMaster: "purlinGrade",
    makeMaster: "steelMake",
    describe: describeMember,
    enabled: true,
  },
  {
    id: "secondary",
    label: "Secondary",
    noun: "member",
    prefix: "SE",
    icon: RulerIcon,
    hint: "Eave struts, girts, bracing, sag rods",
    fields: [
      { key: "profile", label: "Profile", kind: "select", master: "secondaryProfile", sticky: true },
      { key: "thickness", label: "Thickness", kind: "select", master: "lightThickness", unit: "mm", sticky: true },
      { key: "length", label: "Length", kind: "number", unit: "mm" },
    ],
    gradeMaster: "steelGrade",
    makeMaster: "steelMake",
    describe: (a) => `${a.profile ?? "—"} · ${a.thickness ?? "—"} mm · L ${mm(a.length)}`,
    enabled: true,
  },
  {
    id: "hardwares",
    label: "Hardwares",
    noun: "set",
    prefix: "HW",
    icon: BoltIcon,
    hint: "Nuts, bolts and anchors — not deducted by assemblies yet",
    fields: [{ key: "size", label: "Nut & bolt size", kind: "select", master: "boltSize" }],
    gradeMaster: "boltGrade",
    makeMaster: "boltMake",
    describe: (a) => String(a.size ?? "—"),
    enabled: true,
  },
  {
    id: "sheeting",
    label: "Sheeting",
    noun: "sheet",
    prefix: "SH",
    icon: WavesIcon,
    hint: "Finished roof and wall sheets — no coils",
    fields: [
      { key: "thickness", label: "Thickness", kind: "select", master: "sheetThickness", unit: "mm", sticky: true },
      { key: "width", label: "Width", kind: "number", unit: "mm", sticky: true },
      { key: "length", label: "Length", kind: "number", unit: "mm" },
      { key: "ral", label: "RAL code", kind: "select", master: "ral", sticky: true },
    ],
    gradeMaster: "sheetGrade",
    makeMaster: "sheetMake",
    estimateWeight: flatWeight,
    describe: (a) => `${a.thickness ?? "—"} mm · ${mm(a.width)} × ${mm(a.length)} · ${a.ral ?? "—"}`,
    enabled: true,
  },
  {
    id: "accessories",
    label: "Accessories",
    noun: "piece",
    prefix: "AC",
    icon: ComponentIcon,
    hint: "Flashings, ridges, gutters, trims",
    fields: [
      { key: "profile", label: "Profile detail", kind: "select", master: "accessoryProfile", sticky: true },
      { key: "thickness", label: "Thickness", kind: "select", master: "sheetThickness", unit: "mm", sticky: true },
      { key: "length", label: "Length", kind: "number", unit: "mm" },
    ],
    gradeMaster: "sheetGrade",
    makeMaster: "sheetMake",
    describe: (a) => `${a.profile ?? "—"} · ${a.thickness ?? "—"} mm · L ${mm(a.length)}`,
    enabled: true,
  },
  {
    id: "consumables",
    label: "Consumables",
    noun: "item",
    prefix: "CO",
    icon: FlameIcon,
    hint: "For Beamline / Production / CNC — fields still open with MAK (MOM D9, O4)",
    fields: [],
    describe: () => "—",
    enabled: false,
  },
]

export const enabledCategories = categories.filter((c) => c.enabled)

export function getCategory(id: CategoryId) {
  const category = categories.find((c) => c.id === id)
  if (!category) throw new Error(`Unknown category: ${id}`)
  return category
}

export function masterOptions(key: MasterKey) {
  return (masters[key] as readonly (string | number)[]).map(String)
}

/** Field value for display, with its unit. */
export function formatAttr(field: FieldDef, value: string | number | undefined) {
  if (value === undefined || value === "") return "—"
  if (field.kind === "number") return `${Number(value).toLocaleString("en-IN")}${field.unit ? ` ${field.unit}` : ""}`
  return `${value}${field.unit ? ` ${field.unit}` : ""}`
}
