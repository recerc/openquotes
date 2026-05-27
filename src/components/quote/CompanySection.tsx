import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Image01Icon, Delete02Icon } from "@hugeicons/core-free-icons"

import { Input } from "@/components/ui/input"
import { useQuoteStore } from "@/lib/quote/store"
import { CountryCombobox } from "./CountryCombobox"
import { CollapsibleSection, Field, SectionHeading } from "./Field"

export function CompanySection() {
  const company = useQuoteStore((s) => s.company)
  const updateCompany = useQuoteStore((s) => s.updateCompany)
  const fileRef = React.useRef<HTMLInputElement>(null)

  const hasContact = Boolean(
    company.email || company.sellerName || company.sellerPhone
  )
  const hasAddress = Boolean(
    company.address || company.city || company.region || company.postalCode
  )

  function onPickLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => updateCompany({ logo: String(reader.result ?? "") })
    reader.readAsDataURL(file)
    e.target.value = ""
  }

  return (
    <section className="flex flex-col gap-4">
      <SectionHeading
        title="Your company"
        description="Shown at the top of the quote."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[112px_1fr]">
        <div className="relative h-[72px] w-[112px]">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative flex h-[72px] w-[112px] flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-dashed border-input bg-muted/40 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {company.logo ? (
              <img
                src={company.logo}
                alt="Company logo"
                className="size-full object-contain p-1.5"
              />
            ) : (
              <>
                <HugeiconsIcon icon={Image01Icon} className="size-4" />
                <span>Logo</span>
              </>
            )}
            {company.logo ? (
              <span className="absolute inset-x-0 bottom-0 bg-background/90 px-2 py-1 text-center opacity-0 transition-opacity group-hover:opacity-100">
                Replace
              </span>
            ) : null}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickLogo}
          />
          {company.logo ? (
            <button
              type="button"
              aria-label="Remove logo"
              onClick={() => updateCompany({ logo: "" })}
              className="absolute top-0 right-[-6px] inline-flex size-6 items-center justify-center rounded-md border border-border bg-background text-muted-foreground shadow-xs hover:text-destructive"
            >
              <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
            </button>
          ) : null}
        </div>

        <div>
          <Field label="Company name" htmlFor="company-name">
            <Input
              id="company-name"
              placeholder="Acme, Inc."
              value={company.name}
              onChange={(e) => updateCompany({ name: e.target.value })}
            />
          </Field>
        </div>

        <CollapsibleSection
          label="Additional company info"
          defaultOpen={hasContact || hasAddress}
          className="sm:col-span-2"
        >
          <Field
            label="Email"
            htmlFor="company-email"
            className="sm:col-span-2"
          >
            <Input
              id="company-email"
              type="email"
              placeholder="billing@acme.com"
              value={company.email ?? ""}
              onChange={(e) => updateCompany({ email: e.target.value })}
            />
          </Field>
          <Field label="Seller name" htmlFor="company-seller-name">
            <Input
              id="company-seller-name"
              placeholder="Sales contact"
              value={company.sellerName ?? ""}
              onChange={(e) => updateCompany({ sellerName: e.target.value })}
            />
          </Field>
          <Field label="Seller phone" htmlFor="company-seller-phone">
            <Input
              id="company-seller-phone"
              type="tel"
              placeholder="+1 555 0100"
              value={company.sellerPhone ?? ""}
              onChange={(e) => updateCompany({ sellerPhone: e.target.value })}
            />
          </Field>
          <Field
            label="Address line"
            htmlFor="company-address"
            className="sm:col-span-2"
          >
            <Input
              id="company-address"
              placeholder="123 Main St"
              value={company.address ?? ""}
              onChange={(e) => updateCompany({ address: e.target.value })}
            />
          </Field>
          <Field label="City" htmlFor="company-city">
            <Input
              id="company-city"
              value={company.city ?? ""}
              onChange={(e) => updateCompany({ city: e.target.value })}
            />
          </Field>
          <Field label="State / Region" htmlFor="company-region">
            <Input
              id="company-region"
              value={company.region ?? ""}
              onChange={(e) => updateCompany({ region: e.target.value })}
            />
          </Field>
          <Field label="Postal code" htmlFor="company-postal">
            <Input
              id="company-postal"
              value={company.postalCode ?? ""}
              onChange={(e) => updateCompany({ postalCode: e.target.value })}
            />
          </Field>
          <Field label="Country" htmlFor="company-country">
            <CountryCombobox
              id="company-country"
              value={company.country}
              valueType="name"
              onChange={(country) => updateCompany({ country })}
            />
          </Field>
        </CollapsibleSection>
      </div>
    </section>
  )
}
