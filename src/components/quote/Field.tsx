import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Add01Icon,
} from "@hugeicons/core-free-icons"

import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

type Props = {
  label: string
  htmlFor?: string
  hint?: React.ReactNode
  className?: string
  children: React.ReactNode
}

export function Field({ label, htmlFor, hint, className, children }: Props) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

export function SectionHeading({
  title,
  description,
  right,
}: {
  title: string
  description?: string
  right?: React.ReactNode
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {right}
    </div>
  )
}

export function Disclosure({
  label,
  openLabel,
  defaultOpen,
  open: openProp,
  onOpenChange,
  children,
  className,
  variant = "add",
}: {
  label: string
  openLabel?: string
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
  className?: string
  variant?: "add" | "chevron"
}) {
  const [internal, setInternal] = React.useState(defaultOpen ?? false)
  const isControlled = openProp !== undefined
  const open = isControlled ? openProp : internal
  const setOpen = (v: boolean) => {
    if (!isControlled) setInternal(v)
    onOpenChange?.(v)
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {open ? children : null}
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80"
        >
          {variant === "add" ? (
            <HugeiconsIcon icon={Add01Icon} className="size-3.5" />
          ) : (
            <HugeiconsIcon icon={ArrowDown01Icon} className="size-3.5" />
          )}
          {label}
        </button>
      ) : openLabel ? (
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {openLabel}
        </button>
      ) : null}
    </div>
  )
}

export function CollapsibleSection({
  label,
  defaultOpen,
  children,
  className,
}: {
  label: string
  defaultOpen?: boolean
  children: React.ReactNode
  className?: string
}) {
  const [open, setOpen] = React.useState(defaultOpen ?? false)
  const [mounted, setMounted] = React.useState(defaultOpen ?? false)
  const [visible, setVisible] = React.useState(defaultOpen ?? false)
  const [isAnimating, setIsAnimating] = React.useState(false)
  const contentRef = React.useRef<HTMLDivElement>(null)
  const [height, setHeight] = React.useState(defaultOpen ? undefined : 0)
  const closeTimerRef = React.useRef<number | null>(null)

  /* eslint-disable react-hooks/set-state-in-effect */
  React.useLayoutEffect(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }

    if (open) {
      setMounted(true)
      setVisible(false)
      setHeight(0)

      const frame = window.requestAnimationFrame(() => {
        const nextHeight = contentRef.current?.scrollHeight ?? 0
        setIsAnimating(true)
        setHeight(nextHeight)
        setVisible(true)
      })

      return () => window.cancelAnimationFrame(frame)
    }

    if (mounted) {
      const currentHeight = contentRef.current?.scrollHeight ?? 0
      setIsAnimating(true)
      setHeight(currentHeight)

      const frame = window.requestAnimationFrame(() => {
        setHeight(0)
        setVisible(false)
      })

      closeTimerRef.current = window.setTimeout(() => {
        setMounted(false)
        setIsAnimating(false)
      }, 220)

      return () => window.cancelAnimationFrame(frame)
    }
  }, [mounted, open])
  /* eslint-enable react-hooks/set-state-in-effect */

  React.useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  function onTransitionEnd(event: React.TransitionEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (event.propertyName !== "height") return

    setIsAnimating(false)
    if (open) {
      setHeight(undefined)
      return
    }

    setMounted(false)
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80"
      >
        {label}
        <HugeiconsIcon
          icon={open ? ArrowUp01Icon : ArrowDown01Icon}
          className="size-3.5"
        />
      </button>
      {mounted ? (
        <div
          style={{ height }}
          onTransitionEnd={onTransitionEnd}
          className={cn(
            "overflow-hidden transition-[height] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
            !isAnimating && open ? "overflow-visible" : undefined
          )}
        >
          <div
            ref={contentRef}
            className={cn(
              "grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-3 transition-[opacity,transform] duration-150 ease-out sm:grid-cols-2",
              visible ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0"
            )}
          >
            {children}
          </div>
        </div>
      ) : null}
    </div>
  )
}
