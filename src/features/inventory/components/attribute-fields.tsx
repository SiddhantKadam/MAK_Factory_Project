import { cn } from "cn"

import { FormField } from "@/components/forms/form-field"
import { NumberInput } from "@/components/forms/number-input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getCategory, masterOptions, type MasterKey } from "@/features/inventory/config"
import { ANY, type EntryMode, type EntryValues } from "@/features/inventory/entry"
import type { CategoryId } from "@/features/inventory/types"

type Props = {
  category: CategoryId
  values: EntryValues
  onChange: (key: string, value: string) => void
  errors?: Record<string, string>
  mode: EntryMode
  /** Prefix for input ids, so two forms on one page don't clash */
  idPrefix?: string
  className?: string
}

function MasterSelect({
  id,
  master,
  value,
  onChange,
  placeholder,
  allowAny,
  invalid,
}: {
  id: string
  master: MasterKey
  value: string
  onChange: (value: string) => void
  placeholder: string
  allowAny?: boolean
  invalid?: boolean
}) {
  return (
    <Select value={value || (allowAny ? ANY : "")} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid || undefined}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowAny && (
          <SelectItem value={ANY} className="text-muted-foreground">
            Any
          </SelectItem>
        )}
        {masterOptions(master).map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * The spec fields of one category plus Grade and Make, built from config.
 * On requirements, Grade and Make may be left as "Any" (MOM D11).
 */
export function AttributeFields({ category: categoryId, values, onChange, errors = {}, mode, idPrefix = "entry", className }: Props) {
  const category = getCategory(categoryId)
  const allowAny = mode === "requirement"
  const id = (key: string) => `${idPrefix}-${key}`

  return (
    <div className={cn("grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {category.fields.map((field) => (
        <FormField key={field.key} id={id(field.key)} label={field.label} error={errors[field.key]}>
          {field.kind === "select" && field.master ? (
            <MasterSelect
              id={id(field.key)}
              master={field.master}
              value={values[field.key] ?? ""}
              onChange={(v) => onChange(field.key, v)}
              placeholder={`Choose${field.unit ? ` (${field.unit})` : ""}`}
              invalid={!!errors[field.key]}
            />
          ) : (
            <NumberInput
              unit={field.unit}
              placeholder="0"
              value={values[field.key] ?? ""}
              onChange={(e) => onChange(field.key, e.target.value)}
            />
          )}
        </FormField>
      ))}
      {category.gradeMaster && (
        <FormField id={id("grade")} label="Grade" error={errors.grade}>
          <MasterSelect
            id={id("grade")}
            master={category.gradeMaster}
            value={values.grade ?? ""}
            onChange={(v) => onChange("grade", v)}
            placeholder="Choose grade"
            allowAny={allowAny}
            invalid={!!errors.grade}
          />
        </FormField>
      )}
      {category.makeMaster && (
        <FormField id={id("make")} label="Make" error={errors.make}>
          <MasterSelect
            id={id("make")}
            master={category.makeMaster}
            value={values.make ?? ""}
            onChange={(v) => onChange("make", v)}
            placeholder="Choose make"
            allowAny={allowAny}
            invalid={!!errors.make}
          />
        </FormField>
      )}
    </div>
  )
}
