import { DurableObject } from "cloudflare:workers"
import puppeteer from "@cloudflare/puppeteer"

type Env = {
  ASSETS: Fetcher
  BROWSER: Fetcher
  QUOTE_STORE: DurableObjectNamespace<QuoteStore>
}

type QuoteRow = {
  id: string
  jsonText: string
  createdBy: string
  version: number
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

type PublicQuote = {
  id: string
  json: unknown
  createdBy: string
  version: number
  createdAt: string
  updatedAt: string
}

type QuoteWriteBody = {
  clientId?: string
  json?: unknown
  privateMeta?: unknown
}

type QuotePdfData = {
  company: Record<string, unknown>
  customer: Record<string, unknown>
  items: Array<Record<string, unknown>>
  notes: string
  quoteNumber: string
  issueDate: string
  expiryDate: string
  currencyCode: string
  accentColor: string
}

type RateLimitBucket = "read" | "write" | "pdf" | "mcp"

const GLOBAL_OBJECT_NAME = "global"
const QUOTE_TAG_PREFIX = "quote:"
const MCP_PROTOCOL_VERSION = "2025-06-18"
const MCP_TOOL_SCHEMA_VERSION = "2026-05-24.quote-tools"
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMITS: Record<RateLimitBucket, number> = {
  read: 180,
  write: 30,
  pdf: 10,
  mcp: 60,
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const segments = url.pathname.split("/").filter(Boolean)

    if (
      request.method === "OPTIONS" &&
      (segments[0] === "quotes" || segments[0] === "mcp")
    ) {
      return new Response(null, {
        status: 204,
        headers: segments[0] === "mcp" ? mcpCorsHeaders() : corsHeaders(),
      })
    }

    if (segments[0] !== "quotes" && segments[0] !== "mcp") {
      return serveFrontend(request, env)
    }

    const objectId = env.QUOTE_STORE.idFromName(GLOBAL_OBJECT_NAME)
    const object = env.QUOTE_STORE.get(objectId)

    if (
      segments.length === 3 &&
      segments[0] === "quotes" &&
      segments[2] === "pdf"
    ) {
      if (request.method !== "GET") {
        return methodNotAllowed(["GET"])
      }

      const rateLimitResponse = await object.fetch(
        new Request(new URL("/rate-limit/pdf", request.url), {
          method: "POST",
          headers: request.headers,
        })
      )
      if (!rateLimitResponse.ok) {
        return rateLimitResponse
      }

      return renderQuotePdfResponse(segments[1]!, request, env, object)
    }

    return object.fetch(request)
  },
} satisfies ExportedHandler<Env>

export class QuoteStore extends DurableObject<Env> {
  private readonly sql: SqlStorage

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.sql = ctx.storage.sql

    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS quotes (
        id TEXT PRIMARY KEY,
        json TEXT NOT NULL,
        private_meta_json TEXT NOT NULL DEFAULT '{}',
        created_by TEXT NOT NULL DEFAULT '',
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
    `)

    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        window_start INTEGER NOT NULL,
        count INTEGER NOT NULL
      );
    `)
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const segments = url.pathname.split("/").filter(Boolean)

    if (
      segments.length === 2 &&
      segments[0] === "rate-limit" &&
      request.method === "POST" &&
      isRateLimitBucket(segments[1])
    ) {
      const rateLimitResponse = this.consumeRateLimit(request, segments[1])
      return rateLimitResponse ?? new Response(null, { status: 204 })
    }

    if (segments.length === 1 && segments[0] === "quotes") {
      if (request.method === "POST") {
        const rateLimitResponse = this.consumeRateLimit(request, "write")
        if (rateLimitResponse) return rateLimitResponse

        return this.createQuote(request)
      }

      return methodNotAllowed(["POST"])
    }

    if (segments.length === 2 && segments[0] === "quotes") {
      const quoteId = segments[1]!

      if (request.method === "GET") {
        const rateLimitResponse = this.consumeRateLimit(request, "read")
        if (rateLimitResponse) return rateLimitResponse

        return this.getQuote(quoteId)
      }

      if (request.method === "PUT") {
        const rateLimitResponse = this.consumeRateLimit(request, "write")
        if (rateLimitResponse) return rateLimitResponse

        return this.updateQuote(quoteId, request)
      }

      if (request.method === "DELETE") {
        const rateLimitResponse = this.consumeRateLimit(request, "write")
        if (rateLimitResponse) return rateLimitResponse

        return this.deleteQuote(quoteId, request)
      }

      return methodNotAllowed(["GET", "PUT", "DELETE"])
    }

    if (
      segments.length === 3 &&
      segments[0] === "quotes" &&
      segments[2] === "subscribe"
    ) {
      if (request.method !== "GET") {
        return methodNotAllowed(["GET"])
      }

      return this.subscribeToQuote(segments[1]!, request)
    }

    if (segments.length === 1 && segments[0] === "mcp") {
      return this.handleMcp(request)
    }

