import { useState } from "react"
import { cn } from "cn"
import { ArrowLeftIcon, ClipboardListIcon, LinkIcon, PlusIcon, Trash2Icon, UnlinkIcon, XIcon } from "lucide-react"
import { Link, useParams } from "react-router"
import { toast } from "sonner"

import { StatCard } from "@/components/data-display/stat-card"
import { StatusBadge } from "@/components/data-display/status-badge"
import { Alert } from "@/components/feedback/alert"
import { EmptyState } from "@/components/feedback/empty-state"
import { ProgressBar } from "@/components/feedback/progress-bar"
import { FormField } from "@/components/forms/form-field"
import { NumberInput } from "@/components/forms/number-input"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AssignToRequirementDialog, ReleaseAllDialog, ReleaseDialog } from "@/features/inventory/components/assign-dialogs"
import { AttributeFields } from "@/features/inventory/components/attribute-fields"
import { AnyValue, CategoryBadge, PlantBadge, PoStatusTag } from "@/features/inventory/components/bits"
import { enabledCategories, getCategory } from "@/features/inventory/config"
import { parseEntry, stickyValues, type EntryValues } from "@/features/inventory/entry"
import { useInventory } from "@/features/inventory/inventory-context"
import { availabilityStatus, poSummary, requirementAvailability } from "@/features/inventory/selectors"
import type { Assignment, CategoryId, Requirement } from "@/features/inventory/types"
import { formatCount, formatDate, formatKg } from "@/lib/format"

