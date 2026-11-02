import { format } from "date-fns"

const inr = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 788800 → "₹7,88,800.00" (Indian digit grouping). */
export function formatINR(amount: number, { symbol = true } = {}) {
  return `${symbol ? "₹" : ""}${inr.format(amount)}`
}

/** Date → "20 Aug 2026", the format used across the PO screens. */
export function formatDate(date: Date | string | number) {
  return format(new Date(date), "dd MMM yyyy")
}

/** Date → "20 Aug 2026, 14:05" for logs. */
export function formatDateTime(date: Date | string | number) {
  return format(new Date(date), "dd MMM yyyy, HH:mm")
}

const kg = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 })

/** 12450.48 → "12,450.5 kg" */
export function formatKg(value: number, { unit = true } = {}) {
  return `${kg.format(value)}${unit ? " kg" : ""}`
}

/** 12450 → "12,450" */
export function formatCount(value: number) {
  return value.toLocaleString("en-IN")
}
