import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  MagicWand01Icon,
  RefreshIcon,
  EyeIcon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  Sheet,
  SheetContent,
  SheetClose,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import {
  DEFAULT_ACCENT_COLOR,
  DEFAULT_PDF_FONT,
  PDF_FONT_OPTIONS,
  type PdfFontId,
} from "@/lib/quote/appearance"
import { useQuoteLayoutStore } from "@/lib/quote/layout-store"
import {
  loadBrowserPdfFontPreview,
  loadBrowserPdfFontPreviews,
} from "@/lib/quote/pdf-fonts"
import {
  createRemoteQuote,
  getRemoteQuote,
  openRemoteQuoteSubscription,
  parseRemoteQuoteEvent,
  updateRemoteQuote,
} from "@/lib/quote/persistence"
import { useQuoteStore } from "@/lib/quote/store"
import type { QuoteState } from "@/lib/quote/types"
import { emptyQuote } from "@/lib/quote/random"
import { CompanySection } from "./CompanySection"
import { CustomerSection } from "./CustomerSection"
import { ItemsSection } from "./ItemsSection"
import { MetaSection } from "./MetaSection"
import { QuotePreview } from "./QuotePreview"
import { CollapsibleSection, Field, SectionHeading } from "./Field"

function useIsHydrated() {
  return true
}

type SaveStatus = "loading" | "saving" | "saved" | "error"

const SAVE_DEBOUNCE_MS = 900
const REMOTE_RELOAD_INTERVAL_MS = 200
const CLIENT_ID_STORAGE_KEY = "openquotes:session-client-id"

