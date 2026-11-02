import { useState } from "react"
import { cn } from "cn"
import { PlusIcon, ScissorsIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert } from "@/components/feedback/alert"
import { FormField } from "@/components/forms/form-field"
import { NumberInput } from "@/components/forms/number-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { AttributeFields } from "@/features/inventory/components/attribute-fields"
import { getCategory } from "@/features/inventory/config"
import { parseEntry, toValues, type EntryValues } from "@/features/inventory/entry"
import { useInventory } from "@/features/inventory/inventory-context"
import { assignedQty, freeQty, isActive, poLabel, unitWeight } from "@/features/inventory/selectors"
import type { StockLine } from "@/features/inventory/types"
import { formatCount, formatKg } from "@/lib/format"

type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void }

const toNumber = (v: string) => (v.trim() === "" ? NaN : Number(v))

// ── Record cut (plates only, MOM D15) ────────────────────────────────

type Leftover = { key: number; width: string; length: string; qty: string }

export function RecordCutDialog({ line, open, onOpenChange }: DialogProps & { line: StockLine }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <RecordCutBody line={line} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function RecordCutBody({ line, onDone }: { line: StockLine; onDone: () => void }) {
  const { state, actions } = useInventory()
  const category = getCategory(line.category)
  const free = freeQty(state, line)
  const held = state.assignments.filter((a) => a.stockId === line.id && isActive(a))

  const [source, setSource] = useState<string>(held[0]?.id ?? "free")
  const sourceMax = source === "free" ? free : (held.find((a) => a.id === source)?.qty ?? 0)
  const [qty, setQty] = useState("1")
  const [leftovers, setLeftovers] = useState<Leftover[]>([])
  const [note, setNote] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})

  const parentW = Number(line.attrs.width)
  const parentL = Number(line.attrs.length)
  const pieceWeight = (l: Leftover) =>
    category.estimateWeight?.({ ...line.attrs, width: toNumber(l.width), length: toNumber(l.length) }, toNumber(l.qty) || 0) ?? null

  const update = (key: number, patch: Partial<Leftover>) =>
    setLeftovers((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  const submit = () => {
    const next: Record<string, string> = {}
    const n = toNumber(qty)
    if (!Number.isInteger(n) || n < 1) next.qty = "Enter whole plates, 1 or more."
    else if (n > sourceMax) next.qty = `Only ${sourceMax} available from this source.`
    leftovers.forEach((l) => {
      const w = toNumber(l.width)
      const len = toNumber(l.length)
      const q = toNumber(l.qty)
      if (!(w > 0) || w > parentW) next[`w${l.key}`] = `1–${parentW}`
      if (!(len > 0) || len > parentL) next[`l${l.key}`] = `1–${parentL}`
      if (!Number.isInteger(q) || q < 1) next[`q${l.key}`] = "≥ 1"
    })
    setErrors(next)
    if (Object.keys(next).length) return

    const codes = actions.recordCut({
      stockId: line.id,
      qty: n,
      fromAssignmentId: source === "free" ? undefined : source,
      leftovers: leftovers.map((l) => ({ width: toNumber(l.width), length: toNumber(l.length), qty: toNumber(l.qty) })),
      note: note.trim() || undefined,
    })
    toast.success(`Cut recorded on ${line.code}`, {
      description: codes.length ? `Offcut${codes.length > 1 ? "s" : ""} added: ${codes.join(", ")}` : `${n} plate${n > 1 ? "s" : ""} used, no leftover kept`,
    })
    onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Record cut — {line.code}</DialogTitle>
        <DialogDescription>
          {category.describe(line.attrs)} · {line.grade} · {line.make}. The plates used come off stock; any leftover you keep becomes an
          offcut line with the same thickness, grade and make.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-5">
        <div className="space-y-2.5">
          <p className="text-sm font-semibold">Taken from</p>
          <RadioGroup value={source} onValueChange={setSource} className="gap-2 sm:grid-cols-2">
            {held.map((a) => (
              <SourceOption key={a.id} id={a.id} checked={source === a.id} title={`Held for ${poLabel(state, a.poId)}`} detail={`${a.qty} plates`} />
            ))}
            <SourceOption id="free" checked={source === "free"} title="Free stock" detail={`${free} plates`} disabled={free === 0} />
          </RadioGroup>
        </div>

        <FormField label="Plates cut" error={errors.qty} hint={`≈ ${formatKg((toNumber(qty) || 0) * unitWeight(line))} comes off stock`}>
          <NumberInput unit="pcs" value={qty} onChange={(e) => setQty(e.target.value)} className="max-w-40" />
        </FormField>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Leftover pieces kept</p>
              <p className="text-[13px] text-muted-foreground">Measured by hand. Leave empty if nothing usable is left.</p>
            </div>
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => setLeftovers((all) => [...all, { key: Date.now(), width: "", length: "", qty: "1" }])}
            >
              <PlusIcon /> Add piece
            </Button>
          </div>
          {leftovers.length > 0 && (
            <div className="space-y-2 rounded-md border bg-muted/40 p-3">
              <div className="grid grid-cols-[1fr_1fr_5.5rem_6.5rem_2rem] gap-2 px-1 text-xs font-medium text-muted-foreground">
                <span>Width (≤ {formatCount(parentW)})</span>
                <span>Length (≤ {formatCount(parentL)})</span>
                <span>Pieces</span>
                <span className="text-right">Weight</span>
                <span />
              </div>
              {leftovers.map((l) => {
                const w = pieceWeight(l)
                return (
                  <div key={l.key} className="grid grid-cols-[1fr_1fr_5.5rem_6.5rem_2rem] items-center gap-2">
                    <NumberInput unit="mm" aria-label="Leftover width" aria-invalid={!!errors[`w${l.key}`] || undefined} value={l.width} onChange={(e) => update(l.key, { width: e.target.value })} />
                    <NumberInput unit="mm" aria-label="Leftover length" aria-invalid={!!errors[`l${l.key}`] || undefined} value={l.length} onChange={(e) => update(l.key, { length: e.target.value })} />
                    <NumberInput aria-label="Leftover pieces" aria-invalid={!!errors[`q${l.key}`] || undefined} value={l.qty} onChange={(e) => update(l.key, { qty: e.target.value })} />
                    <span className="text-right font-mono text-[13px] text-muted-foreground">{w ? formatKg(w) : "—"}</span>
                    <Button variant="ghost" size="icon-sm" aria-label="Remove piece" onClick={() => setLeftovers((all) => all.filter((x) => x.key !== l.key))}>
                      <Trash2Icon />
                    </Button>
                  </div>
                )
              })}
              {Object.keys(errors).some((k) => /^[wlq]\d/.test(k)) && (
                <p className="px-1 text-[13px] font-medium text-destructive">Leftovers must fit inside the original plate.</p>
              )}
            </div>
          )}
        </div>

        <FormField label="Note" hint="Optional — e.g. what it was cut for.">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" />
        </FormField>
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button onClick={submit} disabled={sourceMax === 0}>
          <ScissorsIcon /> Record cut
        </Button>
      </DialogFooter>
    </>
  )
}

