import { z } from "zod"

import { getCategory, masters, type CategoryDef } from "@/features/inventory/config"
import type { Attrs, CategoryId } from "@/features/inventory/types"

/*
 * Validation for the category-driven entry forms (Add stock, Material list,
 * Edit details). The schema is built from the category's field definitions,
 * so it follows the configuration automatically.
 */

/** Raw form values, keyed by field key plus grade / make / qty / weight. */
export type EntryValues = Record<string, string>

/** Select value meaning "any grade / make" on a requirement (MOM D11) */
export const ANY = "__any"

export type EntryMode = "stock" | "requirement" | "details"

const positive = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter ${label.toLowerCase()}.`)
    .refine((v) => Number.isFinite(Number(v)) && Number(v) > 0, "Enter a number above 0.")

function schemaFor(category: CategoryDef, mode: EntryMode) {
  const shape: Record<string, z.ZodType> = {}
  for (const f of category.fields) {
    shape[f.key] = f.kind === "select" ? z.string().min(1, `Choose ${f.label.toLowerCase()}.`) : positive(f.label)
  }
  if (mode === "requirement") {
    shape.grade = z.string().optional()
    shape.make = z.string().optional()
  } else {
    shape.grade = z.string().min(1, "Choose a grade.")
    shape.make = z.string().min(1, "Choose a make.")
  }
  if (mode !== "details") {
    shape.qty = positive("Qty").refine((v) => Number.isInteger(Number(v)), "Whole pieces only.")
    shape.weight =
      mode === "stock"
        ? positive("Weight")
        : z
            .string()
            .trim()
            .refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0), "Enter a valid weight.")
            .optional()
  }
  return z.object(shape)
}

export type ParsedEntry = { attrs: Attrs; grade: string; make: string; qty: number; weight: number }

/** Validate raw values; returns the parsed entry or an error per field. */
export function parseEntry(
  categoryId: CategoryId,
  values: EntryValues,
  mode: EntryMode
): { ok: true; entry: ParsedEntry } | { ok: false; errors: Record<string, string> } {
  const category = getCategory(categoryId)
  // Untouched fields are missing from `values`; treat them as empty so the
  // user sees "Enter width." rather than a type error.
  const keys = [...category.fields.map((f) => f.key), "grade", "make", ...(mode === "details" ? [] : ["qty", "weight"])]
  const complete: EntryValues = Object.fromEntries(keys.map((k) => [k, values[k] ?? ""]))
  const result = schemaFor(category, mode).safeParse(complete)
  if (!result.success) {
    const errors: Record<string, string> = {}
    for (const issue of result.error.issues) {
      const key = String(issue.path[0])
      errors[key] ??= issue.message
    }
    return { ok: false, errors }
  }
  const attrs: Attrs = {}
  for (const f of category.fields) {
    const raw = values[f.key]!
    const numericMaster = f.master && typeof masters[f.master][0] === "number"
    attrs[f.key] = f.kind === "number" || numericMaster ? Number(raw) : raw
  }
  const pick = (v?: string) => (v && v !== ANY ? v : "")
  return {
    ok: true,
    entry: {
      attrs,
      grade: pick(values.grade),
      make: pick(values.make),
      qty: Number(values.qty ?? 0),
      weight: Number(values.weight || 0),
    },
  }
}

/** Values to keep after "Add" so the next similar line is quicker to enter. */
export function stickyValues(categoryId: CategoryId, values: EntryValues): EntryValues {
  const keep: EntryValues = {}
  for (const f of getCategory(categoryId).fields) if (f.sticky && values[f.key]) keep[f.key] = values[f.key]!
  if (values.grade) keep.grade = values.grade
  if (values.make) keep.make = values.make
  return keep
}

/** Attrs → raw form values (for edit forms). */
export function toValues(attrs: Attrs, extra: EntryValues = {}): EntryValues {
  const values: EntryValues = {}
  for (const [k, v] of Object.entries(attrs)) values[k] = String(v)
  return { ...values, ...extra }
}
