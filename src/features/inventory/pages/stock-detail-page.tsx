import { useState } from "react"
import { cn } from "cn"
import { ArrowLeftIcon, LinkIcon, PackageXIcon, PencilIcon, ScissorsIcon, SlidersHorizontalIcon, UnlinkIcon } from "lucide-react"
import { Link, useParams } from "react-router"

import { CountBadge } from "@/components/data-display/count-badge"
import { KeyValue, KeyValueGrid } from "@/components/data-display/key-value"
import { StatCard } from "@/components/data-display/stat-card"
import { StatusBadge } from "@/components/data-display/status-badge"
import { Alert } from "@/components/feedback/alert"
import { EmptyState } from "@/components/feedback/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AssignFromStockDialog, ReleaseDialog } from "@/features/inventory/components/assign-dialogs"
import { AvailabilityMeter, CategoryBadge, OffcutTag, PlantBadge } from "@/features/inventory/components/bits"
import { changeMeta, movementTypes } from "@/features/inventory/meta"
import { MovementSentence } from "@/features/inventory/components/movement-sentence"
import { AdjustDialog, EditDetailsDialog, RecordCutDialog } from "@/features/inventory/components/stock-dialogs"
import { formatAttr, getCategory, plantLabel } from "@/features/inventory/config"
import { useInventory } from "@/features/inventory/inventory-context"
import { assignmentsFor, freeQty, isActive, poLabel, stockSplit, unitWeight } from "@/features/inventory/selectors"
import type { Assignment } from "@/features/inventory/types"
import { formatCount, formatDate, formatDateTime, formatKg } from "@/lib/format"
import { tones } from "@/lib/tones"

type DialogKind = "assign" | "cut" | "adjust" | "edit"

