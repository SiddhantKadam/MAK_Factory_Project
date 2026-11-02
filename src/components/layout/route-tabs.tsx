import * as React from "react"
import { cn } from "cn"
import { NavLink } from "react-router"

import { CountBadge } from "@/components/data-display/count-badge"

export type RouteTab = {
  label: string
  to: string
  icon?: React.ElementType
  count?: number
  /** Only active on an exact URL match (use for the module's index tab) */
  end?: boolean
}

/** Underlined tabs that are links — sub-navigation inside a module. */
function RouteTabs({ items, className }: { items: RouteTab[]; className?: string }) {
  return (
    <nav aria-label="Section" className={cn("flex items-center overflow-x-auto border-b", className)}>
      {items.map(({ label, to, icon: Icon, count, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              "relative flex h-12 shrink-0 items-center gap-2 px-4 text-[15px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:bg-muted",
              "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full",
              isActive ? "text-primary after:bg-primary" : "text-muted-foreground hover:text-foreground"
            )
          }
        >
          {Icon && <Icon className="size-4" />}
          {label}
          {count != null && <CountBadge className="bg-transparent text-subtle-foreground">{count}</CountBadge>}
        </NavLink>
      ))}
    </nav>
  )
}

export { RouteTabs }
