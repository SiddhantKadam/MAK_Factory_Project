import { useRef, useState } from "react"
import { cn } from "cn"
import { ArrowLeftIcon, CheckIcon, CornerDownLeftIcon, MapPinIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { Link, useBlocker, useNavigate } from "react-router"
import { toast } from "sonner"

import { CountBadge } from "@/components/data-display/count-badge"
import { Tag } from "@/components/data-display/tag"
import { EmptyState } from "@/components/feedback/empty-state"
import { DateInput } from "@/components/forms/date-input"
import { FormField } from "@/components/forms/form-field"
import { NumberInput } from "@/components/forms/number-input"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AttributeFields } from "@/features/inventory/components/attribute-fields"
import { CategoryBadge } from "@/features/inventory/components/bits"
import { enabledCategories, getCategory, plantLabel, plants } from "@/features/inventory/config"
import { parseEntry, stickyValues, type EntryValues, type ParsedEntry } from "@/features/inventory/entry"
import type { NewStockLine } from "@/features/inventory/inventory-context"
import { useInventory } from "@/features/inventory/inventory-context"
import { matches, requirementAvailability } from "@/features/inventory/selectors"
import type { CategoryId, PlantId } from "@/features/inventory/types"
import { formatCount, formatKg } from "@/lib/format"

type Staged = ParsedEntry & { key: string; category: CategoryId; assignTo?: { poId: string; requirementId: string } }

const NONE = "__none"
const today = () => new Date().toISOString().slice(0, 10)

