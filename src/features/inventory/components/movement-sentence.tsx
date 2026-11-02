import { cn } from "cn"

import type { MovementType } from "@/features/inventory/types"
import { formatCount, formatKg } from "@/lib/format"

/** "Received 12 pcs · 1,112.6 kg", "Assigned 6 pcs to PO-2026-0481" … */
export function MovementSentence({ m, poNumber }: { m: { type: MovementType; qty: number; weight: number }; poNumber: string }) {
  const pcs = <span className="font-mono font-semibold">{formatCount(Math.abs(m.qty))} pcs</span>
  const kg = <span className="font-mono text-muted-foreground">{formatKg(Math.abs(m.weight))}</span>
  const po = <span className="font-mono font-semibold">{poNumber}</span>
  switch (m.type) {
    case "received": return <>Received {pcs} · {kg}</>
    case "assigned": return <>Assigned {pcs} to {po}</>
    case "released": return <>Released {pcs} from {po}</>
    case "cut": return <>Cut {pcs} · {kg}{poNumber !== "—" && <> for {po}</>}</>
    case "offcut": return <>Offcut kept · {pcs} · {kg}</>
    case "adjusted": return <>Adjusted by <span className={cn("font-mono font-semibold", m.qty < 0 ? "text-destructive" : "text-success")}>{m.qty > 0 ? "+" : ""}{formatCount(m.qty)} pcs</span></>
  }
}
