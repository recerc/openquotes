import type * as React from "react"
import * as Flags from "country-flag-icons/react/3x2"

import type { CountryCode } from "@/lib/quote/types"
import { cn } from "@/lib/utils"

type FlagComponent = React.ComponentType<React.SVGProps<SVGSVGElement>>

export function CountryFlag({
  code,
  label,
  className,
}: {
  code: CountryCode
  label?: string
  className?: string
}) {
  const flagKey = code.replace(/-/g, "_") as keyof typeof Flags
  const Flag = Flags[flagKey] as FlagComponent | undefined

  if (!Flag) return null

  return (
    <Flag
      aria-label={label ?? `${code} flag`}
      className={cn(
        "aspect-[3/2] rounded-[2px] object-cover shadow-xs ring-1 ring-border",
        className
      )}
    />
  )
}
