const COLORS = {
  sarah: "#D97706",
  marcus: "#E11D48",
  claude: "#C2410C",
  codex: "#0E8C6D",
} as const

export function QuotePreview() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      {/* Live presence avatars */}
      <PresenceBar />

      {/* Background quote (peeking) */}
      <div className="absolute -top-3 -right-4 h-full w-full rotate-3 opacity-60">
        <div className="h-full rounded-xl border border-border/60 bg-white shadow-sm" />
      </div>

      {/* Main quote document */}
      <div className="quote-float relative rounded-xl border border-border/80 bg-white p-6 shadow-[0_4px_32px_rgba(0,0,0,0.06),0_1px_4px_rgba(0,0,0,0.04)]">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
                <span className="text-sm font-bold text-primary">A</span>
              </div>
              <span className="text-sm font-semibold text-foreground">
                Acme Studio
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              hello@acmestudio.com
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs font-semibold tracking-widest text-primary uppercase">
              Quote
            </span>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              #QT-2026-0847
            </p>
          </div>
        </div>

        {/* Meta */}
        <div className="mb-5 flex gap-8 text-[11px]">
          <div>
            <span className="text-muted-foreground">Date</span>
            <p className="font-medium text-foreground">May 13, 2026</p>
          </div>
          <div>
            <span className="text-muted-foreground">Valid until</span>
            <p className="font-medium text-foreground">Jun 12, 2026</p>
          </div>
          <div>
            <span className="text-muted-foreground">Client</span>
            <p className="font-medium text-foreground">TechCorp Inc.</p>
          </div>
        </div>

        {/* Divider */}
        <div className="mb-4 h-px bg-border" />

        {/* Line items */}
        <div className="mb-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium tracking-wide text-muted-foreground uppercase">
              Item
            </span>
            <span className="font-medium tracking-wide text-muted-foreground uppercase">
              Amount
            </span>
          </div>
          <LineItem
            title="Brand Identity Design"
            subtitle="Logo, guidelines, assets"
            amount="$3,500.00"
          />
          <LineItem
            title="Website Design & Dev"
            subtitle="8 pages, responsive, CMS"
            amount="$8,000.00"
            editingBy="Claude"
            editingColor={COLORS.claude}
            editingCaret
          />
          <LineItem
            title="SEO Optimization"
            subtitle="Technical audit & setup"
            amount="$1,200.00"
          />
        </div>

        {/* Divider */}
        <div className="mb-3 h-px bg-border" />

        {/* Totals */}
        <div className="space-y-1.5 text-[11px]">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal</span>
            <span>$12,700.00</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Tax (10%)</span>
            <span>$1,270.00</span>
          </div>
          <div className="my-1.5 h-px bg-border" />
          <div className="flex justify-between text-sm font-semibold text-foreground">
            <span>Total</span>
            <span className="text-primary">$13,970.00</span>
          </div>
        </div>

        {/* Footer watermark */}
        <div className="mt-5 flex items-center justify-center border-t border-dashed border-border/60 pt-3">
          <span className="text-[10px] tracking-wide text-muted-foreground/60">
            Created with OpenQuotes
          </span>
        </div>
      </div>

      {/* Floating collaborator cursors */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <Cursor
          name="Sarah"
          color={COLORS.sarah}
          anim="presence-cursor-a 13s"
        />
        <Cursor
          name="Marcus"
          color={COLORS.marcus}
          anim="presence-cursor-b 15s"
        />
        <Cursor
          name="Claude"
          color={COLORS.claude}
          anim="presence-cursor-claude 9s"
          mark="spark"
        />
        <Cursor
          name="Codex"
          color={COLORS.codex}
          anim="presence-cursor-codex 11s"
          mark="codex"
        />
      </div>
    </div>
  )
}