export function QuoteApp({
  initialQuoteId = "new",
}: {
  initialQuoteId?: string
}) {
  const hydrated = useIsHydrated()
  const randomize = useQuoteStore((s) => s.randomize)
  const quotePanelLayout = useQuoteLayoutStore((s) => s.quotePanelLayout)
  const setQuotePanelLayout = useQuoteLayoutStore((s) => s.setQuotePanelLayout)
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [routeQuoteId] = React.useState(() =>
    getInitialRouteQuoteId(initialQuoteId)
  )
  const persistence = useQuotePersistence(routeQuoteId)

  if (!hydrated) {
    return (
      <div className="flex h-svh items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    )
  }

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
      <Header
        onRandom={randomize}
        onReset={persistence.startNewQuote}
        onOpenPreview={() => setMobileOpen(true)}
        saveStatus={persistence.status}
      />

      <div className="min-h-0 flex-1 overflow-hidden xl:hidden">
        <main className="h-full min-w-0 overflow-y-auto">
          <EditorForm />
        </main>
      </div>

      <div className="hidden min-h-0 flex-1 overflow-hidden xl:block">
        <ResizablePanelGroup
          direction="horizontal"
          className="min-h-0 overflow-hidden"
          defaultLayout={quotePanelLayout}
          onLayoutChanged={setQuotePanelLayout}
        >
          <ResizablePanel
            id="editor"
            defaultSize={`${quotePanelLayout.editor}%`}
            minSize="50%"
            className="min-h-0"
          >
            <main className="h-full min-w-0 overflow-y-auto">
              <EditorForm />
            </main>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel
            id="preview"
            defaultSize={`${quotePanelLayout.preview}%`}
            minSize="28rem"
            maxSize="50%"
            className="min-h-0"
          >
            <aside className="h-full min-w-0 overflow-hidden bg-muted/30">
              <QuotePreview remoteQuoteId={persistence.remoteQuoteId} />
            </aside>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="right" className="w-full max-w-full p-0 xl:hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <SheetTitle>Preview</SheetTitle>
              <SheetDescription className="sr-only">
                Live quote preview
              </SheetDescription>
            </div>
            <SheetClose asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close preview">
                <HugeiconsIcon icon={Cancel01Icon} />
              </Button>
            </SheetClose>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <QuotePreview remoteQuoteId={persistence.remoteQuoteId} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function useQuotePersistence(initialQuoteId: string) {
  const quoteState = useCurrentQuoteState()
  const [status, setStatus] = React.useState<SaveStatus>(
    initialQuoteId === "new" ? "saved" : "loading"
  )
  const [remoteQuoteId, setRemoteQuoteId] = React.useState<string | null>(
    initialQuoteId === "new" ? null : initialQuoteId
  )
  const clientIdRef = React.useRef(getPersistedClientId())
  const quoteIdRef = React.useRef<string | null>(
    initialQuoteId === "new" ? null : initialQuoteId
  )
  const baselineRef = React.useRef<string | null>(null)
  const initializedRef = React.useRef(false)
  const latestSerializedRef = React.useRef("")
  const loadingAbortRef = React.useRef<AbortController | null>(null)
  const remoteVersionRef = React.useRef(0)

  const serializedQuote = React.useMemo(
    () => JSON.stringify(quoteState),
    [quoteState]
  )

  React.useEffect(() => {
    latestSerializedRef.current = serializedQuote
  }, [serializedQuote])

  const startNewQuote = React.useCallback(() => {
    const nextQuote = emptyQuote()
    const nextSerialized = JSON.stringify(nextQuote)

    loadingAbortRef.current?.abort()
    useQuoteStore.setState(nextQuote)
    quoteIdRef.current = null
    remoteVersionRef.current = 0
    setRemoteQuoteId(null)
    baselineRef.current = nextSerialized
    initializedRef.current = true
    setStatus("saved")

    if (window.location.pathname !== "/quote/new") {
      window.history.pushState(null, "", "/quote/new")
    }
  }, [])

  const applyRemoteQuote = React.useCallback(
    (remoteQuote: { id: string; json: QuoteState; version: number }) => {
      const nextSerialized = JSON.stringify(remoteQuote.json)

      quoteIdRef.current = remoteQuote.id
      remoteVersionRef.current = remoteQuote.version
      baselineRef.current = nextSerialized
      initializedRef.current = true
      useQuoteStore.setState(remoteQuote.json)
      setStatus("saved")
    },
    []
  )

  React.useEffect(() => {
    const routeQuoteId = initialQuoteId === "new" ? null : initialQuoteId
    const abort = new AbortController()

    loadingAbortRef.current?.abort()
    loadingAbortRef.current = abort
    initializedRef.current = false
    quoteIdRef.current = routeQuoteId
    remoteVersionRef.current = 0
    queueMicrotask(() => setRemoteQuoteId(routeQuoteId))

    if (!routeQuoteId) {
      const nextQuote = emptyQuote()
      const nextSerialized = JSON.stringify(nextQuote)

      useQuoteStore.setState(nextQuote)
      baselineRef.current = nextSerialized
      initializedRef.current = true
      queueMicrotask(() => setStatus("saved"))
      if (window.location.pathname !== "/quote/new") {
        window.history.replaceState(null, "", "/quote/new")
      }
      return () => abort.abort()
    }

    queueMicrotask(() => setStatus("loading"))
    void getRemoteQuote(routeQuoteId, abort.signal)
      .then((remoteQuote) => {
        applyRemoteQuote(remoteQuote)
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return
        }
        initializedRef.current = true
        setStatus("error")
      })

    return () => abort.abort()
  }, [applyRemoteQuote, initialQuoteId])

  React.useEffect(() => {
    if (!remoteQuoteId) return

    let reconnectTimer: number | undefined
    let remoteReloadTimer: number | undefined
    let lastRemoteReloadAt = 0
    let pendingRemoteVersion = 0
    let shouldReconnect = true
    let socket: WebSocket | null = null

    const reloadRemoteQuote = (version: number) => {
      lastRemoteReloadAt = Date.now()
      setStatus("loading")

      void getRemoteQuote(remoteQuoteId)
        .then((remoteQuote) => {
          if (remoteQuote.version < version) return
          applyRemoteQuote(remoteQuote)
        })
        .catch((error) => {
          if (error instanceof DOMException && error.name === "AbortError") {
            return
          }
          setStatus("error")
        })
    }

    const scheduleRemoteReload = (version: number) => {
      const elapsedMs = Date.now() - lastRemoteReloadAt

      if (
        remoteReloadTimer === undefined &&
        elapsedMs >= REMOTE_RELOAD_INTERVAL_MS
      ) {
        reloadRemoteQuote(version)
        return
      }

      pendingRemoteVersion = Math.max(pendingRemoteVersion, version)

      if (remoteReloadTimer !== undefined) return

      remoteReloadTimer = window.setTimeout(
        () => {
          const versionToLoad = pendingRemoteVersion

          remoteReloadTimer = undefined
          pendingRemoteVersion = 0

          if (versionToLoad > remoteVersionRef.current) {
            reloadRemoteQuote(versionToLoad)
          }
        },
        Math.max(0, REMOTE_RELOAD_INTERVAL_MS - elapsedMs)
      )
    }

    const connect = () => {
      socket = openRemoteQuoteSubscription(remoteQuoteId, clientIdRef.current)

      socket.addEventListener("message", (event) => {
        const parsed = parseRemoteQuoteEvent(event.data)

        if (!parsed || parsed.id !== remoteQuoteId) return

        if (parsed.type === "quote.subscribed") {
          remoteVersionRef.current = Math.max(
            remoteVersionRef.current,
            parsed.version
          )
          return
        }

        if (
          parsed.clientId === clientIdRef.current ||
          parsed.version <= remoteVersionRef.current
        ) {
          return
        }

        if (parsed.type === "quote.deleted") {
          remoteVersionRef.current = parsed.version
          setStatus("error")
          return
        }

        scheduleRemoteReload(parsed.version)
      })

      socket.addEventListener("close", () => {
        if (!shouldReconnect) return

        reconnectTimer = window.setTimeout(connect, 1000)
      })

      socket.addEventListener("error", () => {
        socket?.close()
      })
    }

    connect()

    return () => {
      shouldReconnect = false
      window.clearTimeout(reconnectTimer)
      window.clearTimeout(remoteReloadTimer)
      socket?.close()
    }
  }, [applyRemoteQuote, remoteQuoteId])

  React.useEffect(() => {
    if (!initializedRef.current) return
    if (serializedQuote === baselineRef.current) return

    setStatus("saving")
    const abort = new AbortController()
    const saveQuote = quoteState
    const saveSerialized = serializedQuote
    const timeout = window.setTimeout(() => {
      const currentId = quoteIdRef.current
      const request = currentId
        ? updateRemoteQuote(
            currentId,
            saveQuote,
            clientIdRef.current,
            abort.signal
          )
        : createRemoteQuote(saveQuote, clientIdRef.current, abort.signal)

      void request
        .then((remoteQuote) => {
          if (!currentId) {
            quoteIdRef.current = remoteQuote.id
            setRemoteQuoteId(remoteQuote.id)
            window.history.replaceState(null, "", `/quote/${remoteQuote.id}`)
          }

          remoteVersionRef.current = remoteQuote.version
          if (latestSerializedRef.current === saveSerialized) {
            baselineRef.current = saveSerialized
            setStatus("saved")
          }
        })
        .catch((error) => {
          if (error instanceof DOMException && error.name === "AbortError") {
            return
          }
          setStatus("error")
        })
    }, SAVE_DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timeout)
      abort.abort()
    }
  }, [quoteState, serializedQuote])

  return { remoteQuoteId, status, startNewQuote }
}

