import * as React from "react"
import { cn } from "cn"

import { Input } from "@/components/ui/input"

/**
 * Numeric text field in mono with a unit suffix ("mm", "kg", "pcs").
 * Keeps the raw string so users can type freely; parse on submit.
 */
function NumberInput({
  unit,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & { unit?: string }) {
  return (
    <div data-slot="number-input" className={cn("relative w-full", className)}>
      <Input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className={cn("font-mono", unit && "pr-12")}
        {...props}
      />
      {unit && (
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-xs text-subtle-foreground">
          {unit}
        </span>
      )}
    </div>
  )
}

export { NumberInput }
