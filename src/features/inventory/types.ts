export type PlantId = "PUN" | "AMD"

export type CategoryId =
  | "plates"
  | "hotrolls"
  | "primary"
  | "purlin"
  | "secondary"
  | "hardwares"
  | "sheeting"
  | "accessories"
  | "consumables"

/** Category-specific values, keyed by FieldDef.key (thickness, width, spec, …) */
export type Attrs = Record<string, string | number>

/**
 * One line of stock at one plant. Adding identical material again tops up
 * the same line; offcuts are always their own line.
 */
export type StockLine = {
  id: string
  /** Human code, e.g. PL-PUN-0007 */
  code: string
  category: CategoryId
  plant: PlantId
  attrs: Attrs
  grade: string
  make: string
  /** On hand, pieces */
  qty: number
  /** On hand, kg */
  weight: number
  isOffcut: boolean
  /** For offcuts: the plate line it was cut from */
  parentId?: string
  receivedOn: string
  reference?: string
  createdAt: string
  updatedAt: string
}

export type PoStatus = "active" | "draft" | "cancelled"

/** Comes from the PO module (Module 1); read-only here. */
export type PurchaseOrder = {
  id: string
  number: string
  projectCode: string
  projectName: string
  client: string
  status: PoStatus
}

/** One line of a PO's material list, typed by staff (MOM D12). */
export type Requirement = {
  id: string
  poId: string
  category: CategoryId
  attrs: Attrs
  /** Blank = any grade (MOM D11) */
  grade?: string
  /** Blank = any make (MOM D11) */
  make?: string
  qty: number
  weight?: number
  createdAt: string
}

/** Stock earmarked for a requirement. Released by hand (MOM D14). */
export type Assignment = {
  id: string
  stockId: string
  poId: string
  requirementId: string
  /** Pieces still held for the PO */
  qty: number
  /** Pieces already cut / used from this assignment */
  consumed: number
  assignedAt: string
  by: string
  releasedAt?: string
  releasedBy?: string
  releaseNote?: string
}

export type MovementType = "received" | "assigned" | "released" | "cut" | "offcut" | "adjusted"

/** Stock movement log (MOM D16). qty/weight are signed for on-hand changes. */
export type Movement = {
  id: string
  at: string
  by: string
  type: MovementType
  stockId: string
  qty: number
  weight: number
  poId?: string
  note?: string
}

/** Data-change audit (MOM D16). */
export type Change = {
  id: string
  at: string
  by: string
  entity: "stock" | "requirement"
  entityId: string
  /** Code or label shown in the log */
  record: string
  field: string
  from: string
  to: string
}

export type InventoryState = {
  stock: StockLine[]
  purchaseOrders: PurchaseOrder[]
  requirements: Requirement[]
  assignments: Assignment[]
  movements: Movement[]
  changes: Change[]
}
