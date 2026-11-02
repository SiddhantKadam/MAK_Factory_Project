import type { Params } from "react-router"

import type { Crumb } from "@/components/layout/breadcrumbs"

/** Data attached to routes via `handle`. AppLayout reads `crumbs` for the top bar. */
export type RouteHandle = {
  crumbs?: (params: Params) => Crumb[]
}