    return jsonResponse({ error: "not_found" }, 404)
  }

  webSocketMessage(ws: WebSocket, message: ArrayBuffer | string): void {
    if (message === "ping") {
      ws.send("pong")
    }
  }

  webSocketClose(): void {
    // Hibernating WebSockets are tracked by the runtime; no in-memory cleanup is needed.
  }

  webSocketError(): void {
    // Nothing to clean up for this MVP.
  }

  private async createQuote(request: Request): Promise<Response> {
    const body = await parseWriteBody(request)
    if (body instanceof Response) return body

    const id = generateQuoteId()
    const now = new Date().toISOString()
    const jsonText = JSON.stringify(body.json)
    const privateMetaText = JSON.stringify(body.privateMeta ?? {})
    const clientId = body.clientId ?? ""

    this.sql.exec(
      `
        INSERT INTO quotes (
          id,
          json,
          private_meta_json,
          created_by,
          version,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, 1, ?, ?)
      `,
      id,
      jsonText,
      privateMetaText,
      clientId,
      now,
      now
    )

    return jsonResponse(
      {
        quote: {
          id,
          json: body.json,
          createdBy: clientId,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      },
      201
    )
  }

  private async handleMcp(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: mcpCorsHeaders() })
    }

    if (request.method === "GET") {
      return new Response(createMcpEndpointDescription(request.url), {
        headers: {
          ...mcpCorsHeaders(),
          "content-type": "text/plain; charset=utf-8",
        },
      })
    }

    if (request.method !== "POST") {
      return methodNotAllowed(["GET", "POST", "OPTIONS"])
    }

    const rateLimitResponse = this.consumeRateLimit(request, "mcp")
    if (rateLimitResponse) {
      return withHeaders(rateLimitResponse, mcpCorsHeaders())
    }

    let payload: unknown
    try {
      payload = await request.json()
    } catch {
      return jsonResponse(createMcpError(null, -32700, "Invalid JSON."), 400, {
        ...mcpCorsHeaders(),
      })
    }

    const response = Array.isArray(payload)
      ? (
          await Promise.all(
            payload.map((message) => this.handleMcpMessage(message, request))
          )
        ).filter((message) => message !== null)
      : await this.handleMcpMessage(payload, request)

    if (
      response === null ||
      (Array.isArray(response) && response.length === 0)
    ) {
      return new Response(null, { headers: mcpCorsHeaders(), status: 202 })
    }

    return jsonResponse(response, 200, mcpCorsHeaders())
  }

  private async handleMcpMessage(
    message: unknown,
    request: Request
  ): Promise<Record<string, unknown> | null> {
    const mcpRequest = parseMcpRequest(message)

    if (!mcpRequest) {
      return createMcpError(null, -32600, "Invalid MCP request.")
    }

    if (typeof mcpRequest.id === "undefined") {
      return null
    }

    try {
      if (mcpRequest.method === "initialize") {
        return createMcpResult(mcpRequest.id, {
          capabilities: { tools: {} },
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: {
            name: "openquotes-worker",
            version: "0.0.1",
          },
        })
      }

      if (mcpRequest.method === "tools/list") {
        return createMcpResult(mcpRequest.id, { tools: mcpTools })
      }

      if (mcpRequest.method === "tools/call") {
        return createMcpResult(
          mcpRequest.id,
          await this.callMcpTool(mcpRequest.params, request)
        )
      }

      return createMcpError(
        mcpRequest.id,
        -32601,
        `Unsupported MCP method "${mcpRequest.method}".`
      )
    } catch (error) {
      return createMcpError(
        mcpRequest.id,
        -32000,
        error instanceof Error ? error.message : "MCP tool failed."
      )
    }
  }

  private async callMcpTool(params: unknown, request: Request) {
    const call = parseMcpToolCall(params)

    if (!call) {
      throw new Error("Invalid tools/call params.")
    }

    const args = isRecord(call.arguments) ? call.arguments : {}
    const origin = new URL(request.url).origin

    if (call.name === "get_guide") {
      return asMcpJson({
        instructions:
          "Use create_quote to persist a quote, then share quote.shareUrl with the customer. Use get_quote before modifying an existing quote, update_quote to save changes, and get_share_links when you only need public links.",
        quoteShape:
          "Quote JSON should match the OpenQuote app: company, customer, items, quoteNumber, issueDate, expiryDate, currencyCode, notes, and appearance.",
        toolSchemaVersion: MCP_TOOL_SCHEMA_VERSION,
      })
    }

    if (call.name === "create_quote") {
      const quoteJson = readRequiredProperty(args, "quote")
      const clientId = readOptionalString(args, "clientId") ?? "openquotes-mcp"
      const privateMeta = readOptionalRecord(args, "privateMeta")
      const response = await this.createQuote(
        new Request(new URL("/quotes", request.url), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            clientId,
            json: quoteJson,
            privateMeta,
          }),
        })
      )
      const payload = (await response.json()) as { quote?: PublicQuote }

      if (!response.ok || !payload.quote) {
        throw new Error("Could not create quote.")
      }

      return asMcpJson(withShareLinks(payload.quote, origin))
    }

    if (call.name === "get_quote") {
      const id = readRequiredString(args, "id")
      const quote = this.findPublicQuote(id)

      if (!quote) {
        throw new Error(`Quote "${id}" was not found.`)
      }

      return asMcpJson(withShareLinks(quote, origin))
    }

    if (call.name === "update_quote") {
      const id = readRequiredString(args, "id")
      const quoteJson = readRequiredProperty(args, "quote")
      const clientId = readOptionalString(args, "clientId") ?? "openquotes-mcp"
      const privateMeta = readOptionalRecord(args, "privateMeta")
      const response = await this.updateQuote(
        id,
        new Request(new URL(`/quotes/${encodeURIComponent(id)}`, request.url), {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            clientId,
            json: quoteJson,
            privateMeta,
          }),
        })
      )
      const payload = (await response.json()) as { quote?: PublicQuote }

      if (!response.ok || !payload.quote) {
        throw new Error(`Could not update quote "${id}".`)
      }

      return asMcpJson(withShareLinks(payload.quote, origin))
    }

    if (call.name === "get_share_links") {
      const id = readRequiredString(args, "id")
      const quote = this.findPublicQuote(id)

      if (!quote) {
        throw new Error(`Quote "${id}" was not found.`)
      }

      return asMcpJson(createShareLinks(id, origin))
    }

    throw new Error(`Unsupported MCP tool "${call.name}".`)
  }

  private getQuote(id: string): Response {
    const quote = this.findPublicQuote(id)
    if (!quote) {
      return jsonResponse({ error: "quote_not_found" }, 404)
    }

    return jsonResponse({ quote })
  }

  private async updateQuote(id: string, request: Request): Promise<Response> {
    const body = await parseWriteBody(request)
    if (body instanceof Response) return body

    const existing = this.findQuoteRow(id)
    if (!existing) {
      return jsonResponse({ error: "quote_not_found" }, 404)
    }

    const now = new Date().toISOString()
    const nextVersion = existing.version + 1
    const jsonText = JSON.stringify(body.json)

    if (body.privateMeta === undefined) {
      this.sql.exec(
        `
          UPDATE quotes
          SET json = ?, version = ?, updated_at = ?
          WHERE id = ? AND deleted_at IS NULL
        `,
        jsonText,
        nextVersion,
        now,
        id
      )
    } else {
      this.sql.exec(
        `
          UPDATE quotes
          SET json = ?, private_meta_json = ?, version = ?, updated_at = ?
          WHERE id = ? AND deleted_at IS NULL
        `,
        jsonText,
        JSON.stringify(body.privateMeta),
        nextVersion,
        now,
        id
      )
    }

    const quote: PublicQuote = {
      id,
      json: body.json,
      createdBy: existing.createdBy,
      version: nextVersion,
      createdAt: existing.createdAt,
      updatedAt: now,
    }

    this.broadcastToQuote(id, {
      clientId: body.clientId,
      type: "quote.updated",
      id,
      version: nextVersion,
      updatedAt: now,
      json: body.json,
    })

    return jsonResponse({ quote })
  }

  private deleteQuote(id: string, request: Request): Response {
    const existing = this.findQuoteRow(id)
    if (!existing) {
      return jsonResponse({ error: "quote_not_found" }, 404)
    }

    const now = new Date().toISOString()
    const nextVersion = existing.version + 1

    this.sql.exec(
      `
        UPDATE quotes
        SET deleted_at = ?, version = ?, updated_at = ?
        WHERE id = ? AND deleted_at IS NULL
      `,
      now,
      nextVersion,
      now,
      id
    )

    this.broadcastToQuote(id, {
      clientId: new URL(request.url).searchParams.get("clientId") ?? undefined,
      type: "quote.deleted",
      id,
      version: nextVersion,
      deletedAt: now,
    })

    return jsonResponse({
      quote: {
        id,
        version: nextVersion,
        deletedAt: now,
      },
    })
  }

  private subscribeToQuote(id: string, request: Request): Response {
    if (request.headers.get("Upgrade") !== "websocket") {
      return jsonResponse({ error: "expected_websocket" }, 400)
    }

    const url = new URL(request.url)
    const quote = this.findQuoteRow(id)
    if (!quote) {
      return jsonResponse({ error: "quote_not_found" }, 404)
    }

    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket]

    server.serializeAttachment({ quoteId: id })
    this.ctx.acceptWebSocket(server, [quoteTag(id)])
    server.send(
      JSON.stringify({
        clientId: url.searchParams.get("clientId") ?? undefined,
        type: "quote.subscribed",
        id,
        version: quote.version,
      })
    )

    return new Response(null, {
      status: 101,
      webSocket: client,
    })
  }

  private findPublicQuote(id: string): PublicQuote | null {
    const row = this.findQuoteRow(id)
    if (!row) return null

    return {
      id: row.id,
      json: JSON.parse(row.jsonText),
      createdBy: row.createdBy,
      version: row.version,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }

  private findQuoteRow(id: string): QuoteRow | null {
    const rows = this.sql.exec(
      `
        SELECT
          id,
          json AS jsonText,
          created_by AS createdBy,
          version,
          created_at AS createdAt,
          updated_at AS updatedAt,
          deleted_at AS deletedAt
        FROM quotes
        WHERE id = ? AND deleted_at IS NULL
        LIMIT 1
      `,
      id
    )

    for (const row of rows) {
      return row as QuoteRow
    }

    return null
  }

  private broadcastToQuote(id: string, event: Record<string, unknown>): void {
    const payload = JSON.stringify(event)

    for (const socket of this.ctx.getWebSockets(quoteTag(id))) {
      try {
        socket.send(payload)
      } catch {
        socket.close(1011, "Failed to deliver quote event")
      }
    }
  }

  private consumeRateLimit(
    request: Request,
    bucket: RateLimitBucket
  ): Response | null {
    const ip = getClientIp(request)
    const key = `${bucket}:${ip}`
    const now = Date.now()
    const windowStart = now - (now % RATE_LIMIT_WINDOW_MS)
    const maxRequests = RATE_LIMITS[bucket]
    const staleBefore = windowStart - RATE_LIMIT_WINDOW_MS

    this.sql.exec(
      "DELETE FROM rate_limits WHERE key LIKE ? AND window_start < ?",
      `${bucket}:%`,
      staleBefore
    )

    const rows = this.sql.exec(
      "SELECT window_start AS windowStart, count FROM rate_limits WHERE key = ? LIMIT 1",
      key
    )

    for (const row of rows) {
      const current = row as { windowStart: number; count: number }

      if (current.windowStart === windowStart) {
        if (current.count >= maxRequests) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((windowStart + RATE_LIMIT_WINDOW_MS - now) / 1000)
          )

          return jsonResponse(
            {
              error: "rate_limited",
              message: "Too many requests from this IP address.",
              retryAfterSeconds,
            },
            429,
            { "retry-after": String(retryAfterSeconds) }
          )
        }

        this.sql.exec(
          "UPDATE rate_limits SET count = ? WHERE key = ?",
          current.count + 1,
          key
        )
        return null
      }
    }

    this.sql.exec(
      `
        INSERT INTO rate_limits (key, window_start, count)
        VALUES (?, ?, 1)
        ON CONFLICT(key) DO UPDATE SET
          window_start = excluded.window_start,
          count = excluded.count
      `,
      key,
      windowStart
    )

    return null
  }
}