export function MaterialListDetailPage() {
  const { poId } = useParams()
  const { state, actions } = useInventory()
  const [adding, setAdding] = useState(false)
  const [assigning, setAssigning] = useState<Requirement>()
  const [releasing, setReleasing] = useState<Assignment>()
  const [releaseAll, setReleaseAll] = useState(false)

  const po = state.purchaseOrders.find((p) => p.id === poId)
  if (!po) {
    return (
      <div className="rounded-lg border bg-card">
        <EmptyState
          icon={ClipboardListIcon}
          tone="danger"
          title="PO not found"
          action={
            <Button variant="outline" asChild>
              <Link to="/inventory/material-lists">Back to material lists</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const summary = poSummary(state, po)
  const reqs = state.requirements.filter((r) => r.poId === po.id).map((r) => ({ req: r, ...requirementAvailability(state, r) }))
  const held = summary.activeAssignments
  const heldPieces = held.reduce((s, a) => s + a.qty, 0)
  const canAssign = po.status === "active"
  const canEdit = po.status !== "cancelled"
  const totalWeight = reqs.reduce((s, r) => s + (r.req.weight ?? 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Button variant="ghost" size="sm" asChild className="-ml-3 text-muted-foreground">
            <Link to="/inventory/material-lists">
              <ArrowLeftIcon /> Material lists
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-mono text-2xl font-semibold">{po.number}</h2>
            <PoStatusTag status={po.status} />
          </div>
          <p className="text-[15px]">
            <span className="font-medium">{po.projectName}</span>
            <span className="text-muted-foreground"> · <span className="font-mono">{po.projectCode}</span> · {po.client}</span>
          </p>
        </div>
        <div className="flex gap-2.5 pt-9">
          {po.status === "cancelled" && held.length > 0 && (
            <Button variant="destructive" onClick={() => setReleaseAll(true)}>
              <UnlinkIcon /> Release all stock
            </Button>
          )}
          {canEdit && !adding && (
            <Button variant="outline" onClick={() => setAdding(true)}>
              <PlusIcon /> Add requirement
            </Button>
          )}
        </div>
      </div>

      {po.status === "cancelled" && held.length > 0 && (
        <Alert tone="warning" title="Cancelled PO still holds stock">
          {held.length} assignment{held.length > 1 ? "s" : ""} · {formatCount(heldPieces)} pcs. Release them so the stock is free for other POs.
        </Alert>
      )}
      {po.status === "draft" && (
        <Alert tone="info" title="Draft PO">
          You can prepare the material list now. Stock can be assigned once the PO is active.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Material lines" value={summary.lines} hint={`${formatCount(summary.required)} pcs required`} />
        <StatCard label="Required weight" value={totalWeight ? formatKg(totalWeight) : "—"} hint="Sum of line weights" />
        <div className="flex flex-col gap-2.5 rounded-lg border bg-card px-4 py-4">
          <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-subtle-foreground uppercase">Assigned</span>
          <span className="font-mono text-xl font-semibold">{summary.pct}%</span>
          <ProgressBar value={summary.pct} tone={summary.pct === 100 ? "success" : "info"} size="sm" label="Assigned" />
        </div>
        <StatCard
          label="Short"
          value={<span className={summary.short ? "text-destructive" : "text-success"}>{summary.short} lines</span>}
          hint={summary.partial ? `${summary.partial} more only partly available` : "Checked against free stock only"}
        />
      </div>

      {adding && <RequirementEntry poId={po.id} onClose={() => setAdding(false)} />}

      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-5">
          <CardTitle>Material list</CardTitle>
          <CardDescription>
            Exact match on size; a blank grade or make matches any stock. Availability uses free stock at both plants.
          </CardDescription>
        </CardHeader>
        {reqs.length === 0 ? (
          <EmptyState
            icon={ClipboardListIcon}
            title="No material list yet"
            description="Type what this PO needs, line by line. The gap against stock appears as you add them."
            action={
              canEdit && !adding ? (
                <Button onClick={() => setAdding(true)}>
                  <PlusIcon /> Add requirement
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Material</TableHead>
                <TableHead>Grade · Make</TableHead>
                <TableHead className="text-right">Required</TableHead>
                <TableHead className="text-right">Assigned</TableHead>
                <TableHead className="text-right">Free match</TableHead>
                <TableHead className="text-right">Gap</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-36" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {reqs.map(({ req, assigned, freeMatching, gap, status, remaining }) => {
                const s = availabilityStatus[status]
                const plantsWithStock = [...new Set(requirementAvailability(state, req).candidates.map((c) => c.line.plant))]
                return (
                  <TableRow key={req.id}>
                    <TableCell>
                      <div className="space-y-1.5">
                        <CategoryBadge category={req.category} />
                        <p className="font-medium">{getCategory(req.category).describe(req.attrs)}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-[13px]">
                      <span className="font-mono"><AnyValue value={req.grade} /></span>
                      <span className="text-muted-foreground"> · <AnyValue value={req.make} /></span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="block font-mono text-sm font-semibold">{formatCount(req.qty)}</span>
                      {req.weight ? <span className="font-mono text-xs text-subtle-foreground">{formatKg(req.weight)}</span> : null}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-info-foreground">{formatCount(assigned)}</TableCell>
                    <TableCell className="text-right">
                      <span className="block font-mono text-sm text-success">{formatCount(freeMatching)}</span>
                      <span className="flex justify-end gap-1">
                        {plantsWithStock.map((p) => (
                          <span key={p} className="font-mono text-[11px] text-subtle-foreground">{p}</span>
                        ))}
                      </span>
                    </TableCell>
                    <TableCell className={cn("text-right font-mono text-sm font-semibold", gap ? "text-destructive" : "text-subtle-foreground")}>
                      {gap ? formatCount(gap) : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {remaining > 0 && freeMatching > 0 && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span tabIndex={canAssign ? -1 : 0}>
                                <Button variant="tertiary" size="sm" disabled={!canAssign} onClick={() => setAssigning(req)}>
                                  <LinkIcon /> Assign
                                </Button>
                              </span>
                            </TooltipTrigger>
                            {!canAssign && <TooltipContent>Only active POs can hold stock</TooltipContent>}
                          </Tooltip>
                        )}
                        {canEdit && assigned === 0 && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Remove line"
                            className="text-subtle-foreground hover:text-destructive"
                            onClick={() => {
                              actions.removeRequirement(req.id)
                              toast.success("Line removed from the material list")
                            }}
                          >
                            <Trash2Icon />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2} className="text-[13px] font-medium tracking-wide text-muted-foreground uppercase">
                  Total
                </TableCell>
                <TableCell className="text-right">
                  <span className="block font-mono text-sm font-semibold">{formatCount(summary.required)} pcs</span>
                  <span className="font-mono text-xs text-muted-foreground">{totalWeight ? formatKg(totalWeight) : ""}</span>
                </TableCell>
                <TableCell className="text-right font-mono text-sm font-semibold">{formatCount(summary.assigned)}</TableCell>
                <TableCell colSpan={4} />
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-5">
          <CardTitle>Stock held for this PO</CardTitle>
          <CardDescription>Assigned pieces, by stock line. Release by hand if the PO changes (MOM D14).</CardDescription>
        </CardHeader>
        {held.length === 0 ? (
          <EmptyState icon={LinkIcon} tone="neutral" className="py-10" title="Nothing assigned yet" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Stock line</TableHead>
                <TableHead>Material</TableHead>
                <TableHead>Plant</TableHead>
                <TableHead className="text-right">Held</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {held.map((a) => {
                const line = state.stock.find((s) => s.id === a.stockId)
                if (!line) return null
                return (
                  <TableRow key={a.id}>
                    <TableCell>
                      <Link to={`/inventory/stock/${line.id}`} className="font-mono text-sm font-semibold hover:text-primary hover:underline">
                        {line.code}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="block font-medium">{getCategory(line.category).describe(line.attrs)}</span>
                      <span className="text-xs text-muted-foreground">{line.grade} · {line.make}</span>
                    </TableCell>
                    <TableCell>
                      <PlantBadge plant={line.plant} />
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-semibold">{formatCount(a.qty)}</TableCell>
                    <TableCell>
                      <span className="block font-mono text-[13px]">{formatDate(a.assignedAt)}</span>
                      <span className="text-xs text-muted-foreground">{a.by}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive-soft" onClick={() => setReleasing(a)}>
                        <UnlinkIcon /> Release
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {assigning && <AssignToRequirementDialog requirement={assigning} open onOpenChange={() => setAssigning(undefined)} />}
      {releasing && (
        <ReleaseDialog
          assignment={releasing}
          line={state.stock.find((s) => s.id === releasing.stockId)!}
          po={po}
          open
          onOpenChange={() => setReleasing(undefined)}
        />
      )}
      {releaseAll && <ReleaseAllDialog po={po} count={held.length} pieces={heldPieces} open onOpenChange={setReleaseAll} />}
    </div>
  )
}

/** Inline entry: fill a line, click Add, repeat (MOM O6). Saves each line straight to the list. */
function RequirementEntry({ poId, onClose }: { poId: string; onClose: () => void }) {
  const { actions } = useInventory()
  const [category, setCategory] = useState<CategoryId>("plates")
  const [values, setValues] = useState<EntryValues>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [added, setAdded] = useState(0)
  const def = getCategory(category)

  const parsedForEstimate = parseEntry(category, values, "requirement")
  const estimate = parsedForEstimate.ok ? def.estimateWeight?.(parsedForEstimate.entry.attrs, parsedForEstimate.entry.qty) : null

  const setValue = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: "" }))
  }

  const add = () => {
    const parsed = parseEntry(category, values, "requirement")
    if (!parsed.ok) return setErrors(parsed.errors)
    const { attrs, grade, make, qty, weight } = parsed.entry
    actions.addRequirements(poId, [
      { category, attrs, grade: grade || undefined, make: make || undefined, qty, weight: weight || (estimate ? Math.round(estimate * 10) / 10 : undefined) },
    ])
    setAdded((n) => n + 1)
    setValues(stickyValues(category, values))
    toast.success(`${def.label} line added`, { description: def.describe(attrs) })
  }

  return (
    <Card className="border-primary/40 ring-3 ring-primary/10">
      <CardHeader className="border-b">
        <CardTitle>Add requirement</CardTitle>
        <CardDescription>
          Leave Grade or Make as “Any” if the PO doesn't fix it.{added > 0 && ` ${added} added so far.`}
        </CardDescription>
        <CardAction>
          <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
            <XIcon />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Category" id="req-category">
              <Select
                value={category}
                onValueChange={(v) => {
                  setCategory(v as CategoryId)
                  setValues({})
                  setErrors({})
                }}
              >
                <SelectTrigger id="req-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {enabledCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <c.icon className="size-4" /> {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <AttributeFields idPrefix="req" category={category} values={values} onChange={setValue} errors={errors} mode="requirement" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField id="req-qty" label="Qty required" error={errors.qty}>
              <NumberInput unit="pcs" placeholder="0" value={values.qty ?? ""} onChange={(e) => setValue("qty", e.target.value)} />
            </FormField>
            <FormField
              id="req-weight"
              label="Weight"
              error={errors.weight}
              hint={estimate ? `Leave blank to use ≈ ${formatKg(estimate)}` : "Optional — the PO may be defined in weights"}
            >
              <NumberInput unit="kg" placeholder={estimate ? String(Math.round(estimate)) : "0"} value={values.weight ?? ""} onChange={(e) => setValue("weight", e.target.value)} />
            </FormField>
          </div>
          <div className="flex justify-end gap-3 border-t pt-5">
            <Button type="button" variant="outline" onClick={onClose}>
              Done
            </Button>
            <Button type="submit">
              <PlusIcon /> Add line
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