function getPersistedClientId() {
  try {
    const existingClientId = window.sessionStorage.getItem(
      CLIENT_ID_STORAGE_KEY
    )

    if (existingClientId) {
      return existingClientId
    }

    const nextClientId = crypto.randomUUID()

    window.sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, nextClientId)

    return nextClientId
  } catch {
    return crypto.randomUUID()
  }
}

function getInitialRouteQuoteId(fallback: string) {
  if (typeof window === "undefined") return fallback

  const segments = window.location.pathname.split("/").filter(Boolean)
  if (segments[0] !== "quote") return fallback

  return segments[1] ?? "new"
}

function useCurrentQuoteState(): QuoteState {
  const countryCode = useQuoteStore((s) => s.countryCode)
  const currencyCode = useQuoteStore((s) => s.currencyCode)
  const quoteNumber = useQuoteStore((s) => s.quoteNumber)
  const issueDate = useQuoteStore((s) => s.issueDate)
  const expiryDate = useQuoteStore((s) => s.expiryDate)
  const notes = useQuoteStore((s) => s.notes)
  const appearance = useQuoteStore((s) => s.appearance)
  const company = useQuoteStore((s) => s.company)
  const customer = useQuoteStore((s) => s.customer)
  const items = useQuoteStore((s) => s.items)

  return React.useMemo(
    () => ({
      countryCode,
      currencyCode,
      quoteNumber,
      issueDate,
      expiryDate,
      notes,
      appearance,
      company,
      customer,
      items,
    }),
    [
      countryCode,
      currencyCode,
      quoteNumber,
      issueDate,
      expiryDate,
      notes,
      appearance,
      company,
      customer,
      items,
    ]
  )
}

