# Public Quote Generator Plan

## Summary

Build a no-login public quote generator at `/[locale]/quote-generator` with a marketing-style first screen and an embedded quote builder. Visitors can create, preview, save, share, and download quote PDFs for up to 7 days.

The tool stores anonymous quote data, seller/user data, customer data, compressed uploaded images, template settings, and lightweight quote history in the browser plus server-side temporary storage. Full Recerc remains the upgrade path for product catalogs, persistent history, team accounts, MCP, integrations, and long-term storage.

## Key Changes

### Temporary Public Quote Storage

- Add a new public quote module separate from workspace sales orders.
- Add dedicated temporary tables:
  - `public_quotes`: id, public token, locale, currency, seller data, customer data, quote fields, line items, taxes, discounts, notes, template config, AI metadata, `expiresAt`, timestamps.
  - `public_quote_assets`: quote id, compressed storage key, mime type, dimensions, size, usage type, `expiresAt`.
- Avoid reusing `orders`, `customers`, or workspace tables so anonymous public quotes do not pollute real Recerc data.

### Public Routes and APIs

- `/[locale]/quote-generator`: marketing page plus quote builder entrypoint.
- `/quote-generator/q/[token]`: resumable editor/preview for a public quote.
- `/quote-generator/q/[token]/view`: public read-only share page.
- `/api/public/quote-generator/quotes`: create/update/read temporary quote.
- `/api/public/quote-generator/quotes/[token]/pdf`: render inline/download PDF.
- `/api/public/quote-generator/uploads`: upload image, compress server-side, return asset id.
- `/api/public/quote-generator/ai`: generate quote draft, improve descriptions, summarize scope, translate labels, and suggest terms.

### Quote Builder Capabilities

- Seller/user data: name, company, logo, email, phone, website, address, tax id.
- Customer data: company/person, contact, email, phone, billing/shipping address, tax id.
- Quote data: quote number, issue date, expiry date, currency, payment terms, delivery terms, validity notes, internal optional reference.
- Line items: title, description, quantity, unit, unit price, discount, tax category/rate, image, optional section headers.
- Totals: subtotal, item discounts, quote-level discount, shipping/fees, tax breakdown, grand total, rounding option.
- History: last 10 anonymous quotes in localStorage, backed by server tokens while unexpired.

### PDF Rendering

- Reuse the existing React PDF rendering approach from the authenticated sales PDF stack where practical.
- Introduce a public quote renderer that consumes the new public quote DTO directly.
- Ship at least 3 templates at launch:
  - Clean professional.
  - Visual/product-heavy.
  - Formal letterhead.
- Template options:
  - Page size A4/Letter.
  - Logo on/off.
  - Image size.
  - Tax display.
  - Currency code/symbol.
  - Page numbers.
  - Accent color.
  - Notes/terms section.
  - Signature block.
- Generated PDFs include a small "Created with Recerc" footer and upgrade CTA unless the user creates a Recerc account.

### Images and Storage

- Accept jpg, png, webp, and heic where supported.
- Reject large or unsafe file types.
- Compress all uploaded pictures to WebP/AVIF display derivatives.
- Cap dimensions, strip metadata, and store only compressed public-quote assets.
- Use 7-day `expiresAt` on quote rows and assets.
- Add an hourly or daily cleanup task to delete expired rows and object-storage keys.
- Enforce launch limits:
  - Max 25 line items.
  - Max 8 images per quote.
  - Max compressed asset size around 300 KB.
  - Max 20 saved public quotes per browser.

### Multilingual Support

- Extend current locale support beyond `en` and `es` for this public tool with a locale registry and fallback strategy.
- Launch with UI copy for `en`, `es`, `pt`, and `fr`.
- Allow PDF language selection separately from browser language.
- Use `Intl.NumberFormat`, `Intl.DateTimeFormat`, and ISO currency codes for formatting.
- AI translation can localize quote item descriptions and notes, but core UI strings must be checked-in translations.

### AI Flow

- Free public AI can create a quote draft from a prompt like "website redesign for a bakery" or "20 office chairs and delivery".
- AI output must be structured:
  - Seller/customer placeholders.
  - Line items.
  - Tax assumptions.
  - Notes.
  - Terms.
- Show editable assumptions before saving or rendering.
- Do not silently invent legal tax rules.
- Add rate limits by IP/session.
- Require CAPTCHA or lightweight abuse protection after repeated generations.

### MCP and Account Upgrade

- Public anonymous mode does not expose MCP.
- Add a "Use with MCP" CTA that requires Recerc login and routes to the authenticated MCP/API-key setup.
- After login, offer to import a public quote into a real workspace order, preserving:
  - Customer data.
  - Seller data.
  - Items.
  - Notes.
  - Template choice.
  - Compressed images when possible.
- Full account unlocks:
  - Product catalog.
  - Customer history.
  - Workspace templates.
  - Persistent PDF links.
  - Integrations.
  - Approvals.
  - MCP tools.
  - Team collaboration.

## Marketing Page

- Position the page as "Free online quote generator" first, with Recerc branding as the upgrade path.
- First viewport includes the generator itself or a live quote preview, not only marketing copy.
- Page sections:
  - Hero with live editable quote preview and "Create PDF" CTA.
  - Template gallery.
  - AI quote generation demo.
  - Taxes, discounts, images, and multilingual PDF features.
  - "Free for 7 days" retention explanation.
  - Upgrade comparison: free generator vs full Recerc.
  - MCP/integrations callout requiring login.
- SEO metadata targets:
  - "free quote generator"
  - "quotation PDF generator"
  - "online estimate generator"
  - Spanish, Portuguese, and French equivalents.

## Test Plan

### Unit Tests

- Public quote DTO validation.
- Totals and tax calculations.
- Expiry logic.
- Locale fallback.
- Currency and date formatting.
- Image upload validation and compression output constraints.
- AI structured-output schema parsing and invalid-output handling.
- Cleanup task deletes only expired public quote records and assets.

### Integration Tests

- Create quote, update quote, reload by token, render PDF, download PDF.
- Expired quote returns gone/not found and cannot render PDF.
- Anonymous history lists only local unexpired quotes.
- Login import creates a real workspace quote without requiring a product catalog.

### Browser Checks

- Desktop and mobile quote builder usability.
- PDF preview opens from the marketing page.
- Template switching updates preview without losing data.
- Non-`en`/`es` locale routes render translated UI and localized PDF formatting.

## Assumptions

- Public quote storage is temporary and separate from real workspace sales data.
- Anonymous public quote links are token-protected but not account-private; anyone with the link can view until expiry.
- The first implementation supports manual line items only, not a product catalog.
- Taxes are configurable by the user; the app can suggest common rates but does not claim tax/legal correctness.
- MCP always requires Recerc authentication.
- Database migrations and new cleanup jobs are required for implementation, but should only be run when the implementation task explicitly approves migration work.
