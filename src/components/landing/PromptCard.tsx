import { useState } from "react"

type AgentsCopy = {
  promptHint: string
  copy: string
  copied: string
  worksWith: string
  prompts: {
    create: { label: string; text: string }
    edit: { label: string; text: string }
  }
}

export function PromptCard({ t }: { t: AgentsCopy }) {
  const tabs = [
    { key: "create" as const, ...t.prompts.create },
    { key: "edit" as const, ...t.prompts.edit },
  ]
  const [active, setActive] = useState<"create" | "edit">("create")
  const [copied, setCopied] = useState(false)

  const current = tabs.find((tab) => tab.key === active)!

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(current.text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border/80 bg-white shadow-[0_4px_32px_rgba(0,0,0,0.05)]">
      {/* Window bar */}
      <div className="flex items-center justify-between border-b border-border/60 bg-muted/40 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-foreground/15" />
            <span className="size-2.5 rounded-full bg-foreground/15" />
            <span className="size-2.5 rounded-full bg-foreground/15" />
          </span>
          <span className="ml-2 font-mono text-xs text-muted-foreground">
            openquotes.dev
          </span>
        </div>
        <div className="flex rounded-lg bg-background p-0.5 ring-1 ring-border/70">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActive(tab.key)
                setCopied(false)
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                active === tab.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt body */}
      <div className="relative p-5 pt-4">
        <p className="mb-3 text-xs text-muted-foreground">{t.promptHint}</p>
        <div className="flex items-start gap-2.5 font-mono text-[13px] leading-relaxed text-foreground">
          <span className="mt-0.5 font-bold text-primary select-none">›</span>
          <p className="min-h-[5.5rem]">{current.text}</p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-dashed border-border/60 pt-3">
          <span className="text-[11px] text-muted-foreground">
            {t.worksWith}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            aria-live="polite"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background transition-opacity hover:opacity-90"
          >
            {copied ? (
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            )}
            {copied ? t.copied : t.copy}
          </button>
        </div>
      </div>
    </div>
  )
}
