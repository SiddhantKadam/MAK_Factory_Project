import { useMemo, useState } from "react"
import { cn } from "cn"
import {
  ArrowDownIcon,
  ArrowDownToLineIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  EyeIcon,
  FilterXIcon,
  LinkIcon,
  PackageIcon,
  PencilIcon,
  RotateCcwIcon,
  ScissorsIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import { Link, useNavigate, useSearchParams } from "react-router"
import { toast } from "sonner"

import { RowActionsMenu, type RowAction } from "@/components/actions/row-actions-menu"
import { SegmentedControl } from "@/components/actions/segmented-control"
import { CountBadge } from "@/components/data-display/count-badge"
import { StatCard } from "@/components/data-display/stat-card"
import { Tag } from "@/components/data-display/tag"
import { Alert } from "@/components/feedback/alert"
import { EmptyState } from "@/components/feedback/empty-state"
import { SearchInput } from "@/components/forms/search-input"
import { Pagination } from "@/components/navigation/pagination"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AssignFromStockDialog } from "@/features/inventory/components/assign-dialogs"
import { AvailabilityMeter, CategoryBadge, OffcutTag, PlantBadge } from "@/features/inventory/components/bits"
import { AdjustDialog, EditDetailsDialog, RecordCutDialog } from "@/features/inventory/components/stock-dialogs"
import { categories, enabledCategories, formatAttr, getCategory, plants } from "@/features/inventory/config"
import { useInventory } from "@/features/inventory/inventory-context"
import { stockSplit } from "@/features/inventory/selectors"
import type { CategoryId, StockLine } from "@/features/inventory/types"
import { formatCount, formatKg } from "@/lib/format"

type View = "in-stock" | "free" | "assigned" | "offcuts" | "used-up" | "all"
type SortKey = "code" | "qty" | "free" | "weight"
type DialogKind = "assign" | "cut" | "adjust" | "edit"

const views: { value: View; label: string }[] = [
  { value: "in-stock", label: "In stock" },
  { value: "free", label: "Has free stock" },
  { value: "assigned", label: "Has assigned stock" },
  { value: "offcuts", label: "Offcuts only" },
  { value: "used-up", label: "Used up (0 pcs)" },
  { value: "all", label: "All lines" },
]

const DEFAULTS = { category: "all", plant: "all", view: "in-stock", sort: "code", dir: "asc", page: "1", size: "25", q: "" }

