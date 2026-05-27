import * as React from "react"

import {
  DEFAULT_ACCENT_COLOR,
  DEFAULT_PDF_FONT,
  type PdfFontId,
} from "@/lib/quote/appearance"
import { formatMoney, getCountry } from "@/lib/quote/data"
import {
  getPdfFontFamily,
  loadBrowserPdfFontPreview,
} from "@/lib/quote/pdf-fonts"
import { getRemoteQuotePdfUrl } from "@/lib/quote/persistence"
import {
  computeTotals,
  lineOriginalSubtotal,
  lineSubtotal,
  useQuoteStore,
} from "@/lib/quote/store"
import type { Company, Customer, LineItem } from "@/lib/quote/types"

type QuotePdfData = {
  company: Company
  customer: Customer
  items: LineItem[]
  notes: string
  quoteNumber: string
  issueDate: string
  expiryDate: string
  currencyCode: string
  accentColor: string
  fontId: PdfFontId
}

type PagedFlow = {
  total?: number
  pages?: unknown[]
}

const LEGAL_PAGE_WIDTH_PX = 816

export function QuotePreview({
  remoteQuoteId,
}: {
  remoteQuoteId?: string | null
}) {
  const countryCode = useQuoteStore((s) => s.countryCode)
  const currencyCode = useQuoteStore((s) => s.currencyCode)
  const quoteNumber = useQuoteStore((s) => s.quoteNumber)
  const issueDate = useQuoteStore((s) => s.issueDate)
  const expiryDate = useQuoteStore((s) => s.expiryDate)
  const company = useQuoteStore((s) => s.company)
  const customer = useQuoteStore((s) => s.customer)
  const items = useQuoteStore((s) => s.items)
  const notes = useQuoteStore((s) => s.notes)
  const accentColor = useQuoteStore(
    (s) => s.appearance?.accentColor ?? DEFAULT_ACCENT_COLOR
  )
  const fontId = useQuoteStore((s) => s.appearance?.fontId ?? DEFAULT_PDF_FONT)
  const country = getCountry(countryCode)
  const livePdfData = React.useMemo<QuotePdfData>(
    () => ({
      company,
      customer,
      items,
      notes,
      quoteNumber,
      issueDate,
      expiryDate,
      currencyCode,
      accentColor,
      fontId,
    }),
    [
      company,
      customer,
      items,
      notes,
      quoteNumber,
      issueDate,
      expiryDate,
      currencyCode,
      accentColor,
      fontId,
    ]
  )
  const pdfData = useDebouncedValue(livePdfData, 250)
  const sourceRef = React.useRef<HTMLDivElement | null>(null)
  const renderRef = React.useRef<HTMLDivElement | null>(null)
  const previewScale = usePagedPreviewScale(renderRef)
  const { error, isRendering, pages } = usePagedPreview(
    pdfData,
    sourceRef,
    renderRef
  )

  const handlePrint = React.useCallback(() => {
    if (remoteQuoteId) {
      window.open(getRemoteQuotePdfUrl(remoteQuoteId), "_blank", "noopener")
      return
    }

    const pagedPages = renderRef.current?.querySelector(".pagedjs_pages")
    if (!pagedPages) return

    openPrintDocument(pagedPages, `${quoteNumber || "openquotes"}.pdf`)
  }, [quoteNumber, remoteQuoteId])

  return (
    <div className="flex h-full min-h-0 flex-col bg-[oklch(0.968_0.009_92)]">
      <style>{printIsolationCss}</style>
      <div className="quote-preview-toolbar shrink-0 border-b border-border/80 bg-background/95 px-4 py-2.5 backdrop-blur sm:px-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Preview</h3>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>{country.code}</span>
              <span>·</span>
              <span>{currencyCode}</span>
              <span>·</span>
              <span>
                {pages ? `${pages} page${pages === 1 ? "" : "s"}` : "Paged.js"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={Boolean(error) || isRendering}
              className="rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground shadow-xs hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
            >
              Export PDF
            </button>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
              Draft
            </span>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-3 py-5 sm:px-5 lg:px-7">
        <div
          ref={renderRef}
          className="quote-print-surface paged-preview-stage mx-auto flex min-h-full w-full max-w-[56rem] flex-col items-center gap-5"
          style={
            {
              "--paged-preview-scale": previewScale,
            } as React.CSSProperties
          }
          aria-busy={isRendering}
        />
        <div className="hidden" aria-hidden="true">
          <QuotePdfHtml ref={sourceRef} data={pdfData} />
        </div>
        {isRendering ? (
          <div className="pointer-events-none absolute inset-x-0 top-20 mx-auto w-fit rounded-full border border-border bg-background/95 px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
            Rendering with Paged.js...
          </div>
        ) : null}
        {error ? (
          <p className="mx-auto mt-3 max-w-[56rem] rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function openPrintDocument(pagedPages: Element, title: string) {
  const frame = document.createElement("iframe")
  frame.title = "Quote PDF export"
  frame.style.position = "fixed"
  frame.style.right = "0"
  frame.style.bottom = "0"
  frame.style.width = "8.5in"
  frame.style.height = "14in"
  frame.style.border = "0"
  frame.style.opacity = "0"
  frame.style.pointerEvents = "none"
  frame.srcdoc = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      @page {
        size: 8.5in 14in;
        margin: 0;
      }

      html,
      body {
        background: #fff;
        margin: 0;
        min-height: 100%;
      }

      .pagedjs_pages {
        display: block;
        margin: 0;
        padding: 0;
        width: 8.5in;
      }

      .pagedjs_page {
        background: #fff !important;
        box-shadow: none !important;
        break-after: page;
        height: 14in !important;
        margin: 0 !important;
        overflow: hidden;
        page-break-after: always;
        position: relative;
        transform: none !important;
        width: 8.5in !important;
      }

      .pagedjs_page:last-child {
        break-after: auto;
        page-break-after: auto;
      }

      .pagedjs_sheet,
      .pagedjs_bleed,
      .pagedjs_pagebox {
        height: 100% !important;
        width: 100% !important;
      }
    </style>
  </head>
  <body>${pagedPages.outerHTML}</body>
</html>`

  frame.addEventListener("load", () => {
    const printWindow = frame.contentWindow
    if (!printWindow) {
      frame.remove()
      window.print()
      return
    }

    const cleanup = () => window.setTimeout(() => frame.remove(), 250)
    printWindow.addEventListener("afterprint", cleanup, { once: true })
    printWindow.focus()
    printWindow.print()
    window.setTimeout(cleanup, 1000)
  })

  document.body.appendChild(frame)
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;"
      case "<":
        return "&lt;"
      case ">":
        return "&gt;"
      case '"':
        return "&quot;"
      default:
        return "&#39;"
    }
  })
}

function usePagedPreview(
  data: QuotePdfData,
  sourceRef: React.RefObject<HTMLDivElement | null>,
  renderRef: React.RefObject<HTMLDivElement | null>
) {
  const [state, setState] = React.useState<{
    error: string | null
    isRendering: boolean
    pages: number | null
  }>({ error: null, isRendering: true, pages: null })

  React.useEffect(() => {
    let cancelled = false
    async function renderPagedPreview() {
      const source = sourceRef.current
      const renderTo = renderRef.current
      if (!source || !renderTo) return
      if (renderTo.getClientRects().length === 0) {
        setState({ error: null, isRendering: false, pages: null })
        return
      }

      setState((current) => ({ ...current, error: null, isRendering: true }))
      renderTo.innerHTML = ""

      try {
        await loadBrowserPdfFontPreview(data.fontId)
        await document.fonts?.ready

        const fragment = document.createDocumentFragment()
        fragment.append(source.cloneNode(true))

        const { Previewer } = await import("pagedjs")
        const previewer = new Previewer({ auto: false })
        const flow = (await previewer.preview(
          fragment,
          [{ "quote-preview.css": buildPagedCss(data) }],
          renderTo
        )) as PagedFlow

        if (cancelled) return
        setState({
          error: null,
          isRendering: false,
          pages: flow.total ?? flow.pages?.length ?? null,
        })
      } catch (cause) {
        if (cancelled) return
        const message = cause instanceof Error ? cause.message : String(cause)
        setState({ error: message, isRendering: false, pages: null })
      }
    }

    void renderPagedPreview()

    return () => {
      cancelled = true
    }
  }, [data, renderRef, sourceRef])

  return state
}

function usePagedPreviewScale(ref: React.RefObject<HTMLElement | null>) {
  const [scale, setScale] = React.useState(1)

  React.useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === "undefined") return

    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? 0
      if (!width) return

      const nextScale = Math.min(
        1,
        Math.max(0.48, (width - 24) / LEGAL_PAGE_WIDTH_PX)
      )
      setScale((current) =>
        Math.abs(current - nextScale) > 0.01 ? nextScale : current
      )
    })

    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return scale
}

const QuotePdfHtml = React.forwardRef<HTMLDivElement, { data: QuotePdfData }>(
  function QuotePdfHtml({ data }, ref) {
    const {
      company,
      customer,
      items,
      notes,
      quoteNumber,
      issueDate,
      expiryDate,
      currencyCode,
      accentColor,
      fontId,
    } = data
    const totals = computeTotals(items)
    const companyAddress = hasAddressDetails(company)
      ? formatAddress(company)
      : ""
    const customerAddress = customer.address.trim()
      ? formatAddress(customer)
      : ""
    const seller = [company.sellerName, company.sellerPhone]
      .filter(Boolean)
      .join(" · ")
    const visibleItems =
      items.length > 0 ? items : [emptyPreviewItem(currencyCode)]
    const notesText = notes.trim()
    const fontFamily = getPdfFontFamily(fontId)

    return (
      <div
        ref={ref}
        className="quote-pdf-document"
        style={
          {
            "--quote-accent": accentColor,
            "--quote-font": fontFamily,
          } as React.CSSProperties
        }
      >
        <section className="quote-pdf-page">
          <header className="quote-pdf-header">
            <div className="quote-company-block">
              {company.logo ? (
                <img className="quote-logo" src={company.logo} alt="" />
              ) : null}
              <div>
                <p className="quote-company-name">
                  {company.name || "Your company"}
                </p>
                {company.email ? <p>{company.email}</p> : null}
                {companyAddress ? <p>{companyAddress}</p> : null}
                {seller ? <p>{seller}</p> : null}
              </div>
            </div>
            <div className="quote-title-block">
              <p className="quote-kicker">Quote</p>
              <h1>{quoteNumber || "Draft"}</h1>
            </div>
          </header>

          <InfoGrid
            fields={[
              { label: "Client contact", value: customer.name },
              { label: "Company", value: customer.company },
              { label: "Email", value: customer.email },
              { label: "Tax ID", value: customer.taxId },
              issueDate
                ? { label: "Issue date", value: formatDate(issueDate) }
                : null,
              expiryDate
                ? { label: "Valid until", value: formatDate(expiryDate) }
                : null,
              { label: "Currency", value: currencyCode },
            ].filter((field): field is { label: string; value: string } =>
              Boolean(field?.value.trim())
            )}
          />

          {customerAddress ? (
            <section className="quote-address-block">
              <p className="quote-label">Billing address</p>
              <p>{customerAddress}</p>
            </section>
          ) : null}

          <table className="quote-items">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  currencyCode={currencyCode}
                />
              ))}
            </tbody>
          </table>

          <section className="quote-totals-wrap">
            <div className="quote-totals">
              <TotalRow
                label="Subtotal"
                value={formatPdfMoney(totals.subtotal, currencyCode)}
              />
              <TotalRow
                label="Tax"
                value={formatPdfMoney(totals.tax, currencyCode)}
              />
              <div className="quote-total-rule" />
              <TotalRow
                label="Total"
                value={formatPdfMoney(totals.total, currencyCode)}
                strong
              />
            </div>
          </section>

          {notesText ? (
            <section className="quote-notes">
              <h2>Additional info</h2>
              <p>{notesText}</p>
            </section>
          ) : null}
        </section>
      </div>
    )
  }
)

function InfoGrid({
  fields,
}: {
  fields: Array<{ label: string; value: string }>
}) {
  return (
    <section className="quote-info-grid">
      {fields.map((field) => (
        <div key={field.label} className="quote-info-cell">
          <p className="quote-label">{field.label}</p>
          <p>{field.value}</p>
        </div>
      ))}
    </section>
  )
}

function ItemRow({
  item,
  currencyCode,
}: {
  item: LineItem
  currencyCode: string
}) {
  const originalUnitPrice = Number(item.originalUnitPrice) || 0
  const showOriginalPrice =
    originalUnitPrice > 0 && originalUnitPrice !== Number(item.unitPrice)

  return (
    <tr>
      <td>
        <strong>{item.name || "Untitled item"}</strong>
        {item.description ? <p>{item.description}</p> : null}
      </td>
      <td>{formatQuantity(item.quantity)}</td>
      <td>
        <span>{formatPdfMoney(item.unitPrice, currencyCode)}</span>
        {showOriginalPrice ? (
          <del>{formatPdfMoney(originalUnitPrice, currencyCode)}</del>
        ) : null}
      </td>
      <td>
        <span>{formatPdfMoney(lineSubtotal(item), currencyCode)}</span>
        {showOriginalPrice ? (
          <del>{formatPdfMoney(lineOriginalSubtotal(item), currencyCode)}</del>
        ) : null}
      </td>
    </tr>
  )
}

function TotalRow({
  label,
  value,
  strong,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div className={strong ? "quote-total-row is-strong" : "quote-total-row"}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function buildPagedCss(data: QuotePdfData) {
  return `
    @page {
      size: 8.5in 14in;
      margin: 24mm 20mm;
      @bottom-left {
        content: "Created with OpenQuotes";
        color: #8a958f;
        font-size: 9px;
      }
      @bottom-right {
        content: counter(page) " / " counter(pages);
        color: #8a958f;
        font-size: 9px;
      }
    }

    :root {
      --quote-accent: ${data.accentColor};
      --quote-font: "${getPdfFontFamily(data.fontId)}";
    }

    .pagedjs_pages {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
      width: 100%;
    }

    .pagedjs_page {
      background: #ffffff;
      box-shadow:
        0 1px 2px rgb(15 23 42 / 0.08),
        0 24px 58px rgb(67 79 72 / 0.18);
      overflow: hidden;
    }

    .pagedjs_page_content {
      color: #151917;
      font-family: var(--quote-font), ui-sans-serif, system-ui, sans-serif;
    }

    .quote-pdf-document {
      color: #151917;
      font-family: var(--quote-font), ui-sans-serif, system-ui, sans-serif;
      font-size: 13px;
      line-height: 1.45;
    }

    .quote-pdf-page {
      min-height: 100%;
    }

    .quote-pdf-header {
      align-items: flex-start;
      border-bottom: 1px solid #d8dfdb;
      display: flex;
      justify-content: space-between;
      padding-bottom: 18px;
    }

    .quote-company-block {
      color: #52605a;
      display: flex;
      gap: 12px;
      max-width: 330px;
    }

    .quote-company-block p,
    .quote-info-cell p,
    .quote-address-block p,
    .quote-notes p {
      margin: 0;
    }

    .quote-company-name {
      color: #151917;
      font-size: 16px;
      font-weight: 700;
    }

    .quote-logo {
      height: 42px;
      object-fit: contain;
      width: 86px;
    }

    .quote-title-block {
      text-align: right;
    }

    .quote-kicker,
    .quote-label,
    .quote-notes h2 {
      color: var(--quote-accent);
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0;
      margin: 0 0 4px;
      text-transform: uppercase;
    }

    .quote-title-block h1 {
      color: #101412;
      font-size: 30px;
      line-height: 1;
      margin: 0;
    }

    .quote-info-grid {
      border-bottom: 1px solid #e6ebe8;
      display: grid;
      gap: 12px 18px;
      grid-template-columns: repeat(4, 1fr);
      padding: 18px 0 15px;
    }

    .quote-info-cell {
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .quote-info-cell p:last-child {
      color: #202622;
      font-size: 13px;
      font-weight: 600;
    }

    .quote-address-block {
      color: #48544e;
      padding-top: 13px;
    }

    .quote-items {
      border-collapse: collapse;
      margin-top: 24px;
      table-layout: fixed;
      width: 100%;
    }

    .quote-items thead {
      display: table-header-group;
    }

    .quote-items tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .quote-items th {
      background: var(--quote-accent);
      color: #ffffff;
      font-size: 11px;
      font-weight: 800;
      padding: 8px 9px;
      text-align: right;
      text-transform: uppercase;
    }

    .quote-items th:first-child {
      text-align: left;
      width: 52%;
    }

    .quote-items th:nth-child(2) {
      width: 10%;
    }

    .quote-items th:nth-child(3),
    .quote-items th:nth-child(4) {
      width: 19%;
    }

    .quote-items td {
      border-bottom: 1px solid #e6ebe8;
      color: #151917;
      padding: 10px 9px;
      text-align: right;
      vertical-align: top;
    }

    .quote-items td:first-child {
      text-align: left;
    }

    .quote-items strong {
      display: block;
      font-size: 13px;
      font-weight: 800;
    }

    .quote-items td p {
      color: #68746e;
      font-size: 11.5px;
      margin: 3px 0 0;
    }

    .quote-items td span,
    .quote-items del {
      display: block;
      white-space: nowrap;
    }

    .quote-items del {
      color: #77817c;
      font-size: 10.5px;
      margin-top: 2px;
    }

    .quote-totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }

    .quote-totals {
      min-width: 230px;
      width: 42%;
    }

    .quote-total-row {
      align-items: center;
      color: #64706a;
      display: flex;
      font-size: 13px;
      justify-content: space-between;
      padding: 3px 0;
    }

    .quote-total-row strong {
      color: #151917;
      font-weight: 700;
      white-space: nowrap;
    }

    .quote-total-row.is-strong {
      color: #151917;
      font-size: 18px;
      font-weight: 800;
    }

    .quote-total-row.is-strong strong {
      font-weight: 800;
    }

    .quote-total-rule {
      background: #d8dfdb;
      height: 1px;
      margin: 5px 0;
    }

    .quote-notes {
      border-top: 1px solid #e6ebe8;
      break-inside: avoid;
      color: #48544e;
      margin-top: 30px;
      padding-top: 14px;
    }
  `
}

const printIsolationCss = `
  .paged-preview-stage .pagedjs_pages {
    align-items: center;
    transform-origin: top center;
    width: fit-content;
    zoom: var(--paged-preview-scale, 1);
  }

  @media print {
    body {
      background: #fff !important;
    }

    body * {
      visibility: hidden !important;
    }

    .quote-print-surface,
    .quote-print-surface * {
      visibility: visible !important;
    }

    .quote-preview-toolbar,
    .quote-preview-toolbar * {
      display: none !important;
      visibility: hidden !important;
    }

    .quote-print-surface {
      display: block !important;
      inset: 0 !important;
      margin: 0 !important;
      max-width: none !important;
      padding: 0 !important;
      position: absolute !important;
      width: 100% !important;
    }

    .quote-print-surface .pagedjs_pages {
      display: block !important;
      gap: 0 !important;
      width: auto !important;
      zoom: 1 !important;
    }

    .quote-print-surface .pagedjs_page {
      box-shadow: none !important;
      margin: 0 !important;
      transform: none !important;
    }
  }
`

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = React.useState(value)

  React.useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timeout)
  }, [delayMs, value])

  return debounced
}

function formatAddress(
  value: Pick<
    Company | Customer,
    "address" | "city" | "region" | "postalCode" | "country"
  >
) {
  return [
    value.address,
    value.city,
    value.region,
    value.postalCode,
    value.country,
  ]
    .filter(Boolean)
    .join(", ")
}

function hasAddressDetails(
  value: Pick<Company | Customer, "address" | "city" | "region" | "postalCode">
) {
  return Boolean(
    value.address.trim() ||
    value.city.trim() ||
    value.region.trim() ||
    value.postalCode.trim()
  )
}

function formatDate(value: string) {
  if (!value) return "Not set"
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(`${value}T00:00:00`))
}

function formatPdfMoney(amount: number, currencyCode: string) {
  return formatMoney(amount, currencyCode).replace(/\s+/g, "\u00a0")
}

function formatQuantity(value: number) {
  return Number.isInteger(value) ? String(value) : String(value)
}

function emptyPreviewItem(currencyCode: string): LineItem {
  return {
    id: `empty-${currencyCode}`,
    kind: "item",
    name: "Your first item",
    description: "A short description can appear here.",
    quantity: 1,
    unitPrice: 0,
    unit: "unit",
    unitsPerPrice: 1,
    discountPct: 0,
    taxRate: 0,
    taxRateOverridden: false,
  }
}
