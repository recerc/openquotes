import { PDF_FONT_OPTIONS, getPdfFont, type PdfFontId } from "./appearance"

type FontAsset = { default: string }
type FontFileLoaders = {
  regular: () => Promise<FontAsset>
  bold: () => Promise<FontAsset>
}

const PDF_FONT_FILES: Record<PdfFontId, FontFileLoaders> = {
  inter: {
    regular: () =>
      import("@fontsource/inter/files/inter-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/inter/files/inter-latin-700-normal.woff?url"),
  },
  roboto: {
    regular: () =>
      import("@fontsource/roboto/files/roboto-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/roboto/files/roboto-latin-700-normal.woff?url"),
  },
  lato: {
    regular: () =>
      import("@fontsource/lato/files/lato-latin-400-normal.woff?url"),
    bold: () => import("@fontsource/lato/files/lato-latin-700-normal.woff?url"),
  },
  merriweather: {
    regular: () =>
      import("@fontsource/merriweather/files/merriweather-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/merriweather/files/merriweather-latin-700-normal.woff?url"),
  },
  "space-grotesk": {
    regular: () =>
      import("@fontsource/space-grotesk/files/space-grotesk-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url"),
  },
  "source-serif-4": {
    regular: () =>
      import("@fontsource/source-serif-4/files/source-serif-4-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/source-serif-4/files/source-serif-4-latin-700-normal.woff?url"),
  },
  "libre-baskerville": {
    regular: () =>
      import("@fontsource/libre-baskerville/files/libre-baskerville-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/libre-baskerville/files/libre-baskerville-latin-700-normal.woff?url"),
  },
  "jetbrains-mono": {
    regular: () =>
      import("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff?url"),
  },
  "playfair-display": {
    regular: () =>
      import("@fontsource/playfair-display/files/playfair-display-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff?url"),
  },
  "ibm-plex-sans-condensed": {
    regular: () =>
      import("@fontsource/ibm-plex-sans-condensed/files/ibm-plex-sans-condensed-latin-400-normal.woff?url"),
    bold: () =>
      import("@fontsource/ibm-plex-sans-condensed/files/ibm-plex-sans-condensed-latin-700-normal.woff?url"),
  },
}

const browserFontCache = new Map<PdfFontId, Promise<void>>()

export function getPdfFontFamily(fontId: string | undefined) {
  return getPdfFont(fontId).family
}

export function loadBrowserPdfFontPreview(fontId: PdfFontId): Promise<void> {
  const cached = browserFontCache.get(fontId)

  if (cached) return cached

  const promise = loadBrowserFont(fontId)
  browserFontCache.set(fontId, promise)
  return promise
}

export function loadBrowserPdfFontPreviews(
  fontIds = PDF_FONT_OPTIONS.map((font) => font.id)
) {
  return Promise.allSettled(
    fontIds.map((fontId) => loadBrowserPdfFontPreview(fontId))
  )
}

async function loadBrowserFont(fontId: PdfFontId) {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    !("FontFace" in window) ||
    !document.fonts
  ) {
    return
  }

  const font = getPdfFont(fontId)
  const fontCheck = `16px "${font.family}"`
  if (document.fonts.check(fontCheck)) return

  const [regular, bold] = await Promise.all([
    PDF_FONT_FILES[font.id].regular(),
    PDF_FONT_FILES[font.id].bold(),
  ])
  const regularFace = new FontFace(font.family, `url(${regular.default})`, {
    weight: "400",
    style: "normal",
  })
  const boldFace = new FontFace(font.family, `url(${bold.default})`, {
    weight: "700",
    style: "normal",
  })

  document.fonts.add(await regularFace.load())
  document.fonts.add(await boldFace.load())
}