async function parseWriteBody(
  request: Request
): Promise<QuoteWriteBody | Response> {
  let body: unknown

  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: "invalid_json_body" }, 400)
  }

  if (!isRecord(body) || !Object.hasOwn(body, "json")) {
    return jsonResponse({ error: "missing_json" }, 400)
  }

  const candidate = body as QuoteWriteBody
  if (candidate.privateMeta !== undefined && !isRecord(candidate.privateMeta)) {
    return jsonResponse({ error: "invalid_private_meta" }, 400)
  }

  if (
    candidate.clientId !== undefined &&
    typeof candidate.clientId !== "string"
  ) {
    return jsonResponse({ error: "invalid_client_id" }, 400)
  }

  return candidate
}

function generateQuoteId(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)

  return `q_${base64UrlEncode(bytes)}`
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = ""
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }

  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "")
}

function quoteTag(id: string): string {
  return `${QUOTE_TAG_PREFIX}${id}`
}

function getClientIp(request: Request): string {
  const cfConnectingIp = request.headers.get("cf-connecting-ip")?.trim()
  if (cfConnectingIp) return cfConnectingIp

  const forwardedFor = request.headers.get("x-forwarded-for")
  const firstForwardedIp = forwardedFor?.split(",")[0]?.trim()
  if (firstForwardedIp) return firstForwardedIp

  return "local"
}