export function StockListPage() {
  const { state, actions } = useInventory()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<{ kind: DialogKind; line: StockLine }>()

  // Filters live in the URL so they survive Back and can be shared.
  // Anything unrecognised (old or hand-edited links) falls back to the default.
  const get = (key: keyof typeof DEFAULTS, allowed?: readonly string[]) => {
    const value = params.get(key)
    return value !== null && (!allowed || allowed.includes(value)) ? value : DEFAULTS[key]
  }
  const category = get("category", ["all", ...enabledCategories.map((c) => c.id)]) as "all" | CategoryId
  const plant = get("plant", ["all", ...plants.map((p) => p.id)])
  const view = get("view", views.map((v) => v.value)) as View
  const q = get("q")
  const sort = get("sort", ["code", "qty", "free", "weight"]) as SortKey
  const dir = get("dir", ["asc", "desc"])
  const page = Math.max(1, Number(get("page")) || 1)
  const pageSize = Math.max(1, Number(get("size")) || 25)

  const set = (patch: Partial<Record<keyof typeof DEFAULTS, string>>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || v === DEFAULTS[k as keyof typeof DEFAULTS]) next.delete(k)
          else next.set(k, v)
        }
        if (!("page" in patch)) next.delete("page")
        return next
      },
      { replace: true }
    )

  const rows = useMemo(
    () => state.stock.map((line) => ({ line, ...stockSplit(state, line), text: getCategory(line.category).describe(line.attrs) })),
    [state]
  )

  // Category counts follow the plant + view filters, not the category itself
  const base = rows.filter((r) => {
    if (plant !== "all" && r.line.plant !== plant) return false
    switch (view) {
      case "in-stock": return r.qty > 0
      case "free": return r.free > 0
      case "assigned": return r.assigned > 0
      case "offcuts": return r.line.isOffcut && r.qty > 0
      case "used-up": return r.qty === 0
      default: return true
    }
  })

  const needle = q.trim().toLowerCase()
  const filtered = base
    .filter((r) => category === "all" || r.line.category === category)
    .filter(
      (r) =>
        !needle ||
        [r.line.code, r.text, r.line.grade, r.line.make, r.line.reference ?? "", getCategory(r.line.category).label]
          .join(" ")
          .toLowerCase()
          .includes(needle)
    )
    .sort((a, b) => {
      const sign = dir === "desc" ? -1 : 1
      if (sort === "code") return a.line.code.localeCompare(b.line.code) * sign
      if (sort === "weight") return (a.line.weight - b.line.weight) * sign
      return (a[sort] - b[sort]) * sign
    })

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const totals = filtered.reduce(
    (t, r) => ({ qty: t.qty + r.qty, weight: t.weight + r.line.weight, free: t.free + r.freeWeight, assigned: t.assigned + r.assignedWeight }),
    { qty: 0, weight: 0, free: 0, assigned: 0 }
  )
  const offcuts = filtered.filter((r) => r.line.isOffcut && r.qty > 0).length
  const filtersActive = category !== "all" || plant !== "all" || view !== "in-stock" || needle !== ""
  const catDef = category === "all" ? undefined : getCategory(category)

  const toggleSort = (key: SortKey) => set({ sort: key, dir: sort === key && dir === "asc" ? "desc" : "asc" })

  const actionsFor = (line: StockLine, free: number): RowAction[] => [
    { label: "View details", icon: EyeIcon, onSelect: () => navigate(`/inventory/stock/${line.id}`) },
    { label: "Assign to PO", icon: LinkIcon, onSelect: () => setDialog({ kind: "assign", line }), disabled: free === 0 },
    ...(getCategory(line.category).offcuts
      ? [{ label: "Record cut", icon: ScissorsIcon, onSelect: () => setDialog({ kind: "cut", line }), disabled: line.qty === 0 }]
      : []),
    { label: "Adjust quantity", icon: SlidersHorizontalIcon, onSelect: () => setDialog({ kind: "adjust", line }) },
    { label: "Edit details", icon: PencilIcon, onSelect: () => setDialog({ kind: "edit", line }) },
  ]

  if (state.stock.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        <EmptyState
          icon={PackageIcon}
          title="No stock yet"
          description="Start with the opening stock at each plant. Add several lines in one go."
          action={
            <Button asChild>
              <Link to="/inventory/add">
                <ArrowDownToLineIcon /> Add stock
              </Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="On hand" value={formatKg(totals.weight)} hint={`${formatCount(totals.qty)} pcs across ${formatCount(filtered.length)} lines`} />
        <StatCard
          label="Free"
          value={<span className="text-success">{formatKg(totals.free)}</span>}
          hint={totals.weight ? `${Math.round((totals.free / totals.weight) * 100)}% — available to new POs` : "—"}
        />
        <StatCard
          label="Assigned"
          value={<span className="text-info-foreground">{formatKg(totals.assigned)}</span>}
          hint="Held for PO material lists"
        />
        <StatCard label="Offcuts" value={`${formatCount(offcuts)} lines`} hint="Plate leftovers kept for reuse" />
      </div>

      <div>
        <SegmentedControl
          className="flex flex-wrap rounded-xl"
          value={category}
          onValueChange={(v) => set({ category: v })}
          options={[
            {
              value: "all",
              label: (
                <>
                  All
                  <CountBadge className={cn("bg-transparent", category === "all" ? "text-primary-foreground" : "text-subtle-foreground")}>
                    {base.length}
                  </CountBadge>
                </>
              ),
            },
            ...categories.map((c) => {
              const Icon = c.icon
              const count = base.filter((r) => r.line.category === c.id).length
              return {
                value: c.id,
                disabled: !c.enabled,
                label: (
                  <>
                    <Icon className="size-4" />
                    {c.label}
                    {c.enabled ? (
                      <CountBadge className={cn("bg-transparent", category === c.id ? "text-primary-foreground" : "text-subtle-foreground")}>
                        {count}
                      </CountBadge>
                    ) : (
                      <Tag size="sm" variant="soft" font="sans">Later</Tag>
                    )}
                  </>
                ),
              }
            }),
          ]}
        />
      </div>

      <div className="@container overflow-hidden rounded-lg border bg-card shadow-xs">
        <div className="grid gap-3 border-b p-4 @3xl:grid-cols-[minmax(0,1fr)_180px_210px_auto]">
          <SearchInput
            placeholder="Search code, size, grade, make or challan no…"
            value={q}
            onChange={(e) => set({ q: e.target.value })}
            onClear={() => set({ q: "" })}
            aria-label="Search stock"
          />
          <Select value={plant} onValueChange={(v) => set({ plant: v })}>
            <SelectTrigger className="w-full" aria-label="Plant">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Both plants</SelectItem>
              {plants.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={view} onValueChange={(v) => set({ view: v })}>
            <SelectTrigger className="w-full" aria-label="Show">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {views.map((v) => (
                <SelectItem key={v.value} value={v.value}>
                  {v.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            disabled={!filtersActive}
            onClick={() => setParams({}, { replace: true })}
            className="text-muted-foreground"
          >
            <FilterXIcon /> Clear
          </Button>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={FilterXIcon}
            tone="neutral"
            title="No stock matches these filters"
            description={needle ? `Nothing found for “${q}”.` : "Try another plant or category."}
            action={
              <Button variant="outline" onClick={() => setParams({}, { replace: true })}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead label="Code" k="code" sort={sort} dir={dir} onSort={toggleSort} />
                  {catDef ? (
                    catDef.fields.map((f) => (
                      <TableHead key={f.key} className={cn(f.kind === "number" && "text-right")}>
                        {f.label}
                      </TableHead>
                    ))
                  ) : (
                    <TableHead>Material</TableHead>
                  )}
                  <TableHead>Grade · Make</TableHead>
                  <TableHead>Plant</TableHead>
                  <SortHead label="On hand" k="qty" sort={sort} dir={dir} onSort={toggleSort} align="right" />
                  <SortHead label="Free / Assigned" k="free" sort={sort} dir={dir} onSort={toggleSort} />
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map(({ line, qty, free, assigned, text }) => (
                  <TableRow
                    key={line.id}
                    className={cn("cursor-pointer", qty === 0 && "text-muted-foreground")}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("button, a, [role=menuitem]")) return
                      navigate(`/inventory/stock/${line.id}`)
                    }}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Link to={`/inventory/stock/${line.id}`} className="font-mono text-sm font-semibold hover:text-primary hover:underline">
                          {line.code}
                        </Link>
                        {line.isOffcut && <OffcutTag />}
                      </div>
                    </TableCell>
                    {catDef ? (
                      catDef.fields.map((f) => (
                        <TableCell key={f.key} className={cn(f.kind === "number" ? "text-right font-mono text-sm" : "font-medium")}>
                          {formatAttr(f, line.attrs[f.key])}
                        </TableCell>
                      ))
                    ) : (
                      <TableCell>
                        <div className="space-y-1">
                          <CategoryBadge category={line.category} className="h-5 text-[11px]" />
                          <p className="font-medium">{text}</p>
                        </div>
                      </TableCell>
                    )}
                    <TableCell>
                      <span className="block font-mono text-[13px]">{line.grade}</span>
                      <span className="text-[13px] text-muted-foreground">{line.make}</span>
                    </TableCell>
                    <TableCell>
                      <PlantBadge plant={line.plant} />
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      <span className="block text-sm font-semibold">
                        {formatCount(qty)} <span className="font-normal text-subtle-foreground">pcs</span>
                      </span>
                      <span className="text-xs text-muted-foreground">{formatKg(line.weight)}</span>
                    </TableCell>
                    <TableCell>
                      <AvailabilityMeter free={free} assigned={assigned} className="w-32" />
                    </TableCell>
                    <TableCell className="text-right">
                      <RowActionsMenu label={`Actions for ${line.code}`} actions={actionsFor(line, free)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={(catDef ? catDef.fields.length : 1) + 3} className="text-[13px] font-medium tracking-wide text-muted-foreground uppercase">
                    Total · {formatCount(filtered.length)} lines
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    <span className="block text-sm font-semibold">{formatCount(totals.qty)} pcs</span>
                    <span className="text-xs text-muted-foreground">{formatKg(totals.weight)}</span>
                  </TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              </TableFooter>
            </Table>
            <Pagination
              className="border-t px-5 py-3"
              page={currentPage}
              pageSize={pageSize}
              total={filtered.length}
              noun="lines"
              onPageChange={(p) => set({ page: String(p) })}
              onPageSizeChange={(s) => set({ size: String(s) })}
            />
          </>
        )}
      </div>

      {import.meta.env.DEV && (
        <Alert
          tone="info"
          title="Demo data — no backend yet"
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                actions.reset()
                toast.info("Demo inventory restored")
              }}
            >
              <RotateCcwIcon /> Reset demo data
            </Button>
          }
        >
          Changes are saved in this browser only. Master lists (grades, makes, member specs…) are samples until MAK shares theirs.
        </Alert>
      )}

      {dialog?.kind === "assign" && <AssignFromStockDialog line={dialog.line} open onOpenChange={() => setDialog(undefined)} />}
      {dialog?.kind === "cut" && <RecordCutDialog line={dialog.line} open onOpenChange={() => setDialog(undefined)} />}
      {dialog?.kind === "adjust" && <AdjustDialog line={dialog.line} open onOpenChange={() => setDialog(undefined)} />}
      {dialog?.kind === "edit" && <EditDetailsDialog line={dialog.line} open onOpenChange={() => setDialog(undefined)} />}
    </div>
  )
}

function SortHead({
  label,
  k,
  sort,
  dir,
  onSort,
  align,
}: {
  label: string
  k: SortKey
  sort: string
  dir: string
  onSort: (k: SortKey) => void
  align?: "right"
}) {
  const active = sort === k
  const Icon = !active ? ChevronsUpDownIcon : dir === "asc" ? ArrowUpIcon : ArrowDownIcon
  return (
    <TableHead className={cn(align === "right" && "text-right")} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(k)}
        className={cn(
          "inline-flex items-center gap-1 uppercase outline-none hover:text-foreground focus-visible:text-foreground",
          active && "text-foreground"
        )}
      >
        {label}
        <Icon className={cn("size-3.5", !active && "opacity-50")} />
      </button>
    </TableHead>
  )
}