export function AddStockPage() {
  const { state, actions } = useInventory()
  const navigate = useNavigate()

  const [plant, setPlant] = useState<PlantId>("PUN")
  const [receivedOn, setReceivedOn] = useState(today)
  const [reference, setReference] = useState("")
  const [category, setCategory] = useState<CategoryId>("plates")
  const [values, setValues] = useState<EntryValues>({})
  const [weightTouched, setWeightTouched] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [staged, setStaged] = useState<Staged[]>([])
  const [saving, setSaving] = useState(false)
  // A ref, not state: the blocker runs during the navigate() call in save(),
  // before a state update from the same handler would be visible.
  const savedRef = useRef(false)

  const def = getCategory(category)

  // Weight suggestion for flat material, until the user types their own
  const parsedForEstimate = parseEntry(category, { ...values, weight: "1" }, "stock")
  const estimate = parsedForEstimate.ok ? def.estimateWeight?.(parsedForEstimate.entry.attrs, parsedForEstimate.entry.qty) : null
  const shownWeight = !weightTouched && estimate ? String(Math.round(estimate * 10) / 10) : (values.weight ?? "")

  // POs whose material list needs exactly this material (for "Assign on arrival")
  const probe = parsedForEstimate.ok ? { ...parsedForEstimate.entry, category } : undefined
  const assignOptions = probe
    ? state.requirements
        .map((req) => ({ req, po: state.purchaseOrders.find((p) => p.id === req.poId)! }))
        .filter(({ req, po }) => po?.status === "active" && matches(req, probe))
        .map((o) => ({ ...o, remaining: requirementAvailability(state, o.req).remaining }))
        .filter((o) => o.remaining > 0)
    : []

  const [assignTo, setAssignTo] = useState(NONE)
  const assignChoice = assignOptions.find((o) => o.req.id === assignTo)

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !savedRef.current && staged.length > 0 && currentLocation.pathname !== nextLocation.pathname
  )

  const setValue = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: "" }))
    if (key === "weight") setWeightTouched(true)
  }

  const changeCategory = (next: CategoryId) => {
    setCategory(next)
    setValues({})
    setErrors({})
    setWeightTouched(false)
    setAssignTo(NONE)
  }

  const addLine = () => {
    const parsed = parseEntry(category, { ...values, weight: shownWeight }, "stock")
    if (!parsed.ok) {
      setErrors(parsed.errors)
      const first = [...def.fields.map((f) => f.key), "grade", "make", "qty", "weight"].find((k) => parsed.errors[k])
      document.getElementById(`entry-${first}`)?.focus()
      return
    }
    setStaged((s) => [
      ...s,
      {
        ...parsed.entry,
        key: crypto.randomUUID(),
        category,
        assignTo: assignChoice ? { poId: assignChoice.po.id, requirementId: assignChoice.req.id } : undefined,
      },
    ])
    // Keep the size/grade/make so the next similar line is quick to enter
    setValues(stickyValues(category, values))
    setWeightTouched(false)
    setAssignTo(NONE)
    const firstOpen = def.fields.find((f) => !f.sticky)?.key ?? "qty"
    requestAnimationFrame(() => document.getElementById(`entry-${firstOpen}`)?.focus())
  }

  /** Which existing line a staged entry will top up, if any */
  const existingFor = (s: Staged) =>
    state.stock.find(
      (l) =>
        !l.isOffcut &&
        l.plant === plant &&
        l.category === s.category &&
        l.grade === s.grade &&
        l.make === s.make &&
        getCategory(s.category).fields.every((f) => String(l.attrs[f.key]) === String(s.attrs[f.key]))
    )

  const save = () => {
    setSaving(true)
    savedRef.current = true
    const lines: NewStockLine[] = staged.map(({ category, attrs, grade, make, qty, weight, assignTo }) => ({
      category, attrs, grade, make, qty, weight, assignTo,
    }))
    const result = actions.addStock({ plant, receivedOn, reference: reference.trim() || undefined, lines })
    toast.success(`${staged.length} line${staged.length > 1 ? "s" : ""} added to ${plantLabel(plant)} stock`, {
      description: [
        result.created.length && `${result.created.length} new`,
        result.toppedUp.length && `${result.toppedUp.length} topped up`,
        result.assigned && `${formatCount(result.assigned)} pcs assigned`,
      ]
        .filter(Boolean)
        .join(" · "),
    })
    navigate(`/inventory?plant=${plant}`)
  }

  const totalQty = staged.reduce((s, l) => s + l.qty, 0)
  const totalWeight = staged.reduce((s, l) => s + l.weight, 0)

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-8 pt-8 pb-12">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" asChild className="-ml-3 text-muted-foreground">
          <Link to="/inventory">
            <ArrowLeftIcon /> Inventory
          </Link>
        </Button>
        <div className="space-y-1.5">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight">Add stock</h1>
          <p className="text-[15px] text-muted-foreground">
            Record material that has arrived. Add each line, check the list, then save them together.
          </p>
        </div>
      </div>

      {/* 1 · Receipt */}
      <Card>
        <CardHeader className="border-b">
          <CardTitle>
            <StepNo n={1} /> Where and when
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-2">
            <p className="text-sm font-semibold">Plant</p>
            <div role="radiogroup" aria-label="Plant" className="grid grid-cols-2 gap-3">
              {plants.map((p) => {
                const active = plant === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={staged.length > 0 && !active}
                    onClick={() => setPlant(p.id)}
                    className={cn(
                      "flex items-center gap-3 rounded-md border px-3.5 py-2.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
                      active ? "border-primary bg-accent/50" : "hover:bg-muted"
                    )}
                  >
                    <MapPinIcon className={cn("size-4 shrink-0", active ? "text-primary" : "text-subtle-foreground")} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{p.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{p.city}</span>
                    </span>
                    {active && <CheckIcon className="ml-auto size-4 text-primary" />}
                  </button>
                )
              })}
            </div>
            {staged.length > 0 && <p className="text-xs text-muted-foreground">Save or clear the list to switch plant.</p>}
          </div>
          <FormField label="Received on">
            <DateInput value={receivedOn} max={today()} onChange={(e) => setReceivedOn(e.target.value)} />
          </FormField>
          <FormField label="Reference" hint="Optional — challan or invoice no.">
            <Input className="font-mono" placeholder="DC/2026/1182" value={reference} onChange={(e) => setReference(e.target.value)} />
          </FormField>
        </CardContent>
      </Card>

      {/* 2 · Entry */}
      <Card>
        <CardHeader className="border-b">
          <CardTitle>
            <StepNo n={2} /> Line item
          </CardTitle>
          <CardDescription>Fields change with the category. Press Enter or Add to put the line on the list.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {enabledCategories.map((c) => {
              const Icon = c.icon
              const active = c.id === category
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => changeCategory(c.id)}
                  title={c.hint}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-md border px-2 py-3 text-[13px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/25",
                    active ? "border-primary bg-accent/50 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="size-5" />
                  {c.label}
                </button>
              )
            })}
          </div>

          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              addLine()
            }}
            className="space-y-5"
          >
            <AttributeFields category={category} values={values} onChange={setValue} errors={errors} mode="stock" />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField id="entry-qty" label="Qty" error={errors.qty}>
                <NumberInput unit="pcs" placeholder="0" value={values.qty ?? ""} onChange={(e) => setValue("qty", e.target.value)} />
              </FormField>
              <FormField
                id="entry-weight"
                label="Weight (total)"
                error={errors.weight}
                hint={
                  estimate && weightTouched ? (
                    <button type="button" className="text-link hover:underline" onClick={() => setWeightTouched(false)}>
                      Use estimate · {formatKg(estimate)}
                    </button>
                  ) : estimate ? (
                    "Estimated from size — edit if weighed"
                  ) : undefined
                }
              >
                <NumberInput unit="kg" placeholder="0" value={shownWeight} onChange={(e) => setValue("weight", e.target.value)} />
              </FormField>
              <FormField
                id="entry-assign"
                label="Assign on arrival"
                className="lg:col-span-2"
                hint={assignOptions.length ? `${assignOptions.length} PO${assignOptions.length > 1 ? "s" : ""} need this exact material` : "No active PO needs this exact material"}
              >
                <Select value={assignTo} onValueChange={setAssignTo} disabled={!assignOptions.length}>
                  <SelectTrigger id="entry-assign" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Keep as free stock</SelectItem>
                    {assignOptions.map(({ req, po, remaining }) => (
                      <SelectItem key={req.id} value={req.id}>
                        <span className="font-mono">{po.number}</span>
                        <span className="text-muted-foreground">· needs {formatCount(remaining)}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <div className="flex items-center justify-end gap-3 border-t pt-5">
              <span className="hidden items-center gap-1.5 text-xs text-subtle-foreground sm:flex">
                <CornerDownLeftIcon className="size-3.5" /> Enter adds the line
              </span>
              <Button type="button" variant="ghost" onClick={() => changeCategory(category)}>
                Clear fields
              </Button>
              <Button type="submit">
                <PlusIcon /> Add to list
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 3 · Staged list */}
      <Card>
        <CardHeader className="border-b">
          <CardTitle>
            <StepNo n={3} /> Lines to save <CountBadge>{staged.length}</CountBadge>
          </CardTitle>
          {staged.length > 0 && (
            <CardAction>
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setStaged([])}>
                Clear list
              </Button>
            </CardAction>
          )}
        </CardHeader>
        {staged.length === 0 ? (
          <EmptyState
            tone="neutral"
            icon={PlusIcon}
            className="py-10"
            title="No lines yet"
            description="Lines you add appear here. Nothing is saved until you click Save."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Grade · Make</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Weight</TableHead>
                <TableHead>Goes to</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {staged.map((s, i) => {
                const existing = existingFor(s)
                const po = s.assignTo && state.purchaseOrders.find((p) => p.id === s.assignTo!.poId)
                return (
                  <TableRow key={s.key}>
                    <TableCell className="font-mono text-[13px] text-subtle-foreground">{i + 1}</TableCell>
                    <TableCell>
                      <CategoryBadge category={s.category} />
                    </TableCell>
                    <TableCell className="font-medium">{getCategory(s.category).describe(s.attrs)}</TableCell>
                    <TableCell className="text-[13px]">
                      <span className="font-mono">{s.grade}</span> <span className="text-muted-foreground">· {s.make}</span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-semibold">{formatCount(s.qty)}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatKg(s.weight)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        {existing ? (
                          <Tag variant="soft" shape="square" size="sm">Tops up {existing.code}</Tag>
                        ) : (
                          <Tag tone="success" variant="soft" shape="square" size="sm">New line</Tag>
                        )}
                        {po && <Tag tone="info" variant="soft" shape="square" size="sm">→ {po.number}</Tag>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove line ${i + 1}`}
                        className="text-subtle-foreground hover:text-destructive"
                        onClick={() => setStaged((all) => all.filter((x) => x.key !== s.key))}
                      >
                        <Trash2Icon />
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={4} className="text-[13px] font-medium tracking-wide text-muted-foreground uppercase">
                  Total
                </TableCell>
                <TableCell className="text-right font-mono text-sm font-semibold">{formatCount(totalQty)} pcs</TableCell>
                <TableCell className="text-right font-mono text-sm font-semibold">{formatKg(totalWeight)}</TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          </Table>
        )}
        <CardFooter className="justify-between">
          <p className="text-sm text-muted-foreground">
            Saving to <span className="font-semibold text-foreground">{plantLabel(plant)}</span>
            {reference && (
              <>
                {" "}· ref <span className="font-mono text-foreground">{reference}</span>
              </>
            )}
          </p>
          <div className="flex gap-3">
            <Button variant="outline" asChild>
              <Link to="/inventory">Cancel</Link>
            </Button>
            <Button onClick={save} disabled={staged.length === 0} loading={saving}>
              <CheckIcon /> Save {staged.length > 0 && `${staged.length} line${staged.length > 1 ? "s" : ""}`}
            </Button>
          </div>
        </CardFooter>
      </Card>

      <Dialog open={blocker.state === "blocked"} onOpenChange={(open) => !open && blocker.reset?.()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave without saving?</DialogTitle>
            <DialogDescription>
              {staged.length} line{staged.length > 1 ? "s are" : " is"} on the list and not saved yet. They'll be lost if you leave.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => blocker.reset?.()}>
              Stay
            </Button>
            <Button variant="destructive" onClick={() => blocker.proceed?.()}>
              Leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StepNo({ n }: { n: number }) {
  return (
    <span className="grid size-6 place-items-center rounded-md bg-brand-soft font-mono text-xs font-semibold text-primary">{n}</span>
  )
}
