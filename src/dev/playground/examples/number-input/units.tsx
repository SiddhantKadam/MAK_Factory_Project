import { useState } from "react"

import { FormField } from "@/components/forms/form-field"
import { NumberInput } from "@/components/forms/number-input"

export default function NumberInputExample() {
  const [width, setWidth] = useState("1500")

  return (
    <div className="grid w-full max-w-3xl gap-5 sm:grid-cols-3">
      <FormField label="Width" hint={`value = "${width}"`}>
        <NumberInput unit="mm" value={width} onChange={(e) => setWidth(e.target.value)} />
      </FormField>
      <FormField label="Qty">
        <NumberInput unit="pcs" placeholder="0" />
      </FormField>
      <FormField label="Weight" error="Enter a number above 0.">
        <NumberInput unit="kg" defaultValue="-4" />
      </FormField>
    </div>
  )
}
