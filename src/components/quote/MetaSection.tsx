import * as React from "react"

import { Input } from "@/components/ui/input"
import { useQuoteStore } from "@/lib/quote/store"
import { COUNTRIES } from "@/lib/quote/data"
import { Field, SectionHeading } from "./Field"
import { CountryFlag } from "./CountryFlag"
import { CountryCombobox, CurrencyCombobox } from "./CountryCombobox"
import { cn } from "@/lib/utils"

function today() {
  return new Date().toISOString().slice(0, 10)
}

function addDaysISO(iso: string, days: number) {
  const d = iso ? new Date(iso) : new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function daysBetween(fromISO: string, toISO: string) {
  if (!fromISO || !toISO) return null
  const a = new Date(fromISO).getTime()
  const b = new Date(toISO).getTime()
  return Math.round((b - a) / 86_400_000)
}

const VALIDITY_PRESETS = [7, 14, 30, 60] as const

export function MetaSection() {
  const countryCode = useQuoteStore((s) => s.countryCode)
  const currencyCode = useQuoteStore((s) => s.currencyCode)
  const quoteNumber = useQuoteStore((s) => s.quoteNumber)
  const issueDate = useQuoteStore((s) => s.issueDate)
  const expiryDate = useQuoteStore((s) => s.expiryDate)
  const setCountry = useQuoteStore((s) => s.setCountry)
  const setCurrency = useQuoteStore((s) => s.setCurrency)
  const setQuoteNumber = useQuoteStore((s) => s.setQuoteNumber)
  const setIssueDate = useQuoteStore((s) => s.setIssueDate)
  const setExpiryDate = useQuoteStore((s) => s.setExpiryDate)

  const [settingsOpen, setSettingsOpen] = React.useState(false)

  const country = COUNTRIES.find((c) => c.code === countryCode)
  const validityDays = daysBetween(issueDate, expiryDate)
  const issueIsToday = issueDate === today()
  const tomorrow = addDaysISO(today(), 1)
  const issueIsTomorrow = issueDate === tomorrow

  return (
    <section className="flex flex-col gap-4">
      <SectionHeading
        title="Quote details"
        right={
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium hover:bg-muted"
          >
            <CountryFlag
              code={countryCode}
              label={country?.name}
              className="h-3.5"
            />
            <span>{country?.code ?? countryCode}</span>
            <span className="text-muted-foreground">·</span>
            <span>{currencyCode}</span>
          </button>
        }
      />

      {settingsOpen ? (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-2">
          <Field label="Country" htmlFor="country">
            <CountryCombobox
              id="country"
              value={countryCode}
              onChange={setCountry}
            />
          </Field>
          <Field
            label="Currency"
            htmlFor="currency"
            hint="Country sets tax presets and default currency."
          >
            <CurrencyCombobox
              id="currency"
              value={currencyCode}
              onChange={setCurrency}
            />
          </Field>
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        <Field label="Quote number" htmlFor="quote-number">
          <Input
            id="quote-number"
            value={quoteNumber}
            onChange={(e) => setQuoteNumber(e.target.value)}
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Issue date" htmlFor="issue-date">
            <div className="flex flex-col gap-2">
              <Input
                id="issue-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Chip
                  active={issueIsToday}
                  onClick={() => setIssueDate(today())}
                >
                  Today
                </Chip>
                <Chip
                  active={issueIsTomorrow}
                  onClick={() => setIssueDate(tomorrow)}
                >
                  Tomorrow
                </Chip>
              </div>
            </div>
          </Field>

          <Field label="Valid until" htmlFor="expiry-date">
            <div className="flex flex-col gap-2">
              <Input
                id="expiry-date"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-2">
                {VALIDITY_PRESETS.map((d) => (
                  <Chip
                    key={d}
                    active={validityDays === d}
                    onClick={() =>
                      setExpiryDate(addDaysISO(issueDate || today(), d))
                    }
                  >
                    +{d}d
                  </Chip>
                ))}
              </div>
            </div>
          </Field>
        </div>
      </div>
    </section>
  )
}

function Chip({
  active,
  onClick,
  children,
}: {
  active?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {children}
    </button>
  )
}
