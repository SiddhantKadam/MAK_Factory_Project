import { toast } from "sonner"

import { Button } from "@/components/ui/button"

export default function ToastExample() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        variant="outline"
        onClick={() => toast.success("3 lines added to Pune stock", { description: "2 new · 1 topped up" })}
      >
        Success
      </Button>
      <Button variant="outline" onClick={() => toast.error("Couldn't save", { description: "Check your connection and try again." })}>
        Error
      </Button>
      <Button variant="outline" onClick={() => toast.info("Demo inventory restored")}>
        Info
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast("Line removed from the material list", {
            action: { label: "Undo", onClick: () => toast.success("Restored") },
          })
        }
      >
        With action
      </Button>
    </div>
  )
}
