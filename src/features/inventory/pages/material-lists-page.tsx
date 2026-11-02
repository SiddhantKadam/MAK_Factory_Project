import { ChevronRightIcon, ClipboardListIcon } from "lucide-react"
import { Link, useNavigate, useSearchParams } from "react-router"

import { SegmentedControl } from "@/components/actions/segmented-control"
import { Tag } from "@/components/data-display/tag"
import { Alert } from "@/components/feedback/alert"
import { EmptyState } from "@/components/feedback/empty-state"
import { ProgressBar } from "@/components/feedback/progress-bar"
import { SearchInput } from "@/components/forms/search-input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PoStatusTag } from "@/features/inventory/components/bits"
import { useInventory } from "@/features/inventory/inventory-context"
import { poSummary } from "@/features/inventory/selectors"
import type { PoStatus } from "@/features/inventory/types"
import { formatCount, formatKg } from "@/lib/format"

export function MaterialListsPage() {
  const { state } = useInventory()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = (params.get("status") ?? "all") as "all" | PoStatus
  const q = params.get("q") ?? ""

  const rows = state.purchaseOrders.map((po) => ({ po, ...poSummary(state, po) }))
  const needle = q.trim().toLowerCase()
  const filtered = rows
    .filter((r) => status === "all" || r.po.status === status)
    .filter((r) => !needle || [r.po.number, r.po.projectCode, r.po.projectName, r.po.client].join(" ").toLowerCase().includes(needle))
  const holding = rows.filter((r) => r.po.status === "cancelled" && r.activeAssignments.length > 0)

  const set = (key: string, value: string, fallback: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value === fallback) next.delete(key)
      else next.set(key, value)
      return next
    }, { replace: true })

  return (
    <div className="space-y-5">
      {holding.map(({ po, activeAssignments }) => (
        <Alert
          key={po.id}
          tone="warning"
          title={`${po.number} is cancelled but still holds stock`}
          actions={
            <Link to={`/inventory/material-lists/${po.id}`} className="text-sm font-semibold text-link hover:underline">
              Review and release
            </Link>
          }
        >
          {activeAssignments.length} assignment{activeAssignments.length > 1 ? "s" : ""} ·{" "}
          {formatCount(activeAssignments.reduce((s, a) => s + a.qty, 0))} pcs. Release them so other POs can use the stock.
        </Alert>
      ))}

      <div className="overflow-hidden rounded-lg border bg-card shadow-xs">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <SearchInput
            placeholder="Search PO, project code, project or client…"
            value={q}
            onChange={(e) => set("q", e.target.value, "")}
            onClear={() => set("q", "", "")}
            className="max-w-md"
            aria-label="Search material lists"
          />
          <SegmentedControl
            className="ml-auto"
            value={status}
            onValueChange={(v) => set("status", v, "all")}
            options={[
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "draft", label: "Draft" },
              { value: "cancelled", label: "Cancelled" },
            ]}
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={ClipboardListIcon} tone="neutral" title="No POs match" description="Try another status or search." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PO</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Lines</TableHead>
                <TableHead className="text-right">Required</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead>Needs attention</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.po.id} className="cursor-pointer" onClick={() => navigate(`/inventory/material-lists/${r.po.id}`)}>
                  <TableCell>
                    <Link to={`/inventory/material-lists/${r.po.id}`} className="font-mono text-sm font-semibold hover:text-primary hover:underline">
                      {r.po.number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="block font-medium">{r.po.projectName}</span>
                    <span className="font-mono text-xs text-subtle-foreground">{r.po.projectCode}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.po.client}</TableCell>
                  <TableCell>
                    <PoStatusTag status={r.po.status} />
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">{r.lines || "—"}</TableCell>
                  <TableCell className="text-right">
                    {r.lines ? (
                      <>
                        <span className="block font-mono text-sm font-semibold">{formatCount(r.required)} pcs</span>
                        <span className="font-mono text-xs text-subtle-foreground">{r.requiredWeight ? formatKg(r.requiredWeight) : "—"}</span>
                      </>
                    ) : (
                      <span className="text-subtle-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {r.lines ? (
                      <div className="w-40 space-y-1.5">
                        <ProgressBar value={r.pct} tone={r.pct === 100 ? "success" : "info"} size="sm" label={`${r.po.number} assigned`} />
                        <span className="font-mono text-xs text-muted-foreground">{r.pct}%</span>
                      </div>
                    ) : (
                      <Tag variant="soft" font="sans" size="sm">No material list yet</Tag>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {r.short > 0 && <Tag tone="danger" size="sm">{r.short} short</Tag>}
                      {r.partial > 0 && <Tag tone="warning" size="sm">{r.partial} partial</Tag>}
                      {r.po.status === "cancelled" && r.activeAssignments.length > 0 && <Tag tone="warning" size="sm">holding stock</Tag>}
                      {!r.short && !r.partial && !(r.po.status === "cancelled" && r.activeAssignments.length) && (
                        <span className="text-subtle-foreground">—</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <ChevronRightIcon className="size-4 text-subtle-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}
