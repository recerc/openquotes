import { getCountry } from "./data"
import { DEFAULT_ACCENT_COLOR, DEFAULT_PDF_FONT } from "./appearance"
import type { CountryCode, QuoteState } from "./types"

const SCENARIOS: Array<{
  country: CountryCode
  company: {
    name: string
    email: string
    address: string
    city: string
    region: string
    postalCode: string
  }
  customer: {
    name: string
    email: string
    company: string
    address: string
    city: string
    region: string
    postalCode: string
    taxId: string
  }
  items: Array<{
    name: string
    description: string
    quantity: number
    unitPrice: number
  }>
  notes: string
}> = [
  {
    country: "US",
    company: {
      name: "Northwind Studio",
      email: "hello@northwind.studio",
      address: "548 Market St #62123",
      city: "San Francisco",
      region: "CA",
      postalCode: "94104",
    },
    customer: {
      name: "Alex Rivera",
      email: "alex@acme.co",
      company: "Acme Robotics, Inc.",
      address: "1200 Industrial Way",
      city: "Austin",
      region: "TX",
      postalCode: "78701",
      taxId: "EIN 87-1234567",
    },
    items: [
      {
        name: "Brand identity sprint",
        description: "Logo system, type, color, usage guidelines",
        quantity: 1,
        unitPrice: 8500,
      },
      {
        name: "Marketing site (5 pages)",
        description: "Design and build on the existing stack",
        quantity: 1,
        unitPrice: 12500,
      },
      {
        name: "Retainer — design",
        description: "Monthly, 20h block",
        quantity: 3,
        unitPrice: 2400,
      },
    ],
    notes: "50% deposit due upon acceptance. Balance net 15 on delivery.",
  },
  {
    country: "GB",
    company: {
      name: "Kingfisher Build Ltd.",
      email: "studio@kingfisher.build",
      address: "44 Hoxton Square",
      city: "London",
      region: "Greater London",
      postalCode: "N1 6PB",
    },
    customer: {
      name: "Priya Shah",
      email: "priya@meridianhq.co.uk",
      company: "Meridian HQ",
      address: "18 Finsbury Circus",
      city: "London",
      region: "Greater London",
      postalCode: "EC2M 7EB",
      taxId: "VAT GB123456789",
    },
    items: [
      {
        name: "Discovery workshop",
        description: "Two-day on-site with stakeholders",
        quantity: 2,
        unitPrice: 1800,
      },
      {
        name: "Mobile app prototype",
        description: "iOS reference build, 4-week sprint",
        quantity: 1,
        unitPrice: 22000,
      },
    ],
    notes: "Quote valid for 30 days. VAT shown separately at standard rate.",
  },
  {
    country: "DE",
    company: {
      name: "Steinbach & Co. GmbH",
      email: "kontakt@steinbach.co",
      address: "Torstraße 142",
      city: "Berlin",
      region: "Berlin",
      postalCode: "10119",
    },
    customer: {
      name: "Lars Becker",
      email: "lars@helixmed.de",
      company: "Helix Medical GmbH",
      address: "Karlstraße 9",
      city: "München",
      region: "Bayern",
      postalCode: "80333",
      taxId: "USt-IdNr. DE987654321",
    },
    items: [
      {
        name: "ISO 13485 audit prep",
        description: "Gap analysis and remediation plan",
        quantity: 1,
        unitPrice: 9800,
      },
      {
        name: "QMS documentation",
        description: "SOPs, work instructions, templates",
        quantity: 1,
        unitPrice: 6400,
      },
      {
        name: "Training sessions",
        description: "On-site, half-day, per session",
        quantity: 4,
        unitPrice: 950,
      },
    ],
    notes: "Zahlungsziel 14 Tage netto.",
  },
  {
    country: "FR",
    company: {
      name: "Atelier Marchand",
      email: "bonjour@atelier-marchand.fr",
      address: "27 rue de la Roquette",
      city: "Paris",
      region: "Île-de-France",
      postalCode: "75011",
    },
    customer: {
      name: "Camille Laurent",
      email: "camille@verdantbio.fr",
      company: "Verdant Bio SAS",
      address: "14 quai Saint-Antoine",
      city: "Lyon",
      region: "Auvergne-Rhône-Alpes",
      postalCode: "69002",
      taxId: "TVA FR12345678901",
    },
    items: [
      {
        name: "Refonte e-commerce",
        description: "UX, design system, intégration",
        quantity: 1,
        unitPrice: 18500,
      },
      {
        name: "Photographie produit",
        description: "Studio, retouche, livrables HD",
        quantity: 24,
        unitPrice: 85,
      },
    ],
    notes: "Acompte 30% à la signature. Solde à 30 jours.",
  },
  {
    country: "CL",
    company: {
      name: "Estudio Pacífico SpA",
      email: "hola@estudiopacifico.cl",
      address: "Av. Apoquindo 4501, of. 1402",
      city: "Las Condes",
      region: "Santiago",
      postalCode: "7550000",
    },
    customer: {
      name: "Matías Fuenzalida",
      email: "matias@andinaretail.cl",
      company: "Andina Retail SpA",
      address: "Av. Vitacura 2670",
      city: "Las Condes",
      region: "Santiago",
      postalCode: "7630000",
      taxId: "RUT 76.123.456-7",
    },
    items: [
      {
        name: "Plataforma de catálogo",
        description: "Diseño y desarrollo, 6 semanas",
        quantity: 1,
        unitPrice: 9800000,
      },
      {
        name: "Integración ERP",
        description: "Conector y mapeo de datos",
        quantity: 1,
        unitPrice: 3200000,
      },
    ],
    notes: "Precios en CLP. IVA incluido en la presentación final.",
  },
  {
    country: "AU",
    company: {
      name: "Wattle & Vine Pty Ltd",
      email: "studio@wattlevine.com.au",
      address: "Level 3, 100 Harris St",
      city: "Pyrmont",
      region: "NSW",
      postalCode: "2009",
    },
    customer: {
      name: "Jordan Pak",
      email: "jordan@reefroastery.com.au",
      company: "Reef Roastery Pty Ltd",
      address: "8 Light St",
      city: "Fortitude Valley",
      region: "QLD",
      postalCode: "4006",
      taxId: "ABN 12 345 678 901",
    },
    items: [
      {
        name: "Packaging redesign",
        description: "Three SKUs, print-ready files",
        quantity: 3,
        unitPrice: 2200,
      },
      {
        name: "Photography day rate",
        description: "On-location, includes edit",
        quantity: 2,
        unitPrice: 1600,
      },
    ],
    notes: "All amounts in AUD. GST applied at standard rate.",
  },
]