function isRateLimitBucket(value: string): value is RateLimitBucket {
  return (
    value === "read" || value === "write" || value === "pdf" || value === "mcp"
  )
}

async function renderQuotePdfResponse(
  id: string,
  request: Request,
  env: Env,
  object: DurableObjectStub<QuoteStore>
): Promise<Response> {
  const quoteUrl = new URL(`/quotes/${id}`, request.url)
  const quoteResponse = await object.fetch(
    new Request(quoteUrl, {
      method: "GET",
      headers: request.headers,
    })
  )

  if (!quoteResponse.ok) {
    return quoteResponse
  }

  const payload = (await quoteResponse.json()) as { quote?: { json?: unknown } }
  const pdfData = normalizeQuotePdfData(payload.quote?.json)
  let pdf: Uint8Array

  try {
    pdf = await renderQuotePdf(pdfData, env)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause)

    if (isBrowserRateLimitError(message)) {
      return jsonResponse(
        {
          error: "browser_rendering_rate_limited",
          message: "Cloudflare Browser Rendering is temporarily rate limited.",
        },
        503,
        { "retry-after": "30" }
      )
    }

    throw cause
  }

  const pdfBody = pdf.buffer.slice(
    pdf.byteOffset,
    pdf.byteOffset + pdf.byteLength
  ) as ArrayBuffer
  const filename = sanitizePdfFilename(pdfData.quoteNumber || id)

  return new Response(pdfBody, {
    headers: {
      ...corsHeaders(),
      "content-disposition": `inline; filename="${filename}.pdf"`,
      "content-type": "application/pdf",
    },
  })
}

