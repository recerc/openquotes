import type { PdfFontId } from "./appearance"

export type CountryCode = string

export type Country = {
  code: CountryCode
  name: string
  defaultCurrency: string
  taxPresets: TaxPreset[]
  taxLabel: string
}

export type TaxPreset = {
  label: string
  rate: number
}

export type Currency = {
  code: string
  name: string
  symbol: string
  decimals: number
}

export type Customer = {
  name: string
  email: string
  company: string
  address: string
  city: string
  region: string
  postalCode: string
  country: string
  taxId: string
}

export type Company = {
  name: string
  email: string
  sellerName: string
  sellerPhone: string
  address: string
  city: string
  region: string
  postalCode: string
  country: string
  logo: string
}

export type LineItemKind = "item" | "shipping"

export type LineItem = {
  id: string
  kind: LineItemKind
  name: string
  description: string
  quantity: number
  unitPrice: number
  originalUnitPrice?: number
  unit: string
  unitsPerPrice: number
  discountPct: number
  taxRate: number
  taxRateOverridden: boolean
}

export type QuoteAppearance = {
  accentColor: string
  fontId: PdfFontId
}

export type QuoteState = {
  countryCode: CountryCode
  currencyCode: string
  quoteNumber: string
  issueDate: string
  expiryDate: string
  notes: string
  appearance: QuoteAppearance
  company: Company
  customer: Customer
  items: LineItem[]
}