function SourceOption({ id, checked, title, detail, disabled }: { id: string; checked: boolean; title: string; detail: string; disabled?: boolean }) {
  return (
    <Label
      htmlFor={`src-${id}`}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 font-normal transition-colors hover:bg-muted/60",
        checked && "border-primary bg-accent/40 hover:bg-accent/40",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <RadioGroupItem id={`src-${id}`} value={id} disabled={disabled} />
      <span className="flex-1 text-sm font-medium">{title}</span>
      <span className="font-mono text-[13px] text-muted-foreground">{detail}</span>
    </Label>
  )
}

// ── Adjust quantity ──────────────────────────────────────────────────

/** Correct on-hand qty after a count or damage. Always needs a reason. */
export function AdjustDialog({ line, open, onOpenChange }: DialogProps & { line: StockLine }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <AdjustBody line={line} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function AdjustBody({ line, onDone }: { line: StockLine; onDone: () => void }) {
  const { state, actions } = useInventory()
  const assigned = assignedQty(state, line.id)
  const [qty, setQty] = useState(String(line.qty))
  const [weight, setWeight] = useState(String(line.weight))
  const [weightTouched, setWeightTouched] = useState(false)
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})

  const n = toNumber(qty)
  const delta = Number.isFinite(n) ? n - line.qty : 0

  const onQty = (v: string) => {
    setQty(v)
    const next = toNumber(v)
    // Keep weight in proportion until the user types their own
    if (!weightTouched && Number.isFinite(next)) setWeight(String(Math.round(next * unitWeight(line) * 10) / 10))
  }

  const submit = () => {
    const w = toNumber(weight)
    const next: Record<string, string> = {}
    if (!Number.isInteger(n) || n < 0) next.qty = "Enter whole pieces, 0 or more."
    else if (n < assigned) next.qty = `${assigned} pcs are assigned — release them first.`
    else if (n === line.qty && w === line.weight) next.qty = "Nothing changed."
    if (!Number.isFinite(w) || w < 0) next.weight = "Enter a weight."
    if (!reason.trim()) next.reason = "Say why — it goes in the movement log."
    setErrors(next)
    if (Object.keys(next).length) return
    actions.adjust({ stockId: line.id, qty: n, weight: w, reason: reason.trim() })
    toast.success(`${line.code} adjusted`, { description: `${line.qty} → ${n} pcs` })
    onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Adjust quantity — {line.code}</DialogTitle>
        <DialogDescription>For stock-count differences or damage. Received stock is added through Add stock instead.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="On hand"
          error={errors.qty}
          hint={delta !== 0 ? <span className={delta > 0 ? "text-success" : "text-destructive"}>{delta > 0 ? "+" : ""}{delta} pcs</span> : `Now ${line.qty} pcs`}
        >
          <NumberInput unit="pcs" value={qty} onChange={(e) => onQty(e.target.value)} />
        </FormField>
        <FormField label="Weight" error={errors.weight} hint={`Now ${formatKg(line.weight)}`}>
          <NumberInput
            unit="kg"
            value={weight}
            onChange={(e) => {
              setWeight(e.target.value)
              setWeightTouched(true)
            }}
          />
        </FormField>
        <FormField label="Reason" required error={errors.reason} className="sm:col-span-2">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Monthly count — 2 plates short in bay B-3" className="min-h-20" />
        </FormField>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button onClick={submit}>Save adjustment</Button>
      </DialogFooter>
    </>
  )
}