async function renderQuotePdf(
  quote: QuotePdfData,
  env: Env
): Promise<Uint8Array> {
  const browser = await launchBrowserWithRetry(env)

  try {
    const page = await browser.newPage()
    await page.setContent(renderQuotePdfHtml(quote), {
      waitUntil: "networkidle0",
    })
    await page.emulateMediaType("print")

    return await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    })
  } finally {
    await browser.close()
  }
}

async function launchBrowserWithRetry(env: Env) {
  let lastError: unknown

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await puppeteer.launch(env.BROWSER)
    } catch (cause) {
      lastError = cause
      const message = cause instanceof Error ? cause.message : String(cause)

      if (!isBrowserRateLimitError(message) || attempt === 2) {
        throw cause
      }

      await sleep(500 * (attempt + 1))
    }
  }

  throw lastError
}

function isBrowserRateLimitError(message: string) {
  return message.includes("429") || message.includes("Rate limit exceeded")
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function renderQuotePdfHtml(quote: QuotePdfData): string {
  const totals = computePdfTotals(quote.items)
  const companyAddress = formatAddress(quote.company)
  const customerAddress = formatAddress(quote.customer)
  const seller = [
    getString(quote.company, "sellerName"),
    getString(quote.company, "sellerPhone"),
  ]
    .filter(Boolean)
    .join(" · ")
  const logo = getString(quote.company, "logo")
  const companyName = getString(quote.company, "name") || "Your company"
  const visibleItems =
    quote.items.length > 0 ? quote.items : [emptyPdfPreviewItem()]

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(quote.quoteNumber || "OpenQuotes")}</title>
    <style>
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

      * {
        box-sizing: border-box;
      }

      html,
      body {
        color: #151917;
        font-family: Arial, Helvetica, sans-serif;
        font-size: 13px;
        line-height: 1.45;
        margin: 0;
      }

      header {
        align-items: flex-start;
        border-bottom: 1px solid #d8dfdb;
        display: flex;
        justify-content: space-between;
        padding-bottom: 18px;
      }

      p,
      h1,
      h2 {
        margin: 0;
      }

      .company {
        color: #52605a;
        display: flex;
        gap: 12px;
        max-width: 330px;
      }

      .company-name {
        color: #151917;
        font-size: 16px;
        font-weight: 700;
      }

      .logo {
        height: 42px;
        object-fit: contain;
        width: 86px;
      }

      .logo-fallback {
        align-items: center;
        background: color-mix(in srgb, ${quote.accentColor} 12%, white);
        border: 1px solid color-mix(in srgb, ${quote.accentColor} 42%, white);
        color: ${quote.accentColor};
        display: flex;
        flex: 0 0 auto;
        font-size: 17px;
        font-weight: 800;
        height: 42px;
        justify-content: center;
        width: 58px;
      }

      .title {
        text-align: right;
      }

      .kicker,
      .label,
      .notes h2 {
        color: ${quote.accentColor};
        font-size: 10.5px;
        font-weight: 800;
        margin: 0 0 4px;
        text-transform: uppercase;
      }

      .title h1 {
        color: #101412;
        font-size: 30px;
        line-height: 1;
      }

      .info {
        border-bottom: 1px solid #e6ebe8;
        display: grid;
        gap: 12px 18px;
        grid-template-columns: repeat(4, 1fr);
        padding: 18px 0 15px;
      }

      .info-value {
        color: #202622;
        font-size: 13px;
        font-weight: 600;
        overflow-wrap: anywhere;
      }

      .address {
        color: #48544e;
        padding-top: 13px;
      }

      table {
        border-collapse: collapse;
        margin-top: 24px;
        table-layout: fixed;
        width: 100%;
      }

      thead {
        display: table-header-group;
      }

      tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      th {
        background: ${quote.accentColor};
        color: #ffffff;
        font-size: 11px;
        font-weight: 800;
        padding: 8px 9px;
        text-align: right;
        text-transform: uppercase;
      }

      th:first-child {
        text-align: left;
        width: 52%;
      }

      th:nth-child(2) {
        width: 10%;
      }

      th:nth-child(3),
      th:nth-child(4) {
        width: 19%;
      }

      td {
        border-bottom: 1px solid #e6ebe8;
        color: #151917;
        padding: 10px 9px;
        text-align: right;
        vertical-align: top;
      }

      td:first-child {
        text-align: left;
      }

      td strong {
        display: block;
        font-size: 13px;
        font-weight: 800;
      }

      td p {
        color: #68746e;
        font-size: 11.5px;
        margin: 3px 0 0;
      }

      td span,
      td del {
        display: block;
        white-space: nowrap;
      }

      td del {
        color: #77817c;
        font-size: 10.5px;
        margin-top: 2px;
      }

      .totals-wrap {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
      }

      .totals {
        min-width: 230px;
        width: 42%;
      }

      .total-row {
        align-items: center;
        color: #64706a;
        display: flex;
        font-size: 13px;
        justify-content: space-between;
        padding: 3px 0;
      }

      .total-row strong {
        color: #151917;
        font-weight: 700;
        white-space: nowrap;
      }

      .total-row.is-strong {
        color: #151917;
        font-size: 18px;
        font-weight: 800;
      }

      .rule {
        background: #d8dfdb;
        height: 1px;
        margin: 5px 0;
      }

      .notes {
        border-top: 1px solid #e6ebe8;
        break-inside: avoid;
        color: #48544e;
        margin-top: 30px;
        padding-top: 14px;
      }
    </style>
  </head>
  <body>
    <header>
      <div class="company">
        ${
          logo
            ? `<img class="logo" src="${escapeHtml(logo)}" alt="" />`
            : `<div class="logo-fallback">${escapeHtml(companyName.slice(0, 2).toUpperCase())}</div>`
        }
        <div>
          <p class="company-name">${escapeHtml(companyName)}</p>
          ${line(getString(quote.company, "email"))}
          ${line(companyAddress)}
          ${line(seller)}
        </div>
      </div>
      <div class="title">
        <p class="kicker">Quote</p>
        <h1>${escapeHtml(quote.quoteNumber || "Draft")}</h1>
      </div>
    </header>

    <section class="info">
      ${infoCell("Client contact", getString(quote.customer, "name"))}
      ${infoCell("Company", getString(quote.customer, "company"))}
      ${infoCell("Email", getString(quote.customer, "email"))}
      ${infoCell("Tax ID", getString(quote.customer, "taxId"))}
      ${infoCell("Issue date", formatDate(quote.issueDate))}
      ${infoCell("Valid until", formatDate(quote.expiryDate))}
      ${infoCell("Currency", quote.currencyCode)}
    </section>

    ${
      customerAddress
        ? `<section class="address"><p class="label">Billing address</p><p>${escapeHtml(customerAddress)}</p></section>`
        : ""
    }

    <table>
      <thead>
        <tr>
          <th>Item</th>
          <th>Qty</th>
          <th>Price</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        ${visibleItems.map((item) => itemRow(item, quote.currencyCode)).join("")}
      </tbody>
    </table>

    <section class="totals-wrap">
      <div class="totals">
        ${totalRow("Subtotal", formatMoney(totals.subtotal, quote.currencyCode))}
        ${totalRow("Tax", formatMoney(totals.tax, quote.currencyCode))}
        <div class="rule"></div>
        ${totalRow("Total", formatMoney(totals.total, quote.currencyCode), true)}
      </div>
    </section>

    ${
      quote.notes
        ? `<section class="notes"><h2>Additional info</h2><p>${escapeHtml(quote.notes)}</p></section>`
        : ""
    }
  </body>
</html>`
}

function normalizeQuotePdfData(value: unknown): QuotePdfData {
  const quote = isRecord(value) ? value : {}
  const appearance = getRecord(quote, "appearance")

  return {
    company: getRecord(quote, "company"),
    customer: getRecord(quote, "customer"),
    items: getArrayOfRecords(quote, "items"),
    notes: getString(quote, "notes"),
    quoteNumber: getString(quote, "quoteNumber"),
    issueDate: getString(quote, "issueDate"),
    expiryDate: getString(quote, "expiryDate"),
    currencyCode: getString(quote, "currencyCode") || "USD",
    accentColor: getString(appearance, "accentColor") || "#0f766e",
  }
}

function computePdfTotals(items: Array<Record<string, unknown>>) {
  let subtotal = 0
  let tax = 0

  for (const item of items) {
    const itemSubtotal = lineSubtotal(item)

    subtotal += itemSubtotal
    tax += itemSubtotal * (getNumber(item, "taxRate") / 100)
  }

  return {
    subtotal,
    tax,
    total: subtotal + tax,
  }
}

function lineSubtotal(item: Record<string, unknown>) {
  const quantity = getNumber(item, "quantity")
  const unitPrice = getNumber(item, "unitPrice")
  const discountPct = getNumber(item, "discountPct")

  return quantity * unitPrice * (1 - discountPct / 100)
}

function lineOriginalSubtotal(item: Record<string, unknown>) {
  const originalUnitPrice = getNumber(item, "originalUnitPrice")
  const quantity = getNumber(item, "quantity")

  return originalUnitPrice * quantity
}

function itemRow(item: Record<string, unknown>, currencyCode: string) {
  const name = getString(item, "name") || "Untitled item"
  const description = getString(item, "description")
  const unitPrice = getNumber(item, "unitPrice")
  const originalUnitPrice = getNumber(item, "originalUnitPrice")
  const showOriginalPrice =
    originalUnitPrice > 0 && originalUnitPrice !== unitPrice

  return `<tr>
    <td>
      <strong>${escapeHtml(name)}</strong>
      ${description ? `<p>${escapeHtml(description)}</p>` : ""}
    </td>
    <td>${escapeHtml(formatQuantity(getNumber(item, "quantity")))}</td>
    <td>
      <span>${escapeHtml(formatMoney(unitPrice, currencyCode))}</span>
      ${showOriginalPrice ? `<del>${escapeHtml(formatMoney(originalUnitPrice, currencyCode))}</del>` : ""}
    </td>
    <td>
      <span>${escapeHtml(formatMoney(lineSubtotal(item), currencyCode))}</span>
      ${showOriginalPrice ? `<del>${escapeHtml(formatMoney(lineOriginalSubtotal(item), currencyCode))}</del>` : ""}
    </td>
  </tr>`
}

function totalRow(label: string, value: string, strong = false) {
  return `<div class="total-row${strong ? " is-strong" : ""}">
    <span>${escapeHtml(label)}</span>
    <strong>${escapeHtml(value)}</strong>
  </div>`
}

function infoCell(label: string, value: string) {
  if (!value.trim()) return ""

  return `<div>
    <p class="label">${escapeHtml(label)}</p>
    <p class="info-value">${escapeHtml(value)}</p>
  </div>`
}

function line(value: string) {
  return value ? `<p>${escapeHtml(value)}</p>` : ""
}

function formatAddress(value: Record<string, unknown>) {
  return [
    getString(value, "address"),
    getString(value, "city"),
    getString(value, "region"),
    getString(value, "postalCode"),
    getString(value, "country"),
  ]
    .filter(Boolean)
    .join(", ")
}

function formatDate(value: string) {
  if (!value) return ""

  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(`${value}T00:00:00`))
}

function formatMoney(amount: number, currencyCode: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currencyCode,
  }).format(amount)
}

function formatQuantity(value: number) {
  return Number.isInteger(value) ? String(value) : String(value)
}

function emptyPdfPreviewItem(): Record<string, unknown> {
  return {
    name: "Your first item",
    description: "A short description can appear here.",
    quantity: 1,
    unitPrice: 0,
    discountPct: 0,
    taxRate: 0,
  }
}

function getString(record: Record<string, unknown>, key: string) {
  const value = record[key]
  return typeof value === "string" ? value : ""
}

function getNumber(record: Record<string, unknown>, key: string) {
  const value = record[key]
  return typeof value === "number" && Number.isFinite(value) ? value : 0
}

function getRecord(record: Record<string, unknown>, key: string) {
  const value = record[key]
  return isRecord(value) ? value : {}
}

function getArrayOfRecords(record: Record<string, unknown>, key: string) {
  const value = record[key]
  return Array.isArray(value) ? value.filter(isRecord) : []
}

function sanitizePdfFilename(value: string) {
  return (
    value.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "") || "quote"
  )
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

async function serveFrontend(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)

  if (url.pathname.startsWith("/quote/") && url.pathname !== "/quote/new") {
    return env.ASSETS.fetch(rewritePathname(request, "/quote/"))
  }

  return env.ASSETS.fetch(request)
}

function rewritePathname(request: Request, pathname: string): Request {
  const url = new URL(request.url)
  url.pathname = pathname

  return new Request(url, request)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

type McpRequest = {
  id?: string | number
  method: string
  params?: unknown
}

type McpToolName =
  | "get_guide"
  | "create_quote"
  | "get_quote"
  | "update_quote"
  | "get_share_links"

type McpToolCall = {
  name: McpToolName
  arguments?: unknown
}

const mcpTools = [
  createMcpToolDefinition(
    "get_guide",
    "Return workflow guidance for creating, updating, and sharing OpenQuote quotes through MCP.",
    {
      additionalProperties: false,
      properties: {},
      type: "object",
    }
  ),
  createMcpToolDefinition(
    "create_quote",
    "Create and persist a quote. Returns the quote plus public share and PDF URLs.",
    {
      additionalProperties: false,
      properties: {
        clientId: { type: "string" },
        privateMeta: { additionalProperties: true, type: "object" },
        quote: {
          additionalProperties: true,
          description:
            "Quote JSON matching the OpenQuote app shape: company, customer, items, quoteNumber, issueDate, expiryDate, currencyCode, notes, and appearance.",
          type: "object",
        },
      },
      required: ["quote"],
      type: "object",
    }
  ),
  createMcpToolDefinition(
    "get_quote",
    "Fetch an existing quote by id and return its current JSON plus public share links.",
    {
      additionalProperties: false,
      properties: {
        id: { type: "string" },
      },
      required: ["id"],
      type: "object",
    }
  ),
  createMcpToolDefinition(
    "update_quote",
    "Replace an existing quote JSON and return the updated quote plus public share links.",
    {
      additionalProperties: false,
      properties: {
        clientId: { type: "string" },
        id: { type: "string" },
        privateMeta: { additionalProperties: true, type: "object" },
        quote: { additionalProperties: true, type: "object" },
      },
      required: ["id", "quote"],
      type: "object",
    }
  ),
  createMcpToolDefinition(
    "get_share_links",
    "Return the public quote URL and PDF URL for an existing quote.",
    {
      additionalProperties: false,
      properties: {
        id: { type: "string" },
      },
      required: ["id"],
      type: "object",
    }
  ),
] as const

function createMcpEndpointDescription(endpoint: string) {
  return [
    "OpenQuote exposes a remote MCP server for creating and sharing quotes.",
    "",
    `MCP endpoint: ${endpoint}`,
    "",
    "Fast flow:",
    '1. POST JSON-RPC "initialize" to this endpoint.',
    '2. Call "tools/list" and inspect the quote tools.',
    '3. Call "create_quote" with quote JSON to persist a quote.',
    '4. Share the returned "shareUrl" with the customer or "pdfUrl" for a PDF.',
  ].join("\n")
}

function createMcpToolDefinition(
  name: McpToolName,
  description: string,
  inputSchema: Record<string, unknown>
) {
  return { description, inputSchema, name }
}

function parseMcpRequest(message: unknown): McpRequest | null {
  if (!isRecord(message)) return null
  if (message.jsonrpc !== undefined && message.jsonrpc !== "2.0") return null
  if (typeof message.method !== "string" || !message.method) return null
  if (
    message.id !== undefined &&
    typeof message.id !== "string" &&
    typeof message.id !== "number"
  ) {
    return null
  }

  return {
    id: message.id,
    method: message.method,
    params: message.params,
  }
}

function parseMcpToolCall(params: unknown): McpToolCall | null {
  if (!isRecord(params)) return null
  if (!isMcpToolName(params.name)) return null

  return {
    name: params.name,
    arguments: params.arguments,
  }
}

function isMcpToolName(value: unknown): value is McpToolName {
  return (
    value === "get_guide" ||
    value === "create_quote" ||
    value === "get_quote" ||
    value === "update_quote" ||
    value === "get_share_links"
  )
}

function createMcpResult(id: string | number, result: unknown) {
  return {
    id,
    jsonrpc: "2.0",
    result,
  }
}

function createMcpError(
  id: string | number | null,
  code: number,
  message: string
) {
  return {
    error: {
      code,
      message,
    },
    id,
    jsonrpc: "2.0",
  }
}

function asMcpJson(value: unknown) {
  return {
    content: [
      {
        text: JSON.stringify(value, null, 2),
        type: "text",
      },
    ],
  }
}

function withShareLinks(quote: PublicQuote, origin: string) {
  return {
    quote,
    ...createShareLinks(quote.id, origin),
  }
}

function createShareLinks(id: string, origin: string) {
  return {
    id,
    pdfUrl: new URL(`/quotes/${encodeURIComponent(id)}/pdf`, origin).toString(),
    shareUrl: new URL(`/quote/${encodeURIComponent(id)}`, origin).toString(),
  }
}

function readRequiredProperty(
  record: Record<string, unknown>,
  key: string
): unknown {
  if (!Object.hasOwn(record, key)) {
    throw new Error(`Missing required argument "${key}".`)
  }

  return record[key]
}

function readRequiredString(
  record: Record<string, unknown>,
  key: string
): string {
  const value = readRequiredProperty(record, key)

  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Argument "${key}" must be a non-empty string.`)
  }

  return value
}

