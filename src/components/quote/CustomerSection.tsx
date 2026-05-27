import { Input } from "@/components/ui/input"
import { useQuoteStore } from "@/lib/quote/store"
import { CountryCombobox } from "./CountryCombobox"
import { CollapsibleSection, Field, SectionHeading } from "./Field"

export function CustomerSection() {
  const customer = useQuoteStore((s) => s.customer)
  const update = useQuoteStore((s) => s.updateCustomer)

  const hasAddress = Boolean(
    customer.address || customer.city || customer.region || customer.postalCode
  )

  return (
    <section className="flex flex-col gap-4">
      <SectionHeading title="Customer" description="Who this quote is for." />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Contact name" htmlFor="customer-name">
          <Input
            id="customer-name"
            placeholder="Jane Cooper"
            value={customer.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </Field>
        <Field label="Email" htmlFor="customer-email">
          <Input
            id="customer-email"
            type="email"
            placeholder="jane@example.com"
            value={customer.email}
            onChange={(e) => update({ email: e.target.value })}
          />
        </Field>
        <Field label="Company" htmlFor="customer-company">
          <Input
            id="customer-company"
            placeholder="Customer company"
            value={customer.company}
            onChange={(e) => update({ company: e.target.value })}
          />
        </Field>
        <Field
          label="Tax ID"
          htmlFor="customer-taxid"
          hint="VAT, EIN, RUT, ABN, etc."
        >
          <Input
            id="customer-taxid"
            value={customer.taxId}
            onChange={(e) => update({ taxId: e.target.value })}
          />
        </Field>
      </div>

      <CollapsibleSection
        label="Additional customer info"
        defaultOpen={hasAddress}
      >
        <Field
          label="Address line"
          htmlFor="customer-address"
          className="sm:col-span-2"
        >
          <Input
            id="customer-address"
            value={customer.address}
            onChange={(e) => update({ address: e.target.value })}
          />
        </Field>
        <Field label="City" htmlFor="customer-city">
          <Input
            id="customer-city"
            value={customer.city}
            onChange={(e) => update({ city: e.target.value })}
          />
        </Field>
        <Field label="State / Region" htmlFor="customer-region">
          <Input
            id="customer-region"
            value={customer.region}
            onChange={(e) => update({ region: e.target.value })}
          />
        </Field>
        <Field label="Postal code" htmlFor="customer-postal">
          <Input
            id="customer-postal"
            value={customer.postalCode}
            onChange={(e) => update({ postalCode: e.target.value })}
          />
        </Field>
        <Field label="Country" htmlFor="customer-country">
          <CountryCombobox
            id="customer-country"
            value={customer.country}
            valueType="name"
            onChange={(country) => update({ country })}
          />
        </Field>
      </CollapsibleSection>
    </section>
  )
}
