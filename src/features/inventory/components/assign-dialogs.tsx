import { useState } from "react"
import { cn } from "cn"
import { ClipboardListIcon, LinkIcon, UnlinkIcon } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"

import { EmptyState } from "@/components/feedback/empty-state"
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { AnyValue, PlantBadge } from "@/features/inventory/components/bits"
import { getCategory } from "@/features/inventory/config"
import { useInventory } from "@/features/inventory/inventory-context"
import { freeQty, matches, requirementAvailability, unitWeight } from "@/features/inventory/selectors"
import type { Assignment, PurchaseOrder, Requirement, StockLine } from "@/features/inventory/types"
import { formatCount, formatKg } from "@/lib/format"

type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void }

const wholeNumber = (v: string) => /^\d+$/.test(v.trim()) ? Number(v) : NaN

// ── Assign from a stock line ─────────────────────────────────────────

/** Pick which PO material-list line this stock goes to (MOM D13). */
export function AssignFromStockDialog({ line, open, onOpenChange }: DialogProps & { line: StockLine }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <AssignFromStockBody line={line} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function AssignFromStockBody({ line, onDone }: { line: StockLine; onDone: () => void }) {
  const { state, actions } = useInventory()
  const category = getCategory(line.category)
  const free = freeQty(state, line)

  const options = state.requirements
    .map((req) => ({ req, po: state.purchaseOrders.find((p) => p.id === req.poId)! }))
    .filter(({ req, po }) => po?.status === "active" && matches(req, line))
    .map((o) => ({ ...o, remaining: requirementAvailability(state, o.req).remaining }))
    .filter((o) => o.remaining > 0)

  const [reqId, setReqId] = useState(options[0]?.req.id ?? "")
  const selected = options.find((o) => o.req.id === reqId)
  const max = Math.min(free, selected?.remaining ?? 0)
  const [qty, setQty] = useState(max ? String(max) : "")
  const [error, setError] = useState<string>()

  const submit = () => {
    const n = wholeNumber(qty)
    if (!selected) return
    if (!Number.isFinite(n) || n < 1) return setError("Enter whole pieces, 1 or more.")
    if (n > max) return setError(`At most ${formatCount(max)} — that's ${n > free ? "all the free stock" : "what the PO still needs"}.`)
    actions.assign({ stockId: line.id, requirementId: selected.req.id, qty: n })
    toast.success(`${formatCount(n)} ${category.noun}${n > 1 ? "s" : ""} assigned to ${selected.po.number}`, {
      description: `${line.code} · ${formatCount(free - n)} left free`,
    })
    onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Assign {line.code} to a PO</DialogTitle>
        <DialogDescription>
          {category.describe(line.attrs)} · {line.grade} · {line.make} —{" "}
          <span className="font-mono font-semibold text-success">{formatCount(free)} free</span>
        </DialogDescription>
      </DialogHeader>

      {options.length === 0 ? (
        <EmptyState
          icon={ClipboardListIcon}
          tone="neutral"
          className="px-0 py-4"
          title="No active PO needs this exact material"
          description="Stock is assigned to a line of a PO's material list. Add the requirement to the material list first — size, grade and make must match."
          action={
            <Button variant="outline" asChild>
              <Link to="/inventory/material-lists">Open material lists</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="space-y-2.5">
            <p className="text-sm font-semibold">Material list line</p>
            <RadioGroup
              value={reqId}
              onValueChange={(v) => {
                setReqId(v)
                const o = options.find((x) => x.req.id === v)
                setQty(String(Math.min(free, o?.remaining ?? 0)))
                setError(undefined)
              }}
              className="gap-2"
            >
              {options.map(({ req, po, remaining }) => (
                <label
                  key={req.id}
                  htmlFor={`opt-${req.id}`}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 transition-colors hover:bg-muted/60",
                    reqId === req.id && "border-primary bg-accent/40 hover:bg-accent/40"
                  )}
                >
                  <RadioGroupItem id={`opt-${req.id}`} value={req.id} className="mt-0.5" />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-sm font-semibold">{po.number}</span>
                      <span className="truncate text-sm text-muted-foreground">{po.projectName}</span>
                    </span>
                    <span className="block text-[13px] text-muted-foreground">
                      Grade <AnyValue value={req.grade} /> · Make <AnyValue value={req.make} />
                    </span>
                  </span>
                  <span className="text-right font-mono text-[13px]">
                    <span className="block font-semibold">{formatCount(remaining)}</span>
                    <span className="text-subtle-foreground">still needed</span>
                  </span>
                </label>
              ))}
            </RadioGroup>
          </div>

          <FormField
            label="Pieces to assign"
            error={error}
            hint={selected ? `Up to ${formatCount(max)} · ≈ ${formatKg(max * unitWeight(line))}` : undefined}
          >
            <NumberInput
              unit="pcs"
              value={qty}
              onChange={(e) => {
                setQty(e.target.value)
                setError(undefined)
              }}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              className="max-w-48"
            />
          </FormField>
        </div>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button onClick={submit} disabled={!selected || free === 0}>
          <LinkIcon /> Assign
        </Button>
      </DialogFooter>
    </>
  )
}

// ── Assign to a requirement ──────────────────────────────────────────

/** Pick stock lines (either plant) for one material-list line. */
export function AssignToRequirementDialog({ requirement, open, onOpenChange }: DialogProps & { requirement: Requirement }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <AssignToRequirementBody requirement={requirement} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function AssignToRequirementBody({ requirement, onDone }: { requirement: Requirement; onDone: () => void }) {
  const { state, actions } = useInventory()
  const category = getCategory(requirement.category)
  const po = state.purchaseOrders.find((p) => p.id === requirement.poId)
  const { remaining, candidates } = requirementAvailability(state, requirement)
  const [picked, setPicked] = useState<Record<string, string>>({})

  const total = candidates.reduce((sum, c) => sum + (wholeNumber(picked[c.line.id] ?? "0") || 0), 0)
  const invalid = candidates.some((c) => {
    const raw = picked[c.line.id]
    if (!raw) return false
    const n = wholeNumber(raw)
    return !Number.isFinite(n) || n > c.free
  })
  const over = total > remaining

  /** Fill from the largest free lines first */
  const autofill = () => {
    let left = remaining
    const next: Record<string, string> = {}
    for (const c of [...candidates].sort((a, b) => b.free - a.free)) {
      if (left <= 0) break
      const take = Math.min(left, c.free)
      next[c.line.id] = String(take)
      left -= take
    }
    setPicked(next)
  }

  const submit = () => {
    for (const c of candidates) {
      const n = wholeNumber(picked[c.line.id] ?? "")
      if (n > 0) actions.assign({ stockId: c.line.id, requirementId: requirement.id, qty: n })
    }
    toast.success(`${formatCount(total)} ${category.noun}${total > 1 ? "s" : ""} assigned to ${po?.number}`, {
      description: total < remaining ? `${formatCount(remaining - total)} still needed` : "This line is now fully assigned",
    })
    onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Assign stock to {po?.number}</DialogTitle>
        <DialogDescription>
          {category.label} · {category.describe(requirement.attrs)} · Grade <AnyValue value={requirement.grade} /> · Make{" "}
          <AnyValue value={requirement.make} /> —{" "}
          <span className="font-mono font-semibold text-foreground">{formatCount(remaining)} still needed</span>
        </DialogDescription>
      </DialogHeader>

      {candidates.length === 0 ? (
        <EmptyState
          icon={ClipboardListIcon}
          tone="danger"
          className="px-0 py-4"
          title="No matching free stock"
          description="Nothing in either plant matches this size, grade and make with free pieces. Add stock when it arrives, then assign it here."
          action={
            <Button variant="outline" asChild>
              <Link to="/inventory/add">Add stock</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Matching free stock</p>
            <Button variant="tertiary" size="sm" onClick={autofill}>
              Fill {formatCount(Math.min(remaining, candidates.reduce((s, c) => s + c.free, 0)))} automatically
            </Button>
          </div>
          <div className="divide-y rounded-md border">
            {candidates.map(({ line, free }) => {
              const raw = picked[line.id] ?? ""
              const n = wholeNumber(raw)
              const bad = raw !== "" && (!Number.isFinite(n) || n > free)
              return (
                <div key={line.id} className="grid grid-cols-[1fr_auto_8rem] items-center gap-4 px-4 py-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold">{line.code}</span>
                      <PlantBadge plant={line.plant} />
                    </div>
                    <p className="truncate text-[13px] text-muted-foreground">
                      {line.grade} · {line.make}
                    </p>
                  </div>
                  <span className="text-right font-mono text-[13px] text-success">{formatCount(free)} free</span>
                  <NumberInput
                    unit="pcs"
                    placeholder="0"
                    aria-label={`Pieces from ${line.code}`}
                    aria-invalid={bad || undefined}
                    value={raw}
                    onChange={(e) => setPicked((p) => ({ ...p, [line.id]: e.target.value }))}
                  />
                </div>
              )
            })}
          </div>
          <p className={cn("text-right font-mono text-sm", over ? "text-destructive" : "text-muted-foreground")}>
            {formatCount(total)} / {formatCount(remaining)} selected
            {over && " — more than the PO needs"}
          </p>
        </div>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button onClick={submit} disabled={total === 0 || invalid || over}>
          <LinkIcon /> Assign {total > 0 && formatCount(total)}
        </Button>
      </DialogFooter>
    </>
  )
}

// ── Release ──────────────────────────────────────────────────────────

/** Give assigned pieces back to free stock (MOM D14). */
export function ReleaseDialog({
  assignment,
  line,
  po,
  open,
  onOpenChange,
}: DialogProps & { assignment: Assignment; line: StockLine; po?: PurchaseOrder }) {
  const { actions } = useInventory()
  const [note, setNote] = useState("")

  const submit = () => {
    actions.release({ assignmentId: assignment.id, note: note.trim() || undefined })
    toast.success(`${formatCount(assignment.qty)} pcs released from ${po?.number}`, {
      description: `${line.code} — back in free stock`,
    })
    onOpenChange(false)
    setNote("")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release {formatCount(assignment.qty)} pcs?</DialogTitle>
          <DialogDescription>
            <span className="font-mono text-foreground">{line.code}</span> will no longer be held for{" "}
            <span className="font-mono text-foreground">{po?.number}</span>. The pieces go back to free stock and the
            material list shows the gap again.
          </DialogDescription>
        </DialogHeader>
        <FormField label="Reason" hint="Optional — shown in the movement log.">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Drawing revised, wrong length assigned" className="min-h-20" />
        </FormField>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="destructive" onClick={submit}>
            <UnlinkIcon /> Release
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Release everything a cancelled PO still holds (MOM D14). */
export function ReleaseAllDialog({ po, count, pieces, open, onOpenChange }: DialogProps & { po: PurchaseOrder; count: number; pieces: number }) {
  const { actions } = useInventory()
  const [note, setNote] = useState(po.status === "cancelled" ? "PO cancelled" : "")

  const submit = () => {
    const released = actions.releaseAllForPo(po.id, note.trim() || undefined)
    toast.success(`Released ${released} assignment${released === 1 ? "" : "s"} from ${po.number}`, {
      description: `${formatCount(pieces)} pcs are free stock again`,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release all stock held by {po.number}?</DialogTitle>
          <DialogDescription>
            {count} assignment{count === 1 ? "" : "s"} · {formatCount(pieces)} pcs go back to free stock. The material list
            stays, so you can assign again if the PO is reinstated.
          </DialogDescription>
        </DialogHeader>
        <FormField label="Reason">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20" />
        </FormField>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="destructive" onClick={submit}>
            <UnlinkIcon /> Release all
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
