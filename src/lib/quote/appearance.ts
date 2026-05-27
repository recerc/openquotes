export const DEFAULT_ACCENT_COLOR = "#0f766e"
export const DEFAULT_PDF_FONT = "inter"

export const PDF_FONT_OPTIONS = [
  {
    id: "inter",
    label: "Inter",
    family: "Inter",
    description: "Modern sans",
  },
  {
    id: "roboto",
    label: "Roboto",
    family: "Roboto",
    description: "Neutral sans",
  },
  {
    id: "lato",
    label: "Lato",
    family: "Lato",
    description: "Warm sans",
  },
  {
    id: "merriweather",
    label: "Merriweather",
    family: "Merriweather",
    description: "Serif",
  },
  {
    id: "space-grotesk",
    label: "Space Grotesk",
    family: "Space Grotesk",
    description: "Geometric display",
  },
  {
    id: "source-serif-4",
    label: "Source Serif 4",
    family: "Source Serif 4",
    description: "Editorial serif",
  },
  {
    id: "libre-baskerville",
    label: "Libre Baskerville",
    family: "Libre Baskerville",
    description: "Classic serif",
  },
  {
    id: "jetbrains-mono",
    label: "JetBrains Mono",
    family: "JetBrains Mono",
    description: "Technical mono",
  },
  {
    id: "playfair-display",
    label: "Playfair Display",
    family: "Playfair Display",
    description: "High contrast",
  },
  {
    id: "ibm-plex-sans-condensed",
    label: "IBM Plex Sans Condensed",
    family: "IBM Plex Sans Condensed",
    description: "Condensed sans",
  },
] as const

export type PdfFontId = (typeof PDF_FONT_OPTIONS)[number]["id"]

export function getPdfFont(id: string | undefined) {
  return PDF_FONT_OPTIONS.find((font) => font.id === id) ?? PDF_FONT_OPTIONS[0]
}