function PresenceBar() {
  const members = [
    { name: "Sarah", color: COLORS.sarah, label: "S" },
    { name: "Marcus", color: COLORS.marcus, label: "M" },
    { name: "Claude", color: COLORS.claude, ai: "claude" as const },
    { name: "Codex", color: COLORS.codex, ai: "codex" as const },
  ]
  return (
    <div className="absolute -top-3.5 right-3 z-30 flex items-center gap-2">
      <div className="flex -space-x-2">
        {members.map((m) => (
          <div
            key={m.name}
            title={`${m.name} is editing`}
            className="flex size-6 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white"
            style={{ backgroundColor: m.color }}
          >
            {m.ai === "claude" ? (
              <SparkIcon />
            ) : m.ai === "codex" ? (
              <span className="font-mono text-[8px] leading-none tracking-tight">
                {">_"}
              </span>
            ) : (
              m.label
            )}
          </div>
        ))}
      </div>
      <span className="flex items-center gap-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-medium text-muted-foreground shadow-sm ring-1 ring-border/60 backdrop-blur">
        <span
          className="presence-pulse inline-block size-1.5 rounded-full"
          style={
            {
              backgroundColor: COLORS.codex,
              "--presence-c": COLORS.codex,
            } as React.CSSProperties
          }
        />
        4 editing
      </span>
    </div>
  )
}

function Cursor({
  name,
  color,
  anim,
  mark = "user",
}: {
  name: string
  color: string
  anim: string
  mark?: "user" | "spark" | "codex"
}) {
  return (
    <div
      className="presence-cursor absolute top-0 left-0"
      style={{
        animationName: anim.split(" ")[0],
        animationDuration: anim.split(" ")[1],
      }}
    >
      <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
        <path
          d="M5.65 12.37H5.46l-.14.13L.5 16.88V1.2l11.28 11.17H5.65Z"
          fill={color}
          stroke="white"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="absolute top-3.5 left-3.5 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] leading-none font-semibold whitespace-nowrap text-white shadow-sm ring-1 ring-white/25"
        style={{ backgroundColor: color }}
      >
        <AgentMark mark={mark} />
        {name}
      </span>
    </div>
  )
}

function AgentMark({ mark }: { mark: "user" | "spark" | "codex" }) {
  if (mark === "spark") return <SparkIcon className="size-2.5" />
  if (mark === "codex")
    return (
      <span className="font-mono text-[9px] leading-none tracking-tight">
        {">_"}
      </span>
    )
  return null
}

function SparkIcon({ className = "size-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className}>
      <path d="M8 1.2 9.45 6.55 14.8 8l-5.35 1.45L8 14.8l-1.45-5.35L1.2 8l5.35-1.45L8 1.2Z" />
    </svg>
  )
}

function LineItem({
  title,
  subtitle,
  amount,
  editingBy,
  editingColor,
  editingCaret = false,
}: {
  title: string
  subtitle: string
  amount: string
  editingBy?: string
  editingColor?: string
  editingCaret?: boolean
}) {
  const selected = Boolean(editingBy && editingColor)
  return (
    <div className="relative">
      {selected && (
        <>
          <div
            className="presence-select-ring pointer-events-none absolute -inset-x-2 -inset-y-1 rounded-md"
            style={{ "--presence-c": editingColor } as React.CSSProperties}
          />
          <span
            className="absolute -top-2.5 -left-2 z-10 flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] leading-none font-semibold whitespace-nowrap text-white shadow-sm"
            style={{ backgroundColor: editingColor }}
          >
            <SparkIcon className="size-2.5" />
            {editingBy}
          </span>
        </>
      )}
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[12px] font-medium text-foreground">{title}</p>
          <p className="text-[10px] text-muted-foreground">{subtitle}</p>
        </div>
        <span className="text-[12px] font-medium text-foreground tabular-nums">
          {amount}
          {editingCaret && (
            <span
              className="presence-caret ml-px inline-block h-3 w-px translate-y-0.5 align-middle"
              style={{ backgroundColor: editingColor }}
            />
          )}
        </span>
      </div>
    </div>
  )
}
