import { LayoutGridIcon, WarehouseIcon } from "lucide-react"

import type { NavItem } from "@/components/layout/app-sidebar"

export const navItems: NavItem[] = [
  { label: "Dashboard", icon: LayoutGridIcon, to: "/dashboard" },
  { label: "Inventory", icon: WarehouseIcon, to: "/inventory" },
]
