import { createBrowserRouter, Navigate, type RouteObject } from "react-router"

import { AppLayout } from "@/app/app-layout"
import type { RouteHandle } from "@/app/route-handle"
import { AuthShell } from "@/features/auth/auth-shell"
import { ForgotPasswordPage } from "@/features/auth/forgot-password-page"
import { LoginPage } from "@/features/auth/login-page"
import { ResetPasswordPage } from "@/features/auth/reset-password-page"
import { PoCrumb, StockCrumb } from "@/features/inventory/crumbs"
import { AddStockPage } from "@/features/inventory/pages/add-stock-page"
import { InventoryLayout } from "@/features/inventory/pages/inventory-layout"
import { MaterialListDetailPage } from "@/features/inventory/pages/material-list-detail-page"
import { MaterialListsPage } from "@/features/inventory/pages/material-lists-page"
import { MovementsPage } from "@/features/inventory/pages/movements-page"
import { StockDetailPage } from "@/features/inventory/pages/stock-detail-page"
import { StockListPage } from "@/features/inventory/pages/stock-list-page"
import { ComingSoonPage } from "@/pages/coming-soon-page"
import { DashboardPage } from "@/pages/dashboard-page"

const crumbs = (fn: RouteHandle["crumbs"]): RouteHandle => ({ crumbs: fn })

const authRoutes: RouteObject[] = [
  { path: "/", element: <Navigate to="/login" replace /> },
  {
    element: <AuthShell />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/forgot-password", element: <ForgotPasswordPage /> },
      { path: "/reset-password", element: <ResetPasswordPage /> },
    ],
  },
]

const inventoryRoutes: RouteObject = {
  path: "/inventory",
  handle: crumbs(() => [{ label: "Inventory", to: "/inventory" }]),
  children: [
    {
      element: <InventoryLayout />,
      children: [
        { index: true, element: <StockListPage /> },
        { path: "material-lists", handle: crumbs(() => [{ label: "Material lists" }]), element: <MaterialListsPage /> },
        {
          path: "material-lists/:poId",
          handle: crumbs((p) => [{ label: "Material lists", to: "/inventory/material-lists" }, { label: <PoCrumb id={p.poId} /> }]),
          element: <MaterialListDetailPage />,
        },
        { path: "movements", handle: crumbs(() => [{ label: "Movements" }]), element: <MovementsPage /> },
      ],
    },
    { path: "add", handle: crumbs(() => [{ label: "Add stock" }]), element: <AddStockPage /> },
    { path: "stock/:id", handle: crumbs((p) => [{ label: <StockCrumb id={p.id} /> }]), element: <StockDetailPage /> },
  ],
}

const appRoutes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: "/dashboard", handle: crumbs(() => [{ label: "Dashboard" }]), element: <DashboardPage /> },
      inventoryRoutes,
      { path: "*", element: <ComingSoonPage /> },
    ],
  },
]

/**
 * Developer-only routes. They sit outside the app shell on purpose and are
 * absent from production builds: __SHOW_PLAYGROUND__ is a literal injected by
 * vite.config.ts, so this branch — and the dynamic import inside it — is
 * dropped. Keep it a direct global: the bundler won't fold an imported constant.
 */
const devRoutes: RouteObject[] = __SHOW_PLAYGROUND__
  ? [
      {
        path: "/dev/components",
        HydrateFallback: () => null,
        lazy: async () => {
          const { default: Component } = await import("@/dev/playground/playground-page")
          return { Component }
        },
      },
    ]
  : []

export const router = createBrowserRouter([...devRoutes, ...authRoutes, ...appRoutes])
