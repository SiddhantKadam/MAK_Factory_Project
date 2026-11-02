import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router"

import "./index.css"
import { Toaster } from "@/components/feedback/toaster"
import { TooltipProvider } from "@/components/ui/tooltip"
import { router } from "@/app/router"
import { AuthProvider } from "@/features/auth/auth-provider"
import { InventoryProvider } from "@/features/inventory/inventory-provider"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <InventoryProvider>
        <TooltipProvider delayDuration={200}>
          <RouterProvider router={router} />
          <Toaster />
        </TooltipProvider>
      </InventoryProvider>
    </AuthProvider>
  </StrictMode>
)