function EditorForm() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col px-4 py-6 sm:px-6 sm:py-8 lg:py-10">
      <MetaSection />
      <FormSeparator />
      <CompanySection />
      <FormSeparator />
      <CustomerSection />
      <FormSeparator />
      <ItemsSection />
      <FormSeparator />
      <NotesSection />
      <FormSeparator />
      <OptionsSection />
    </div>
  )
}

function FormSeparator() {
  return (
    <div aria-hidden className="py-8">
      <div className="h-px w-full bg-border" />
    </div>
  )
}

function Header({
  onRandom,
  onReset,
  onOpenPreview,
  saveStatus,
}: {
  onRandom: () => void
  onReset: () => void
  onOpenPreview: () => void
  saveStatus: SaveStatus
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <a
          href="/"
          aria-label="Close"
          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
        </a>
        <div className="h-4 w-px bg-border" />
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">Create quote</div>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <SaveIndicator status={saveStatus} />
        <Button variant="outline" size="sm" type="button" onClick={onRandom}>
          <HugeiconsIcon icon={MagicWand01Icon} />
          <span className="hidden sm:inline">Pre-fill</span>
        </Button>
        <Button variant="ghost" size="sm" type="button" onClick={onReset}>
          <HugeiconsIcon icon={RefreshIcon} />
          <span className="hidden sm:inline">Reset</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          type="button"
          className="xl:hidden"
          onClick={onOpenPreview}
        >
          <HugeiconsIcon icon={EyeIcon} />
          Preview
        </Button>
        <Button
          variant="default"
          size="sm"
          type="button"
          className="hidden xl:inline-flex"
        >
          Review
        </Button>
      </div>
    </header>
  )
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  const label =
    status === "loading"
      ? "Loading..."
      : status === "saving"
        ? "Saving..."
        : status === "error"
          ? "Save failed"
          : "Already saved"
  const shortLabel =
    status === "loading"
      ? "Loading"
      : status === "saving"
        ? "Saving"
        : status === "error"
          ? "Failed"
          : "Saved"

  return (
    <div
      className="inline-flex h-8 items-center gap-2 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground shadow-xs"
      aria-live="polite"
    >
      {(status === "loading" || status === "saving") && (
        <span className="size-2 animate-pulse rounded-full bg-primary" />
      )}
      {status === "error" && (
        <span className="size-2 rounded-full bg-destructive" />
      )}
      {status === "saved" && (
        <span className="size-2 rounded-full bg-emerald-500" />
      )}
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{shortLabel}</span>
    </div>
  )
}

function NotesSection() {
  const notes = useQuoteStore((s) => s.notes)
  const setNotes = useQuoteStore((s) => s.setNotes)
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading title="Notes" />
      <Textarea
        rows={4}
        placeholder="50% deposit on acceptance. Balance net 30 on delivery."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
    </section>
  )
}

