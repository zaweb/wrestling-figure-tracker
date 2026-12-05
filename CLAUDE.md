# CLAUDE.md

Wrestling Figure Tracker: a React PWA and an Express API that price wrestling action figures from eBay listings, track daily price history, manage a personal collection, and identify and grade figures from photos with Claude.

## Read first

- [docs/prd.md](docs/prd.md) — what the product does and should do. Requirements have IDs (A1, W6, P7, …); "build W6" means that row.
- [docs/architecture.md](docs/architecture.md) — modules, routes, data model, env vars. Written Nov 21, 2026, so it predates saved figure photos (`photos.js`, `photoStore.js`, `models/FigurePhoto.js`, Cloudflare R2).
- [handoff.md](handoff.md) — how photo appraisal works and its known limits.

## Running it

1. Start MongoDB: `brew services start mongodb-community`
2. `.env` must exist (copy `.env.example`) with `PORT=5001`. The server defaults to 5000, but the Vite proxy expects 5001.
3. `npm run dev` runs the server and Vite together. The client is at http://localhost:5173; `/api` is proxied to 5001.

**The server does not hot-reload.** After changing any server file (repo root, `models/`, `utils/`), the user must restart `npm run dev`. Tell them when a change needs it. Client changes in `client/` hot-reload through Vite.

Other commands:

- `npm run build` — installs client packages and builds `client/dist`
- `npm run lint --prefix client` — oxlint on the client
- `node testEbay.js` — manual check of eBay credentials and search

## Checking changes

`npm test` runs the unit tests in `test/` with Node's built-in runner (no extra packages). They cover the price and collection math: `utils/priceCalculator.js`, `client/src/estimate.js`, and `collectionTotals` / `shapeItem` / `parseFields` in `collection.js`. They need no database or network. Run them after touching any of that code, and add a test when changing its behaviour.

Routes, auth, the daily job and the UI have no tests and there is no CI. For client changes, also run the lint. For server route changes, start the server and hit the changed route. Say plainly what was and was not verified.

`EBAY_MOCK=1` only changes a UI label; there is no mock eBay. eBay sandbox data is sparse, so realistic prices need production keys.

## Layout

- Server: repo root. `index.js` (entry, most routes), `auth.js`, `collection.js`, `photos.js` + `photoStore.js`, `appraisal.js`, `cronJob.js`, `ebayAuth.js`, `ebaySearch.js`, `db.js`, `models/`, `utils/`.
- Client: `client/` is a separate npm package (React 19, Vite, Recharts, vite-plugin-pwa). Hash routes live in `client/src/App.jsx`. Shared helpers are in `client/src/shared.js`, shared UI in `client/src/ui.jsx`.

## Conventions

- JavaScript ES modules everywhere (`"type": "module"`). No TypeScript.
- Every `/api` route except `/api/auth/*` requires a session, and every query must filter by the signed-in user. Keep that true for new routes.
- API keys (eBay, Anthropic, Google, R2) stay on the server. Never send them to the client.
- The R2 bucket is private: serve photos through the API after checking ownership, never by public URL.
- Appraisal uses the Anthropic SDK with zod-validated structured output.
- eBay search is currently built in three places (`index.js`, `cronJob.js`, `appraisal.js`). Change all three, or consolidate, when touching search.
- Snapshots are keyed by UTC day; the cron runs at server-local midnight (a known mismatch).

## Git

- Work on `dev`; `main` is the release branch. Feature work has also come in through PRs from `claude/*` branches.
- Commit only when asked. Never commit `.env`.

## Keeping docs current

When a change adds or finishes a requirement, update its row in `docs/prd.md`. When it adds a module, route, model or env var, update `docs/architecture.md`.