let cursor = 0

function pickScenario() {
  const idx = cursor % SCENARIOS.length
  cursor =
    (cursor + 1 + Math.floor(Math.random() * (SCENARIOS.length - 1))) %
    SCENARIOS.length
  return SCENARIOS[idx]!
}

function randomId() {
  return Math.random().toString(36).slice(2, 10)
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

function addDays(iso: string, days: number) {
  const d = new Date(iso)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function quoteNumber() {
  const y = new Date().getFullYear()
  const n = String(Math.floor(1000 + Math.random() * 9000))
  return `Q-${y}-${n}`
}

export function randomQuote(current?: QuoteState): QuoteState {
  const scenario = pickScenario()
  const country = getCountry(scenario.country)
  const presets = country.taxPresets.filter((p) => p.rate > 0)
  const defaultTax = presets.length > 0 ? presets[presets.length - 1]!.rate : 0
  const issueDate = today()

  return {
    countryCode: country.code,
    currencyCode: country.defaultCurrency,
    quoteNumber: quoteNumber(),
    issueDate,
    expiryDate: addDays(issueDate, 30),
    notes: scenario.notes,
    appearance: {
      accentColor: DEFAULT_ACCENT_COLOR,
      fontId: DEFAULT_PDF_FONT,
      ...current?.appearance,
    },
    company: {
      ...scenario.company,
      sellerName: current?.company.sellerName ?? "",
      sellerPhone: current?.company.sellerPhone ?? "",
      country: country.name,
      logo: current?.company.logo ?? "",
    },
    customer: {
      ...scenario.customer,
      country: country.name,
    },
    items: scenario.items.map((it) => ({
      id: randomId(),
      kind: "item" as const,
      name: it.name,
      description: it.description,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      unit: "unit",
      unitsPerPrice: 1,
      discountPct: 0,
      taxRate: defaultTax,
      taxRateOverridden: false,
    })),
  }
}

export function emptyQuote(): QuoteState {
  const country = getCountry("US")
  const issueDate = today()
  return {
    countryCode: country.code,
    currencyCode: country.defaultCurrency,
    quoteNumber: quoteNumber(),
    issueDate,
    expiryDate: addDays(issueDate, 30),
    notes: "",
    appearance: {
      accentColor: DEFAULT_ACCENT_COLOR,
      fontId: DEFAULT_PDF_FONT,
    },
    company: {
      name: "",
      email: "",
      sellerName: "",
      sellerPhone: "",
      address: "",
      city: "",
      region: "",
      postalCode: "",
      country: country.name,
      logo: "",
    },
    customer: {
      name: "",
      email: "",
      company: "",
      address: "",
      city: "",
      region: "",
      postalCode: "",
      country: country.name,
      taxId: "",
    },
    items: [],
  }
}

export function newLineItem(taxRate = 0): import("./types").LineItem {
  return {
    id: randomId(),
    kind: "item",
    name: "",
    description: "",
    quantity: 1,
    unitPrice: 0,
    unit: "unit",
    unitsPerPrice: 1,
    discountPct: 0,
    taxRate,
    taxRateOverridden: false,
  }
}

export function newShippingItem(): import("./types").LineItem {
  return {
    id: randomId(),
    kind: "shipping",
    name: "Shipping",
    description: "",
    quantity: 1,
    unitPrice: 0,
    unit: "shipment",
    unitsPerPrice: 1,
    discountPct: 0,
    taxRate: 0,
    taxRateOverridden: true,
  }
}
