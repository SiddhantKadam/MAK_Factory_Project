import type * as React from "react"
import { Toaster as Sonner } from "sonner"

/**
 * Mount once (main.tsx). Then anywhere:
 *   import { toast } from "sonner"
 *   toast.success("12 lines added to Pune stock")
 */
function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      gap={10}
      style={
        {
          "--normal-bg": "var(--card)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "var(--border)",
          "--success-bg": "var(--card)",
          "--success-text": "var(--foreground)",
          "--success-border": "var(--success-border)",
          "--error-bg": "var(--card)",
          "--error-text": "var(--foreground)",
          "--error-border": "var(--destructive-border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "font-sans shadow-lg! gap-3! px-4! py-3.5!",
          title: "text-sm! font-semibold!",
          description: "text-[13px]! text-muted-foreground!",
          icon: "[[data-type=success]_&]:text-success [[data-type=error]_&]:text-destructive [[data-type=info]_&]:text-info",
          actionButton: "bg-primary! font-semibold!",
        },
      }}
    />
  )
}

export { Toaster }