// ── Edit details ─────────────────────────────────────────────────────

/** Fix a typo in size, grade or make. Every change goes to the audit log. */
export function EditDetailsDialog({ line, open, onOpenChange }: DialogProps & { line: StockLine }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <EditDetailsBody line={line} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function EditDetailsBody({ line, onDone }: { line: StockLine; onDone: () => void }) {
  const { state, actions } = useInventory()
  const assigned = assignedQty(state, line.id)
  const [values, setValues] = useState<EntryValues>(() => toValues(line.attrs, { grade: line.grade, make: line.make }))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = () => {
    const parsed = parseEntry(line.category, values, "details")
    if (!parsed.ok) return setErrors(parsed.errors)
    const count = actions.editDetails({ stockId: line.id, attrs: parsed.entry.attrs, grade: parsed.entry.grade, make: parsed.entry.make })
    if (count) toast.success(`${count} change${count > 1 ? "s" : ""} saved on ${line.code}`, { description: "Recorded in the data-change log" })
    else toast.info("Nothing changed")
    onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit details — {line.code}</DialogTitle>
        <DialogDescription>Correct how this stock is described. Quantity changes go through Adjust quantity.</DialogDescription>
      </DialogHeader>
      {assigned > 0 && (
        <Alert tone="warning">
          {assigned} pcs are assigned to a PO. If you change the size, grade or make they may no longer match its material list.
        </Alert>
      )}
      <AttributeFields
        idPrefix="edit"
        mode="details"
        category={line.category}
        values={values}
        errors={errors}
        onChange={(key, value) => {
          setValues((v) => ({ ...v, [key]: value }))
          setErrors((e) => ({ ...e, [key]: "" }))
        }}
        className="lg:grid-cols-3"
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button onClick={submit}>Save changes</Button>
      </DialogFooter>
    </>
  )
}
