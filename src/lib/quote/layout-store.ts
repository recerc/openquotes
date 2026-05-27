import { create } from "zustand"
import { persist } from "zustand/middleware"

const DEFAULT_QUOTE_PANEL_LAYOUT: QuotePanelLayout = {
  editor: 60,
  preview: 40,
}
const MIN_EDITOR_PANEL_SIZE = 50
const MIN_PREVIEW_PANEL_SIZE = 28
const MAX_PREVIEW_PANEL_SIZE = 50

type QuotePanelLayout = {
  editor: number
  preview: number
}

type QuoteLayoutStore = {
  quotePanelLayout: QuotePanelLayout
  setQuotePanelLayout: (layout: Record<string, number>) => void
}

export const useQuoteLayoutStore = create<QuoteLayoutStore>()(
  persist(
    (set) => ({
      quotePanelLayout: DEFAULT_QUOTE_PANEL_LAYOUT,
      setQuotePanelLayout: (layout) =>
        set({ quotePanelLayout: normalizeQuotePanelLayout(layout) }),
    }),
    {
      name: "openquotes-layout-v1",
      partialize: (state) => ({
        quotePanelLayout: state.quotePanelLayout,
      }),
    }
  )
)

function normalizeQuotePanelLayout(
  layout: Record<string, number>
): QuotePanelLayout {
  const previewSize = clamp(
    layout.preview ?? DEFAULT_QUOTE_PANEL_LAYOUT.preview,
    MIN_PREVIEW_PANEL_SIZE,
    MAX_PREVIEW_PANEL_SIZE
  )
  const editorSize = clamp(
    100 - previewSize,
    MIN_EDITOR_PANEL_SIZE,
    100 - MIN_PREVIEW_PANEL_SIZE
  )

  return {
    editor: editorSize,
    preview: 100 - editorSize,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