const COLOR_PRESETS = [
  { name: "Teal", value: "#0f766e" },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Slate", value: "#334155" },
  { name: "Emerald", value: "#047857" },
  { name: "Amber", value: "#b45309" },
  { name: "Rose", value: "#be123c" },
  { name: "Violet", value: "#7c3aed" },
  { name: "Black", value: "#111827" },
]

function OptionsSection() {
  const accentColor = useQuoteStore(
    (s) => s.appearance?.accentColor ?? DEFAULT_ACCENT_COLOR
  )
  const fontId = useQuoteStore((s) => s.appearance?.fontId ?? DEFAULT_PDF_FONT)
  const updateAppearance = useQuoteStore((s) => s.updateAppearance)
  const [hexValue, setHexValue] = React.useState(accentColor)
  const selectedFont =
    PDF_FONT_OPTIONS.find((font) => font.id === fontId) ?? PDF_FONT_OPTIONS[0]

  React.useEffect(() => {
    void loadBrowserPdfFontPreview(selectedFont.id)
  }, [selectedFont.id])

  function setAccentColor(value: string) {
    setHexValue(value)
    updateAppearance({ accentColor: value })
  }

  return (
    <section>
      <CollapsibleSection label="Additional options">
        <div className="flex flex-col gap-4 sm:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-medium text-foreground">
                Accent color
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Used for quote headings and the item table.
              </p>
            </div>
            <label className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-border shadow-xs">
              <span
                className="absolute inset-0"
                style={{ backgroundColor: accentColor }}
              />
              <input
                aria-label="Choose custom accent color"
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </label>
          </div>

          <div className="grid grid-cols-8 gap-2">
            {COLOR_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                aria-label={`Use ${preset.name}`}
                aria-pressed={accentColor === preset.value}
                onClick={() => setAccentColor(preset.value)}
                className="group flex flex-col items-center gap-1"
              >
                <span
                  className="size-7 rounded-md border border-border ring-offset-2 transition group-aria-pressed:ring-2 group-aria-pressed:ring-ring"
                  style={{ backgroundColor: preset.value }}
                />
                <span className="sr-only">{preset.name}</span>
              </button>
            ))}
          </div>

          <Field label="Custom color" htmlFor="accent-color-hex">
            <div className="flex items-center gap-2">
              <Input
                id="accent-color-hex"
                value={hexValue}
                onChange={(e) => {
                  const value = e.target.value.trim()
                  if (/^#[0-9a-fA-F]{0,6}$/.test(value)) {
                    setHexValue(value)
                    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
                      setAccentColor(value)
                    }
                  }
                }}
                onBlur={(e) => {
                  const value = e.target.value.trim()
                  if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
                    setHexValue(accentColor)
                  }
                }}
                className="font-mono"
                placeholder="#0f766e"
              />
              <button
                type="button"
                onClick={() => setAccentColor(DEFAULT_ACCENT_COLOR)}
                className="h-8 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Reset
              </button>
            </div>
          </Field>

          <Field label="PDF font">
            <Select
              value={fontId}
              onValueChange={(value) =>
                updateAppearance({ fontId: value as PdfFontId })
              }
              onOpenChange={(open) => {
                if (open) void loadBrowserPdfFontPreviews()
              }}
            >
              <SelectTrigger
                id="pdf-font"
                aria-label="PDF font"
                style={{ fontFamily: selectedFont.family }}
              >
                <SelectValue placeholder="Choose a PDF font" />
              </SelectTrigger>
              <SelectContent>
                {PDF_FONT_OPTIONS.map((font) => (
                  <SelectItem
                    key={font.id}
                    value={font.id}
                    textValue={`${font.label} · ${font.description}`}
                    style={{ fontFamily: font.family }}
                    className="py-2.5"
                  >
                    <span className="flex flex-col gap-0.5">
                      <span className="text-[15px] leading-none">
                        {font.label}
                      </span>
                      <span className="text-xs leading-none text-muted-foreground">
                        {font.description}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </CollapsibleSection>
    </section>
  )
}