export function StockDetailPage() {
  const { id } = useParams()
  const { state } = useInventory()
  const [dialog, setDialog] = useState<DialogKind>()
  const [releasing, setReleasing] = useState<Assignment>()

  const line = state.stock.find((s) => s.id === id)
  if (!line) {
    return (
      <div className="mx-auto max-w-[1200px] px-8 py-8">
        <div className="rounded-lg border bg-card">
          <EmptyState
            icon={PackageXIcon}
            tone="danger"
            title="Stock line not found"
            description="It may have been removed, or the link is wrong."
            action={
              <Button variant="outline" asChild>
                <Link to="/inventory">Back to stock</Link>
              </Button>
            }
          />
        </div>
      </div>
    )
  }

  const category = getCategory(line.category)
  const split = stockSplit(state, line)
  const free = freeQty(state, line)
  const assignments = assignmentsFor(state, line.id).sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))
  const parent = line.parentId ? state.stock.find((s) => s.id === line.parentId) : undefined
  const offcuts = state.stock.filter((s) => s.parentId === line.id)
  const history = [
    ...state.movements.filter((m) => m.stockId === line.id).map((m) => ({ kind: "movement" as const, at: m.at, m })),
    ...state.changes.filter((c) => c.entity === "stock" && c.entityId === line.id).map((c) => ({ kind: "change" as const, at: c.at, c })),
  ].sort((a, b) => b.at.localeCompare(a.at))

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-8 pt-8 pb-12">
      <Button variant="ghost" size="sm" asChild className="-ml-3 text-muted-foreground">
        <Link to="/inventory">
          <ArrowLeftIcon /> Stock
        </Link>
      </Button>

      <Card>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-mono text-2xl font-semibold">{line.code}</h1>
                <CategoryBadge category={line.category} />
                {line.isOffcut && <OffcutTag />}
                <PlantBadge plant={line.plant} />
                {line.qty === 0 && <StatusBadge>Used up</StatusBadge>}
              </div>
              <p className="text-lg font-medium">{category.describe(line.attrs)}</p>
              <p className="text-sm text-muted-foreground">
                {line.grade} · {line.make} · received {formatDate(line.receivedOn)}
                {line.reference && (
                  <>
                    {" "}· ref <span className="font-mono">{line.reference}</span>
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {category.offcuts && (
                <Button variant="outline" onClick={() => setDialog("cut")} disabled={line.qty === 0}>
                  <ScissorsIcon /> Record cut
                </Button>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={free === 0 ? 0 : -1}>
                    <Button onClick={() => setDialog("assign")} disabled={free === 0}>
                      <LinkIcon /> Assign to PO
                    </Button>
                  </span>
                </TooltipTrigger>
                {free === 0 && <TooltipContent>No free pieces left on this line</TooltipContent>}
              </Tooltip>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="More actions">
                    <SlidersHorizontalIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-48">
                  <DropdownMenuItem onSelect={() => setDialog("adjust")}>
                    <SlidersHorizontalIcon /> Adjust quantity
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDialog("edit")}>
                    <PencilIcon /> Edit details
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {parent && (
            <Alert tone="warning" icon={ScissorsIcon}>
              Offcut kept from{" "}
              <Link to={`/inventory/stock/${parent.id}`} className="font-mono font-semibold text-link hover:underline">
                {parent.code}
              </Link>{" "}
              ({getCategory(parent.category).describe(parent.attrs)}).
            </Alert>
          )}

          <Separator />

          <KeyValueGrid columns={6}>
            {category.fields.map((f) => (
              <KeyValue key={f.key} label={f.label} value={formatAttr(f, line.attrs[f.key])} mono={f.kind === "number" || !!f.unit} />
            ))}
            <KeyValue label="Grade" value={line.grade} />
            <KeyValue label="Make" value={line.make} mono={false} />
            <KeyValue label="Plant" value={plantLabel(line.plant)} mono={false} />
            <KeyValue label="Per piece" value={formatKg(unitWeight(line))} />
          </KeyValueGrid>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="On hand" value={`${formatCount(split.qty)} pcs`} hint={formatKg(line.weight)} />
        <StatCard
          label="Free"
          value={<span className="text-success">{formatCount(split.free)} pcs</span>}
          hint={`${formatKg(split.freeWeight)} · counts towards availability`}
        />
        <div className="flex flex-col gap-2.5 rounded-lg border bg-card px-4 py-4">
          <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-subtle-foreground uppercase">Assigned</span>
          <span className="font-mono text-xl font-semibold text-info-foreground">{formatCount(split.assigned)} pcs</span>
          <AvailabilityMeter free={split.free} assigned={split.assigned} className="w-full" />
        </div>
      </div>

      <Tabs defaultValue="assignments" className="gap-5">
        <TabsList variant="line">
          <TabsTrigger value="assignments">
            Assignments <CountBadge className="bg-transparent text-subtle-foreground">{assignments.length}</CountBadge>
          </TabsTrigger>
          {category.offcuts && !line.isOffcut && (
            <TabsTrigger value="offcuts">
              Offcuts <CountBadge className="bg-transparent text-subtle-foreground">{offcuts.length}</CountBadge>
            </TabsTrigger>
          )}
          <TabsTrigger value="history">
            History <CountBadge className="bg-transparent text-subtle-foreground">{history.length}</CountBadge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assignments">
          <div className="overflow-hidden rounded-lg border bg-card">
            {assignments.length === 0 ? (
              <EmptyState
                icon={LinkIcon}
                tone="neutral"
                className="py-10"
                title="Not assigned to any PO"
                description="All of this line is free stock."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PO</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead className="text-right">Held</TableHead>
                    <TableHead className="text-right">Cut / used</TableHead>
                    <TableHead>Assigned</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-28" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignments.map((a) => {
                    const po = state.purchaseOrders.find((p) => p.id === a.poId)
                    const active = isActive(a)
                    return (
                      <TableRow key={a.id} className={cn(!active && "text-muted-foreground")}>
                        <TableCell>
                          <Link to={`/inventory/material-lists/${a.poId}`} className="font-mono text-sm font-semibold hover:text-primary hover:underline">
                            {po?.number}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <span className="block text-sm">{po?.projectName}</span>
                          <span className="font-mono text-xs text-subtle-foreground">{po?.projectCode}</span>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm font-semibold">{formatCount(a.qty)}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{a.consumed ? formatCount(a.consumed) : "—"}</TableCell>
                        <TableCell>
                          <span className="block font-mono text-[13px]">{formatDate(a.assignedAt)}</span>
                          <span className="text-xs text-muted-foreground">{a.by}</span>
                        </TableCell>
                        <TableCell>
                          {a.releasedAt ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span>
                                  <StatusBadge>Released</StatusBadge>
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {formatDate(a.releasedAt)} by {a.releasedBy}
                                {a.releaseNote && ` — ${a.releaseNote}`}
                              </TooltipContent>
                            </Tooltip>
                          ) : active ? (
                            <StatusBadge tone="info">Held</StatusBadge>
                          ) : (
                            <StatusBadge tone="success">Used</StatusBadge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {active && (
                            <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive-soft" onClick={() => setReleasing(a)}>
                              <UnlinkIcon /> Release
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        <TabsContent value="offcuts">
          <div className="overflow-hidden rounded-lg border bg-card">
            {offcuts.length === 0 ? (
              <EmptyState
                icon={ScissorsIcon}
                tone="neutral"
                className="py-10"
                title="No offcuts from this line"
                description="Use Record cut after cutting plates to keep the leftover pieces."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead className="text-right">On hand</TableHead>
                    <TableHead className="text-right">Free</TableHead>
                    <TableHead className="text-right">Weight</TableHead>
                    <TableHead>Kept on</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {offcuts.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        <Link to={`/inventory/stock/${o.id}`} className="font-mono text-sm font-semibold hover:text-primary hover:underline">
                          {o.code}
                        </Link>
                      </TableCell>
                      <TableCell className="font-medium">{getCategory(o.category).describe(o.attrs)}</TableCell>
                      <TableCell className="text-right font-mono text-sm">{formatCount(o.qty)}</TableCell>
                      <TableCell className="text-right font-mono text-sm text-success">{formatCount(freeQty(state, o))}</TableCell>
                      <TableCell className="text-right font-mono text-sm">{formatKg(o.weight)}</TableCell>
                      <TableCell className="font-mono text-[13px]">{formatDate(o.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        <TabsContent value="history">
          <ol className="rounded-lg border bg-card px-6 py-2">
            {history.map((h) => {
              const meta = h.kind === "movement" ? movementTypes[h.m.type] : changeMeta
              const Icon = meta.icon
              return (
                <li key={h.kind === "movement" ? h.m.id : h.c.id} className="relative flex gap-4 py-4 [&:not(:last-child)]:border-b">
                  <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", tones[meta.tone].soft, tones[meta.tone].text)}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm">
                      {h.kind === "movement" ? <MovementSentence m={h.m} poNumber={poLabel(state, h.m.poId)} /> : (
                        <>
                          <span className="font-semibold">{h.c.field}</span> changed from{" "}
                          <span className="font-mono text-muted-foreground line-through">{h.c.from || "—"}</span> to{" "}
                          <span className="font-mono font-semibold">{h.c.to || "—"}</span>
                        </>
                      )}
                    </p>
                    {h.kind === "movement" && h.m.note && <p className="text-[13px] text-muted-foreground">{h.m.note}</p>}
                    <p className="font-mono text-xs text-subtle-foreground">
                      {formatDateTime(h.at)} · {h.kind === "movement" ? h.m.by : h.c.by}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        </TabsContent>
      </Tabs>

      {dialog === "assign" && <AssignFromStockDialog line={line} open onOpenChange={() => setDialog(undefined)} />}
      {dialog === "cut" && <RecordCutDialog line={line} open onOpenChange={() => setDialog(undefined)} />}
      {dialog === "adjust" && <AdjustDialog line={line} open onOpenChange={() => setDialog(undefined)} />}
      {dialog === "edit" && <EditDetailsDialog line={line} open onOpenChange={() => setDialog(undefined)} />}
      {releasing && (
        <ReleaseDialog
          assignment={releasing}
          line={line}
          po={state.purchaseOrders.find((p) => p.id === releasing.poId)}
          open
          onOpenChange={() => setReleasing(undefined)}
        />
      )}
    </div>
  )
}
