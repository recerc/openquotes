import type { QuoteState } from "./types"

export const QUOTE_STORE_URL = import.meta.env.PUBLIC_QUOTE_STORE_URL ?? ""

export type RemoteQuote = {
  id: string
  json: QuoteState
  createdBy: string
  version: number
  createdAt: string
  updatedAt: string
}

type RemoteQuoteResponse = {
  quote: RemoteQuote
}

type RemoteQuoteEvent =
  | {
      type: "quote.subscribed"
      id: string
      version: number
    }
  | {
      type: "quote.updated"
      id: string
      version: number
      updatedAt: string
      json: QuoteState
      clientId?: string
    }
  | {
      type: "quote.deleted"
      id: string
      version: number
      deletedAt: string
      clientId?: string
    }

export async function createRemoteQuote(
  quote: QuoteState,
  clientId: string,
  signal?: AbortSignal
) {
  const response = await fetch(getQuoteStoreUrl("/quotes"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ json: quote, clientId }),
    signal,
  })

  return parseRemoteQuoteResponse(response)
}

export async function updateRemoteQuote(
  id: string,
  quote: QuoteState,
  clientId: string,
  signal?: AbortSignal
) {
  const response = await fetch(getQuoteStoreUrl(`/quotes/${id}`), {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ json: quote, clientId }),
    signal,
  })

  return parseRemoteQuoteResponse(response)
}

export async function getRemoteQuote(id: string, signal?: AbortSignal) {
  const response = await fetch(getQuoteStoreUrl(`/quotes/${id}`), { signal })

  return parseRemoteQuoteResponse(response)
}

export function openRemoteQuoteSubscription(id: string, clientId: string) {
  const url = new URL(
    getQuoteStoreUrl(`/quotes/${id}/subscribe`),
    window.location.origin
  )

  url.protocol = url.protocol === "https:" ? "wss:" : "ws:"
  url.searchParams.set("clientId", clientId)

  return new WebSocket(url)
}

export function getRemoteQuotePdfUrl(id: string) {
  return getQuoteStoreUrl(`/quotes/${id}/pdf`)
}

function getQuoteStoreUrl(path: string) {
  return `${QUOTE_STORE_URL}${path}`
}

export function parseRemoteQuoteEvent(data: MessageEvent["data"]) {
  if (typeof data !== "string") return null

  try {
    const parsed = JSON.parse(data) as Partial<RemoteQuoteEvent>

    if (
      parsed.type === "quote.subscribed" &&
      typeof parsed.id === "string" &&
      typeof parsed.version === "number"
    ) {
      return parsed as RemoteQuoteEvent
    }

    if (
      parsed.type === "quote.updated" &&
      typeof parsed.id === "string" &&
      typeof parsed.version === "number" &&
      typeof parsed.updatedAt === "string" &&
      parsed.json
    ) {
      return parsed as RemoteQuoteEvent
    }

    if (
      parsed.type === "quote.deleted" &&
      typeof parsed.id === "string" &&
      typeof parsed.version === "number" &&
      typeof parsed.deletedAt === "string"
    ) {
      return parsed as RemoteQuoteEvent
    }

    return null
  } catch {
    return null
  }
}

async function parseRemoteQuoteResponse(response: Response) {
  if (!response.ok) {
    throw new Error(`Quote persistence request failed: ${response.status}`)
  }

  const payload = (await response.json()) as RemoteQuoteResponse
  return payload.quote
}
