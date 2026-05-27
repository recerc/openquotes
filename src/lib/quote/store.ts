import { create } from "zustand"
import { persist } from "zustand/middleware"
import type {
  Company,
  Customer,
  LineItem,
  QuoteAppearance,
  QuoteState,
} from "./types"
import { getCountry } from "./data"
import { DEFAULT_ACCENT_COLOR, DEFAULT_PDF_FONT } from "./appearance"
import { emptyQuote, newLineItem, newShippingItem, randomQuote } from "./random"

type Actions = {
  setCountry: (code: string) => void
  setCurrency: (code: string) => void
  setQuoteNumber: (n: string) => void
  setIssueDate: (d: string) => void
  setExpiryDate: (d: string) => void
  setNotes: (n: string) => void
  updateAppearance: (patch: Partial<QuoteAppearance>) => void
  updateCompany: (patch: Partial<Company>) => void
  updateCustomer: (patch: Partial<Customer>) => void
  addItem: () => string
  addShipping: () => string
  removeItem: (id: string) => void
  reorderItem: (id: string, index: number) => void
  updateItem: (id: string, patch: Partial<LineItem>) => void
  randomize: () => void
  reset: () => void
}

export type QuoteStore = QuoteState & Actions

export const useQuoteStore = create<QuoteStore>()(
  persist(
    (set, get) => ({
      ...emptyQuote(),
      setCountry: (code) => {
        const country = getCountry(code)
        set({
          countryCode: country.code,
          currencyCode: country.defaultCurrency,
          company: { ...get().company, country: country.name },
          customer: { ...get().customer, country: country.name },
        })
      },
      setCurrency: (code) => set({ currencyCode: code }),
      setQuoteNumber: (quoteNumber) => set({ quoteNumber }),
      setIssueDate: (issueDate) => set({ issueDate }),
      setExpiryDate: (expiryDate) => set({ expiryDate }),
      setNotes: (notes) => set({ notes }),
      updateAppearance: (patch) =>
        set({
          appearance: {
            accentColor: get().appearance?.accentColor ?? DEFAULT_ACCENT_COLOR,
            fontId: get().appearance?.fontId ?? DEFAULT_PDF_FONT,
            ...patch,
          },
        }),
      updateCompany: (patch) =>
        set({ company: { ...get().company, ...patch } }),
      updateCustomer: (patch) =>
        set({ customer: { ...get().customer, ...patch } }),
      addItem: () => {
        const presets = getCountry(get().countryCode).taxPresets.filter(
          (p) => p.rate > 0
        )
        const rate = presets.length ? presets[presets.length - 1]!.rate : 0
        const item = newLineItem(rate)
        set({ items: [...get().items, item] })
        return item.id
      },
      addShipping: () => {
        const item = newShippingItem()
        set({ items: [...get().items, item] })
        return item.id
      },
      removeItem: (id) =>
        set({
          items: get().items.filter((i) => i.id !== id),
        }),
      reorderItem: (id, index) =>
        set({
          items: (() => {
            const items = [...get().items]
            const currentIndex = items.findIndex((i) => i.id === id)
            if (currentIndex === -1) return items

            const [item] = items.splice(currentIndex, 1)
            const nextIndex = Math.max(0, Math.min(index, items.length))
            items.splice(nextIndex, 0, item!)

            return items
          })(),
        }),
      updateItem: (id, patch) =>
        set({
          items: get().items.map((i) => {
            if (i.id !== id) return i
            const next = { ...i, ...patch }
            if (
              patch.taxRate !== undefined &&
              patch.taxRateOverridden === undefined
            ) {
              next.taxRateOverridden = true
            }
            return next
          }),
        }),
      randomize: () => set({ ...randomQuote(get()) }),
      reset: () => set({ ...emptyQuote() }),
    }),
    { name: "openquotes-quote-v1" }
  )
)

export function lineSubtotal(item: LineItem) {
  const qty = Number(item.quantity) || 0
  const price = Number(item.unitPrice) || 0
  const per = Number(item.unitsPerPrice) || 1
  return (qty / per) * price
}

export function lineOriginalSubtotal(item: LineItem) {
  const qty = Number(item.quantity) || 0
  const price = Number(item.originalUnitPrice) || 0
  const per = Number(item.unitsPerPrice) || 1
  return (qty / per) * price
}

export function computeTotals(items: LineItem[]) {
  let subtotal = 0
  let tax = 0
  for (const item of items) {
    const line = lineSubtotal(item)
    subtotal += line
    tax += line * ((Number(item.taxRate) || 0) / 100)
  }
  return { subtotal, tax, total: subtotal + tax }
}
