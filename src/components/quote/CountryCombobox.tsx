import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  AiSearch02Icon,
  ArrowDown01Icon,
  CheckmarkCircle01Icon,
} from "@hugeicons/core-free-icons"
import { Popover as PopoverPrimitive } from "radix-ui"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { COUNTRIES, CURRENCIES } from "@/lib/quote/data"
import { cn } from "@/lib/utils"
import { CountryFlag } from "./CountryFlag"

type ComboboxOption = {
  value: string
  label: string
  meta?: string
  searchText: string
  leading?: React.ReactNode
}

type SearchComboboxProps = {
  id?: string
  value: string
  options: ComboboxOption[]
  onChange: (value: string) => void
  placeholder: string
  searchPlaceholder: string
  emptyLabel: string
}

type CountryComboboxProps = {
  id?: string
  value: string
  valueType?: "code" | "name"
  onChange: (value: string) => void
  placeholder?: string
}

type CurrencyComboboxProps = {
  id?: string
  value: string
  onChange: (value: string) => void
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

function fuzzyScore(option: ComboboxOption, query: string) {
  const target = normalizeSearch(option.searchText)
  const needle = normalizeSearch(query.trim())

  if (!needle) return 0
  if (target.includes(needle)) return target.indexOf(needle)

  let needleIndex = 0
  let score = 0
  let lastMatch = -1

  for (let targetIndex = 0; targetIndex < target.length; targetIndex++) {
    if (target[targetIndex] !== needle[needleIndex]) continue

    score += lastMatch === targetIndex - 1 ? 1 : 6
    lastMatch = targetIndex
    needleIndex += 1

    if (needleIndex === needle.length) return score + target.length / 100
  }

  return null
}

function SearchCombobox({
  id,
  value,
  options,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyLabel,
}: SearchComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [activeIndex, setActiveIndex] = React.useState(0)
  const searchRef = React.useRef<HTMLInputElement>(null)
  const listboxId = React.useId()
  const optionRefs = React.useRef<Array<HTMLButtonElement | null>>([])

  const selectedOption = React.useMemo(() => {
    return options.find((option) => option.value === value)
  }, [options, value])

  const filteredOptions = React.useMemo(() => {
    const trimmedQuery = query.trim()
    if (!trimmedQuery) return options

    return options
      .map((option) => ({ option, score: fuzzyScore(option, trimmedQuery) }))
      .filter(
        (entry): entry is { option: ComboboxOption; score: number } =>
          entry.score !== null
      )
      .sort(
        (a, b) =>
          a.score - b.score || a.option.label.localeCompare(b.option.label)
      )
      .map((entry) => entry.option)
  }, [options, query])

  const activeOptionIndex = filteredOptions.length
    ? Math.min(activeIndex, filteredOptions.length - 1)
    : 0

  React.useEffect(() => {
    if (!open) return

    const id = window.setTimeout(() => searchRef.current?.focus(), 0)
    return () => window.clearTimeout(id)
  }, [open])

  React.useEffect(() => {
    if (!open) return

    optionRefs.current[activeOptionIndex]?.scrollIntoView({ block: "nearest" })
  }, [activeOptionIndex, open])

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)

    if (!nextOpen) return

    setActiveIndex(getSelectedIndex())
  }

  function getSelectedIndex() {
    const selectedIndex = filteredOptions.findIndex(
      (option) => option.value === selectedOption?.value
    )

    return selectedIndex >= 0 ? selectedIndex : 0
  }

  function openFromTrigger(direction: 1 | -1) {
    if (!filteredOptions.length) {
      setActiveIndex(0)
      setOpen(true)
      return
    }

    const selectedIndex = getSelectedIndex()
    const nextIndex =
      direction === 1
        ? Math.min(selectedIndex + 1, filteredOptions.length - 1)
        : Math.max(selectedIndex - 1, 0)

    setActiveIndex(nextIndex)
    setOpen(true)
  }

  function moveActiveIndex(direction: 1 | -1) {
    setActiveIndex((currentIndex) => {
      if (!filteredOptions.length) return 0

      const safeIndex = Math.min(
        Math.max(currentIndex, 0),
        filteredOptions.length - 1
      )

      return (
        (safeIndex + direction + filteredOptions.length) %
        filteredOptions.length
      )
    })
  }

  function selectOption(option: ComboboxOption) {
    onChange(option.value)
    setQuery("")
    setOpen(false)
  }

  function selectActiveOption() {
    const option = filteredOptions[activeOptionIndex]
    if (!option) return

    selectOption(option)
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={placeholder}
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return

            event.preventDefault()
            openFromTrigger(event.key === "ArrowDown" ? 1 : -1)
          }}
          className="h-8 w-full justify-between px-2.5 font-normal"
        >
          <span className="flex min-w-0 items-center gap-2">
            {selectedOption?.leading}
            <span
              className={cn(
                "truncate",
                !selectedOption && "text-muted-foreground"
              )}
            >
              {selectedOption?.label ?? placeholder}
            </span>
          </span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            className="size-3.5 text-muted-foreground"
          />
        </Button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[min(var(--radix-popover-trigger-width),calc(100vw-2rem))] rounded-lg border border-border bg-popover p-1.5 shadow-lg outline-none"
        >
          <div className="relative">
            <HugeiconsIcon
              icon={AiSearch02Icon}
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              ref={searchRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault()
                  moveActiveIndex(1)
                  return
                }

                if (event.key === "ArrowUp") {
                  event.preventDefault()
                  moveActiveIndex(-1)
                  return
                }

                if (event.key === "Home") {
                  event.preventDefault()
                  setActiveIndex(0)
                  return
                }

                if (event.key === "End") {
                  event.preventDefault()
                  setActiveIndex(Math.max(0, filteredOptions.length - 1))
                  return
                }

                if (event.key === "Enter") {
                  event.preventDefault()
                  selectActiveOption()
                  return
                }

                if (event.key === "Escape") {
                  event.preventDefault()
                  setOpen(false)
                }
              }}
              placeholder={searchPlaceholder}
              role="combobox"
              aria-expanded={open}
              aria-controls={listboxId}
              aria-activedescendant={
                filteredOptions[activeOptionIndex]
                  ? `${listboxId}-${filteredOptions[activeOptionIndex].value}`
                  : undefined
              }
              className="pl-8"
            />
          </div>
          <div
            id={listboxId}
            role="listbox"
            className="mt-1 max-h-60 overflow-y-auto py-1"
          >
            {filteredOptions.length ? (
              filteredOptions.map((option, index) => {
                const selected = selectedOption?.value === option.value
                const active = activeOptionIndex === index

                return (
                  <button
                    key={option.value}
                    id={`${listboxId}-${option.value}`}
                    ref={(node) => {
                      optionRefs.current[index] = node
                    }}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    onClick={() => selectOption(option)}
                    onMouseMove={() => setActiveIndex(index)}
                    className={cn(
                      "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm focus-visible:outline-none",
                      active ? "bg-muted" : "hover:bg-muted"
                    )}
                  >
                    {option.leading}
                    <span className="min-w-0 flex-1 truncate">
                      {option.label}
                    </span>
                    {option.meta ? (
                      <span className="text-xs text-muted-foreground">
                        {option.meta}
                      </span>
                    ) : null}
                    <HugeiconsIcon
                      icon={CheckmarkCircle01Icon}
                      className={cn(
                        "size-3.5 text-primary",
                        selected ? "opacity-100" : "opacity-0"
                      )}
                    />
                  </button>
                )
              })
            ) : (
              <div className="px-2 py-6 text-center text-sm text-muted-foreground">
                {emptyLabel}
              </div>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

export function CountryCombobox({
  id,
  value,
  valueType = "code",
  onChange,
  placeholder = "Select country",
}: CountryComboboxProps) {
  const options = React.useMemo(
    () =>
      COUNTRIES.map((country) => ({
        value: valueType === "code" ? country.code : country.name,
        label: country.name,
        meta: country.code,
        searchText: `${country.name} ${country.code} ${country.defaultCurrency}`,
        leading: (
          <CountryFlag
            code={country.code}
            label={country.name}
            className="h-4"
          />
        ),
      })),
    [valueType]
  )

  return (
    <SearchCombobox
      id={id}
      value={value}
      options={options}
      onChange={onChange}
      placeholder={placeholder}
      searchPlaceholder="Search country..."
      emptyLabel="No countries found."
    />
  )
}

export function CurrencyCombobox({
  id,
  value,
  onChange,
}: CurrencyComboboxProps) {
  const options = React.useMemo(
    () =>
      Object.values(CURRENCIES).map((currency) => ({
        value: currency.code,
        label: `${currency.code} - ${currency.name}`,
        meta: currency.symbol,
        searchText: `${currency.code} ${currency.name} ${currency.symbol}`,
      })),
    []
  )

  return (
    <SearchCombobox
      id={id}
      value={value}
      options={options}
      onChange={onChange}
      placeholder="Select currency"
      searchPlaceholder="Search currency..."
      emptyLabel="No currencies found."
    />
  )
}
