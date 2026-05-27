> This project is very early. Expect bugs.

# OpenQuotes

OpenQuotes is an open-source quote generator for freelancers, agencies, and small businesses. It lets you create professional quotes, customize line items, taxes, discounts, colors, and templates, then share a live link or export a PDF.

## About

OpenQuotes is a lightweight quoting app with a browser editor, hosted quote storage, PDF rendering, and agent-facing surfaces through a REST API and MCP endpoint.

## Built With

- [Astro](https://astro.build/)
- [React](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Cloudflare Workers](https://workers.cloudflare.com/) and [Durable Objects](https://developers.cloudflare.com/durable-objects/)
- [Cloudflare Browser Rendering](https://developers.cloudflare.com/browser-rendering/)
- [Tailwind CSS](https://tailwindcss.com/)
- [shadcn/ui](https://ui.shadcn.com/)
- [Radix UI](https://www.radix-ui.com/)
- [Zustand](https://zustand-demo.pmnd.rs/)

## Getting Started

```sh
pnpm install
pnpm dev
```

The Astro app runs locally by default. Quote persistence and PDF export use the Worker URL configured through:

```sh
PUBLIC_QUOTE_STORE_URL="http://localhost:8787"
```

To run the Worker locally:

```sh
pnpm worker:dev
```

## Scripts

```sh
pnpm dev            # start local Astro development
pnpm build          # build the static app
pnpm preview        # preview the built app
pnpm lint           # run lint checks
pnpm typecheck      # run Astro and TypeScript checks
pnpm worker:dev     # build and run the Cloudflare Worker locally
pnpm worker:deploy  # build and deploy the Cloudflare Worker
```

## Project

- `src/pages` - Astro routes for the landing page and quote editor
- `src/components/landing` - landing page components
- `src/components/quote` - quote editor and preview UI
- `src/lib/quote` - quote state, persistence, layout, and PDF helpers
- `src/i18n` - English and Spanish product copy
- `worker/src` - Cloudflare Worker, Durable Object storage, PDF export, REST API, and MCP endpoint
- `public` - static public assets

## Env Vars

| Name                     | Description                                               |
| ------------------------ | --------------------------------------------------------- |
| `PUBLIC_QUOTE_STORE_URL` | Browser-facing base URL for quote storage, sharing, PDFs, and MCP. |
| `CLOUDFLARE_ACCOUNT_ID`  | Cloudflare account id, read by Wrangler from local/CI env. |
| `CLOUDFLARE_API_TOKEN`   | Cloudflare API token for CI deploys. Keep it in a secret store. |

Do not put account ids, API tokens, custom routes, or deployment-specific
secrets in `wrangler.jsonc`. Use shell/CI environment variables for Wrangler
credentials, `.dev.vars` for local-only Worker secrets, and `wrangler secret put
NAME` for production Worker secrets.

## API

The Worker exposes the main quote surfaces:

```txt
POST   /quotes
GET    /quotes/:id
PUT    /quotes/:id
DELETE /quotes/:id
GET    /quotes/:id/subscribe
GET    /quotes/:id/pdf
GET    /mcp
POST   /mcp
```
