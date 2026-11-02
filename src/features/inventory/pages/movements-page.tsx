import { cn } from "cn"
import { ArrowRightIcon, FilterXIcon, HistoryIcon } from "lucide-react"
import { Link, useSearchParams } from "react-router"

import { CountBadge } from "@/components/data-display/count-badge"
import { Tag } from "@/components/data-display/tag"
import { EmptyState } from "@/components/feedback/empty-state"
import { DateRangeInput } from "@/components/forms/date-input"
import { SearchInput } from "@/components/forms/search-input"
import { Pagination } from "@/components/navigation/pagination"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MovementTag, PlantBadge } from "@/features/inventory/components/bits"
import { movementTypes } from "@/features/inventory/meta"
import { MovementSentence } from "@/features/inventory/components/movement-sentence"
import { getCategory, plants } from "@/features/inventory/config"
import { useInventory } from "@/features/inventory/inventory-context"
import { poLabel } from "@/features/inventory/selectors"
import type { MovementType } from "@/features/inventory/types"
import { formatDateTime } from "@/lib/format"

const DEFAULTS = { tab: "movements", type: "all", plant: "all", q: "", from: "", to: "", page: "1", size: "25" }

/** Stock movements and the data-change audit (MOM D16). */
export function MovementsPage() {
  const { state } = useInventory()
  const [params, setParams] = useSearchParams()
  // Unrecognised URL values fall back to the default
  const get = (k: keyof typeof DEFAULTS, allowed?: readonly string[]) => {
    const value = params.get(k)
    return value !== null && (!allowed || allowed.includes(value)) ? value : DEFAULTS[k]
  }
  const tab = get("tab", ["movements", "changes"])
  const type = get("type", ["all", ...Object.keys(movementTypes)]) as "all" | MovementType
  const plant = get("plant", ["all", ...plants.map((p) => p.id)])
  const q = get("q").trim().toLowerCase()
  const range = { from: get("from"), to: get("to") }
  const page = Math.max(1, Number(get("page")) || 1)
  const pageSize = Math.max(1, Number(get("size")) || 25)

  const set = (patch: Partial<Record<keyof typeof DEFAULTS, string>>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === DEFAULTS[k as keyof typeof DEFAULTS]) next.delete(k)
        else next.set(k, v)
      }
      if (!("page" in patch)) next.delete("page")
      return next
    }, { replace: true })

  const byId = new Map(state.stock.map((s) => [s.id, s]))
  const inRange = (iso: string) => {
    const day = iso.slice(0, 10)
    return (!range.from || day >= range.from) && (!range.to || day <= range.to)
  }

  const movements = state.movements.filter((m) => {
    const line = byId.get(m.stockId)
    if (type !== "all" && m.type !== type) return false
    if (plant !== "all" && line?.plant !== plant) return false
    if (!inRange(m.at)) return false
    if (q) {
      const text = [line?.code, line && getCategory(line.category).describe(line.attrs), poLabel(state, m.poId), m.by, m.note].join(" ").toLowerCase()
      if (!text.includes(q)) return false
    }
    return true
  })

  const changes = state.changes.filter((c) => {
    if (!inRange(c.at)) return false
    if (plant !== "all" && c.entity === "stock" && byId.get(c.entityId)?.plant !== plant) return false
    return !q || [c.record, c.field, c.from, c.to, c.by].join(" ").toLowerCase().includes(q)
  })

  const list = tab === "movements" ? movements : changes
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize))
  const current = Math.min(page, pageCount)
  const slice = <T,>(rows: T[]) => rows.slice((current - 1) * pageSize, current * pageSize)
  const filtersActive = type !== "all" || plant !== "all" || q || range.from || range.to

  const clear = () => setParams(tab === "movements" ? {} : { tab }, { replace: true })

  return (
    <Tabs value={tab} onValueChange={(v) => set({ tab: v, type: "all" })} className="gap-5">
      <TabsList variant="line" className="border-b-0">
        <TabsTrigger value="movements">
          Stock movements <CountBadge className="bg-transparent text-subtle-foreground">{state.movements.length}</CountBadge>
        </TabsTrigger>
        <TabsTrigger value="changes">
          Data changes <CountBadge className="bg-transparent text-subtle-foreground">{state.changes.length}</CountBadge>
        </TabsTrigger>
      </TabsList>

      <div className="@container overflow-hidden rounded-lg border bg-card shadow-xs">
        <div className="grid gap-3 border-b p-4 @3xl:grid-cols-[minmax(0,1fr)_170px_170px_auto_auto]">
          <SearchInput
            placeholder={tab === "movements" ? "Search code, size, PO, person or note…" : "Search record, field, value or person…"}
            value={get("q")}
            onChange={(e) => set({ q: e.target.value })}
            onClear={() => set({ q: "" })}
            aria-label="Search log"
          />
          {tab === "movements" ? (
            <Select value={type} onValueChange={(v) => set({ type: v })}>
              <SelectTrigger className="w-full" aria-label="Movement type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {(Object.keys(movementTypes) as MovementType[]).map((t) => (
                  <SelectItem key={t} value={t}>
                    {movementTypes[t].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <div className="hidden @3xl:block" />
          )}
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
          <DateRangeInput value={range} onValueChange={(r) => set({ from: r.from, to: r.to })} aria-label="Between dates" />
          <Button variant="ghost" className="text-muted-foreground" disabled={!filtersActive} onClick={clear}>
            <FilterXIcon /> Clear
          </Button>
        </div>

        <TabsContent value="movements">
          {movements.length === 0 ? (
            <EmptyState icon={HistoryIcon} tone="neutral" title="No movements match" description="Try clearing a filter." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Stock line</TableHead>
                  <TableHead>Plant</TableHead>
                  <TableHead>What happened</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slice(movements).map((m) => {
                  const line = byId.get(m.stockId)
                  return (
                    <TableRow key={m.id}>
                      <TableCell className="font-mono text-[13px] text-muted-foreground">{formatDateTime(m.at)}</TableCell>
                      <TableCell>
                        <MovementTag type={m.type} />
                      </TableCell>
                      <TableCell>
                        {line ? (
                          <>
                            <Link to={`/inventory/stock/${line.id}`} className="block font-mono text-sm font-semibold hover:text-primary hover:underline">
                              {line.code}
                            </Link>
                            <span className="text-xs text-muted-foreground">{getCategory(line.category).describe(line.attrs)}</span>
                          </>
                        ) : (
                          <span className="text-subtle-foreground">Removed line</span>
                        )}
                      </TableCell>
                      <TableCell>{line && <PlantBadge plant={line.plant} />}</TableCell>
                      <TableCell className="max-w-md whitespace-normal">
                        <p className="text-sm">
                          <MovementSentence m={m} poNumber={poLabel(state, m.poId)} />
                        </p>
                        {m.note && <p className="text-[13px] text-muted-foreground">{m.note}</p>}
                      </TableCell>
                      <TableCell className="text-sm">{m.by}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="changes">
          {changes.length === 0 ? (
            <EmptyState icon={HistoryIcon} tone="neutral" title="No data changes match" description="Edits to stock details and material lists appear here." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Record</TableHead>
                  <TableHead>Field</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slice(changes).map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-[13px] text-muted-foreground">{formatDateTime(c.at)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Link
                          to={c.entity === "stock" ? `/inventory/stock/${c.entityId}` : `/inventory/material-lists/${state.requirements.find((r) => r.id === c.entityId)?.poId ?? state.purchaseOrders.find((p) => p.number === c.record)?.id}`}
                          className="font-mono text-sm font-semibold hover:text-primary hover:underline"
                        >
                          {c.record}
                        </Link>
                        <Tag variant="soft" shape="square" font="sans" size="sm">
                          {c.entity === "stock" ? "Stock" : "Material list"}
                        </Tag>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{c.field}</TableCell>
                    <TableCell className="whitespace-normal">
                      <span className="inline-flex flex-wrap items-center gap-2 font-mono text-[13px]">
                        <span className={cn("text-muted-foreground", c.from !== "—" && "line-through")}>{c.from || "—"}</span>
                        <ArrowRightIcon className="size-3.5 text-subtle-foreground" />
                        <span className="font-semibold">{c.to || "—"}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{c.by}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        {list.length > 0 && (
          <Pagination
            className="border-t px-5 py-3"
            page={current}
            pageSize={pageSize}
            total={list.length}
            noun={tab === "movements" ? "movements" : "changes"}
            onPageChange={(p) => set({ page: String(p) })}
            onPageSizeChange={(s) => set({ size: String(s) })}
          />
        )}
      </div>
    </Tabs>
  )
}
