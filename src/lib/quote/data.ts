import worldCountries from "world-countries"

import type { Country, Currency } from "./types"

const ZERO_DECIMAL_CURRENCIES = new Set([
  "BIF",
  "CLP",
  "DJF",
  "GNF",
  "ISK",
  "JPY",
  "KMF",
  "KRW",
  "MGA",
  "PYG",
  "RWF",
  "UGX",
  "VND",
  "VUV",
  "XAF",
  "XOF",
  "XPF",
])

const TAX_OVERRIDES: Record<
  string,
  Pick<Country, "taxLabel" | "taxPresets">
> = {
  US: {
    taxLabel: "Sales tax",
    taxPresets: [
      { label: "No tax", rate: 0 },
      { label: "CA 7.25%", rate: 7.25 },
      { label: "NY 8.875%", rate: 8.875 },
      { label: "TX 6.25%", rate: 6.25 },
    ],
  },
  CA: {
    taxLabel: "GST/HST",
    taxPresets: [
      { label: "No tax", rate: 0 },
      { label: "GST 5%", rate: 5 },
      { label: "HST ON 13%", rate: 13 },
      { label: "HST NS 15%", rate: 15 },
    ],
  },
  GB: {
    taxLabel: "VAT",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Reduced 5%", rate: 5 },
      { label: "Standard 20%", rate: 20 },
    ],
  },
  FR: {
    taxLabel: "TVA",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Super-reduced 2.1%", rate: 2.1 },
      { label: "Reduced 5.5%", rate: 5.5 },
      { label: "Intermediate 10%", rate: 10 },
      { label: "Standard 20%", rate: 20 },
    ],
  },
  DE: {
    taxLabel: "MwSt.",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Reduced 7%", rate: 7 },
      { label: "Standard 19%", rate: 19 },
    ],
  },
  ES: {
    taxLabel: "IVA",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Super-reduced 4%", rate: 4 },
      { label: "Reduced 10%", rate: 10 },
      { label: "Standard 21%", rate: 21 },
    ],
  },
  IT: {
    taxLabel: "IVA",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Super-reduced 4%", rate: 4 },
      { label: "Reduced 5%", rate: 5 },
      { label: "Intermediate 10%", rate: 10 },
      { label: "Standard 22%", rate: 22 },
    ],
  },
  NL: {
    taxLabel: "BTW",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Reduced 9%", rate: 9 },
      { label: "Standard 21%", rate: 21 },
    ],
  },
  AU: {
    taxLabel: "GST",
    taxPresets: [
      { label: "No GST 0%", rate: 0 },
      { label: "GST 10%", rate: 10 },
    ],
  },
  JP: {
    taxLabel: "Consumption tax",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Reduced 8%", rate: 8 },
      { label: "Standard 10%", rate: 10 },
    ],
  },
  IN: {
    taxLabel: "GST",
    taxPresets: [
      { label: "Nil 0%", rate: 0 },
      { label: "GST 5%", rate: 5 },
      { label: "GST 12%", rate: 12 },
      { label: "GST 18%", rate: 18 },
      { label: "GST 28%", rate: 28 },
    ],
  },
  BR: {
    taxLabel: "ICMS",
    taxPresets: [
      { label: "No tax", rate: 0 },
      { label: "ICMS 7%", rate: 7 },
      { label: "ICMS 12%", rate: 12 },
      { label: "ICMS 17%", rate: 17 },
      { label: "ICMS 18%", rate: 18 },
    ],
  },
  MX: {
    taxLabel: "IVA",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Border 8%", rate: 8 },
      { label: "Standard 16%", rate: 16 },
    ],
  },
  CL: {
    taxLabel: "IVA",
    taxPresets: [
      { label: "Exenta 0%", rate: 0 },
      { label: "IVA 19%", rate: 19 },
    ],
  },
  AR: {
    taxLabel: "IVA",
    taxPresets: [
      { label: "Zero 0%", rate: 0 },
      { label: "Reduced 10.5%", rate: 10.5 },
      { label: "Standard 21%", rate: 21 },
      { label: "Higher 27%", rate: 27 },
    ],
  },
}

const DEFAULT_TAX = {
  taxLabel: "Tax",
  taxPresets: [
    { label: "No tax", rate: 0 },
    { label: "Standard 10%", rate: 10 },
    { label: "Standard 20%", rate: 20 },
  ],
}

const currencyEntries: [string, Currency][] = worldCountries.flatMap(
  (country) =>
    Object.entries(country.currencies ?? {}).map(
      ([code, currency]) =>
        [
          code,
          {
            code,
            name: currency.name,
            symbol: currency.symbol,
            decimals: ZERO_DECIMAL_CURRENCIES.has(code) ? 0 : 2,
          } satisfies Currency,
        ] satisfies [string, Currency]
    )
)

export const CURRENCIES: Record<string, Currency> = Object.fromEntries(
  currencyEntries.sort(([a], [b]) => a.localeCompare(b))
)

export const COUNTRIES: Country[] = worldCountries
  .filter((country) => country.status === "officially-assigned")
  .map((country) => {
    const [defaultCurrency = "USD"] = Object.keys(country.currencies ?? {})
    const tax = TAX_OVERRIDES[country.cca2] ?? DEFAULT_TAX

    return {
      code: country.cca2,
      name: country.name.common,
      defaultCurrency,
      ...tax,
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name))

const DEFAULT_COUNTRY =
  COUNTRIES.find((country) => country.code === "US") ?? COUNTRIES[0]!

export function getCountry(code: string): Country {
  return COUNTRIES.find((c) => c.code === code) ?? DEFAULT_COUNTRY
}

export function getCurrency(code: string): Currency {
  return CURRENCIES[code] ?? CURRENCIES.USD!
}

export function formatMoney(amount: number, currencyCode: string): string {
  const currency = getCurrency(currencyCode)
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.code,
      minimumFractionDigits: currency.decimals,
      maximumFractionDigits: currency.decimals,
    }).format(amount)
  } catch {
    return `${currency.symbol}${amount.toFixed(currency.decimals)}`
  }
}