function readOptionalString(
  record: Record<string, unknown>,
  key: string
): string | undefined {
  const value = record[key]
  if (value === undefined) return undefined

  if (typeof value !== "string") {
    throw new Error(`Argument "${key}" must be a string.`)
  }

  return value
}

function readOptionalRecord(
  record: Record<string, unknown>,
  key: string
): Record<string, unknown> | undefined {
  const value = record[key]
  if (value === undefined) return undefined

  if (!isRecord(value)) {
    throw new Error(`Argument "${key}" must be an object.`)
  }

  return value
}

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(),
      ...headers,
      "content-type": "application/json; charset=utf-8",
    },
  })
}

function methodNotAllowed(allowedMethods: string[]): Response {
  return new Response(JSON.stringify({ error: "method_not_allowed" }), {
    status: 405,
    headers: {
      ...corsHeaders(),
      allow: allowedMethods.join(", "),
      "content-type": "application/json; charset=utf-8",
    },
  })
}

function withHeaders(
  response: Response,
  headers: Record<string, string>
): Response {
  const nextHeaders = new Headers(response.headers)
  for (const [key, value] of Object.entries(headers)) {
    nextHeaders.set(key, value)
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  })
}

function corsHeaders(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
    "access-control-allow-headers": "content-type",
  }
}

function mcpCorsHeaders(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers":
      "content-type, accept, mcp-protocol-version, mcp-session-id",
  }
}
