# Wrestling Figure Tracker — Product Requirements Document

As of Dec 5, 2026

## Overview

Wrestling Figure Tracker is an installable web app that tells collectors what their wrestling action figures are worth and how those values move over time. It pulls live eBay asking prices every day, keeps a price history per figure, and uses Claude to identify and grade a figure from a photo.

**Problem.** Collectors of wrestling figures (Mattel, Jazwares, Hasbro, LJN) price their figures by hand-searching eBay. Results mix lots, customs, parts and box-only listings, so a fair value is hard to read. Nothing tracks how a figure's price changes or what a whole collection is worth.

**Product.** Four connected areas:

- **Watchlist** — figures the user follows, each with a daily price snapshot, a sparkline and 30-day change.
- **Search** — live eBay listings filtered by brand and condition, with a one-tap "Watch this search".
- **Collection** — figures the user owns, with grade, packaging, price paid and total worth.
- **Add Figure** — photo-based identification, condition grading and a price estimate from cleaned-up eBay comparables.

**Status.** Built and working locally on the `dev` branch: sign-in, watchlist, search, collection, photo appraisal and saved figure photos. There is no production deployment, test suite or CI yet.

## Goals and non-goals

The product succeeds when a collector can answer "what is this figure worth, and what is my collection worth?" in under a minute, without searching eBay themselves.

**Goals**

1. Give a trustworthy current value for any wrestling figure, built from comparable listings rather than raw search results.
2. Show each watched figure's price trend over time, captured automatically every day.
3. Track a personal collection: what is owned, its condition, what was paid and what it is worth now.
4. Identify and grade a figure from one or more phone photos, so adding a figure needs no catalogue knowledge.
5. Work well on a phone as an installable app, and on desktop.

**Non-goals (for now)**

- Buying, selling or listing figures. The app links to eBay; it is not a marketplace.
- Sold-price data. The eBay Browse API returns active listings only (see Risks).
- Non-wrestling figures or non-US eBay markets. Search is fixed to eBay category 246 in the US.
- Social features: sharing collections, following other users, public profiles.
- Native iOS or Android apps. The PWA covers mobile.

## Users and use cases

The primary user is a hobby collector with tens to a few hundred figures who checks prices on their phone. Two secondary users share most of their needs.

| Persona | Who they are | Main need |
| --- | --- | --- |
| Active collector | Buys and owns modern Mattel Elite and Basic figures; checks eBay weekly | Know what the collection is worth and spot good buys |
| Vintage owner | Has loose 1980s–90s LJN or Hasbro figures, often from childhood | Find out what a figure is and roughly what it is worth |
| Occasional seller | Thinking of selling some figures | Set a fair asking price from current listings |

**Key use cases**

1. *Price check.* Search "Rey Mysterio Elite", filter to new-in-box, and see current asking prices.
2. *Watch a figure.* Save a search to the watchlist and see its median price, low–high range and 30-day change.
3. *Identify an unknown figure.* Photograph a loose figure, answer one or two quick questions ("about 8 in or 16 in?"), and get the release, a C1–C10 grade and an estimate.
4. *Log a purchase.* Add an owned figure with grade, packaging, price paid and date; see gain or loss against today's median.
5. *Review the collection.* See total worth as a low / median / high range and which figures moved most.

## Functional requirements

Most requirements below are already built; the Status column marks the few that are not. IDs are for reference in issues and reviews.

### Accounts and access

| ID | Requirement | Status |
| --- | --- | --- |
| A1 | Create an account with email and password (8+ characters, bcrypt cost 12) | Built |
| A2 | Sign in with Google; link to an existing account with the same email | Built |
| A3 | Stay signed in for 30 days via a secure, httpOnly session cookie | Built |
| A4 | Every data route requires a session and returns only the signed-in user's data | Built |
| A5 | Account page: theme (System / Light / Dark), default brand and condition for search, sign out | Built |
| A6 | Password reset and account deletion | Not built |

### Search

| ID | Requirement | Status |
| --- | --- | --- |
| S1 | Search live eBay fixed-price listings in the Action Figures category (246), US market | Built |
| S2 | Filter by brand (Mattel, Jazwares, Hasbro, LJN, or any) and eBay condition | Built |
| S3 | Show the top 20 listings in a grid with price and link to eBay | Built |
| S4 | "Watch this search" saves the query as a watched figure | Built |

### Watchlist and price history

| ID | Requirement | Status |
| --- | --- | --- |
| W1 | Saving a figure takes its first price snapshot immediately | Built |
| W2 | A daily job snapshots every watched figure: up to 50 listings, min, max, average, median, count | Built |
| W3 | At most one snapshot per figure per UTC day; a rerun that day overwrites it | Built |
| W4 | Watchlist shows rising and falling counts, filter chips, a sparkline and 30-day % change per figure | Built |
| W5 | Figure page shows a median line over a low–high band, today's listings and owned copies | Built |
| W6 | Remove a figure from the watchlist | Not built |

### Collection

| ID | Requirement | Status |
| --- | --- | --- |
| C1 | Add an owned figure with quantity, price paid, date acquired, notes, grade (1–10) and packaging (loose, opened with packaging, sealed) | Built |
| C2 | An owned figure must be on the watchlist, so the daily job keeps its value current | Built |
| C3 | Adding the same figure again raises the quantity and keeps other details | Built |
| C4 | Edit or clear any detail; remove an item without removing it from the watchlist | Built |
| C5 | Total worth = latest min / median / average / max × quantity; figures with no snapshot counted separately | Built |
| C6 | Total paid and gain/loss (median value minus price paid), over items with a price paid | Built |

### Add Figure (photo appraisal)

| ID | Requirement | Status |
| --- | --- | --- |
| P1 | Accept one or more photos, resized in the browser to 1568 px on the longest side | Built |
| P2 | Claude returns ranked candidates (maker, line, series, year), match %, visual evidence and stamp text | Built |
| P3 | Grade condition on the collector C1–C10 scale with flaws, locations and missing accessories; mark the grade provisional when photos are insufficient | Built |
| P4 | Ask up to two tap-to-answer questions and suggest up to three extra photos when a photo cannot settle the match | Built |
| P5 | Detect photos that are not a figure and say so | Built |
| P6 | Find eBay comparables, widen the search under 10 hits, and have Claude label each listing (same figure, other version, lot, parts, box only, custom) and its packaging | Built |
| P7 | Estimate in the browser from same-figure, same-packaging listings: 25th–75th percentile range, placed by grade; changing grade or packaging reprices instantly | Built |
| P8 | Three-step flow (Photos, Match, Save) that can add the figure to the watchlist and collection, pre-filling price paid with the estimate | Built |
| P9 | Retry on another Claude model if a request is declined | Built |

### Figure photos

| ID | Requirement | Status |
| --- | --- | --- |
| F1 | Save up to 8 JPEG photos (4 MB each) per watched figure; the first is the cover | Built |
| F2 | Store files in a private Cloudflare R2 bucket; serve them only to their owner through the API | Built |
| F3 | Delete a photo from storage and the database together | Built |

### App shell

| ID | Requirement | Status |
| --- | --- | --- |
| U1 | Installable PWA with a bottom tab bar on phones and a separate desktop layout | Built |
| U2 | API responses are never cached by the service worker | Built |

## Data model

Four MongoDB collections hold user data, all scoped to a user. A figure's price history lives inside the figure's own document, and owned items and photos point at a watched figure instead of copying it.

| Entity | Key fields | Rules |
| --- | --- | --- |
| User | email (unique), passwordHash, googleId, name | Password, Google ID or both |
| TrackedFigure | user, name, brand (default Mattel), series, searchKeywords, condition, snapshots[] | condition is an eBay condition ID: ALL, 1000, 1500, 3000, 4000, 5000 or 6000 |
| Snapshot (embedded) | date, listingCount, minPrice, maxPrice, avgPrice, medianPrice | One per UTC day |
| CollectionItem | user, trackedFigure, quantity, purchasePrice, acquiredAt, notes, grade (1–10), packaging | One per user and figure |
| FigurePhoto | user, trackedFigure, key (R2 object name), contentType, bytes | Up to 8 per figure; file in R2 |

Appraisal results and the photos sent for appraisal are not stored; photos go to the Claude API and are discarded. Sessions live in MongoDB through connect-mongo.

## Architecture and non-functional requirements

The app is one Node.js/Express server and a React 19 + Vite PWA; the browser talks only to the server, which holds every API key.

```mermaid
flowchart LR
  Client["React PWA<br/>Watchlist, Search<br/>Collection, Add Figure"]

  subgraph Server["Express server (Node.js)"]
    Auth["auth.js<br/>Email + Google sign-in, sessions"]
    Routes["API routes<br/>Search, watchlist, collection"]
    Photos["photos.js<br/>Save, serve, delete photos"]
    Appraisal["appraisal.js<br/>Identify, grade, judge listings"]
    Cron["cronJob.js<br/>Daily snapshot of every figure"]
  end

  Google["Google OAuth<br/>Sign-in code flow"]
  Mongo[("MongoDB<br/>Users, figures, sessions")]
  R2["Cloudflare R2<br/>Private photo bucket"]
  Claude["Claude API<br/>Vision + listing triage"]
  Ebay["eBay Browse API<br/>Live listings, cat. 246"]

  Client -- "/api" --> Server
  Auth --> Google
  Routes --> Mongo
  Photos --> R2
  Appraisal --> Claude
  Cron --> Ebay
```

Auth, routes, photos and the daily job also use MongoDB; search and appraisal also call eBay. In production one Node process serves both the API and the built client. Locally, Vite serves the client on port 5173 and proxies `/api` to the server on 5001. See [architecture.md](architecture.md) for module-level detail.

### Non-functional requirements

| Area | Requirement |
| --- | --- |
| Security | Passwords hashed with bcrypt (cost 12); session cookie httpOnly, sameSite lax, secure in production; OAuth state checked |
| Data isolation | Every query is filtered by the signed-in user; photo files are served only to their owner |
| Secrets | eBay, Claude, Google and R2 keys stay on the server; the server refuses to start without `SESSION_SECRET` |
| Privacy | Photos sent for appraisal are not stored; saved figure photos sit in a private bucket with no public URL |
| Performance | Appraisal answers in under 45 s; Collection and Watchlist load from stored snapshots, not live eBay calls |
| Reliability | The daily job snapshots every figure once per day; a missed or repeated run is safe |
| Platforms | Installable PWA on iOS and Android; responsive desktop layout; light and dark themes |
| Degradation | Appraisal and photo storage switch off cleanly when their keys are not set |
| Stack | Node.js (ES modules), Express 5, MongoDB/Mongoose 9, React 19, Vite, Recharts, Anthropic SDK, AWS S3 SDK for R2 |

## Success metrics

The app records none of these today, so each needs logging before it can be tracked. Targets are proposed starting points, not commitments.

| Metric | How measured | Proposed target |
| --- | --- | --- |
| Identification accuracy | Top candidate correct on a labelled set of 20–30 real owner photos | 80% top-1, 95% in top 4 |
| Appraisal time | Identify + price, end to end (prototype testing: 20–31 s identify, 7–14 s price) | Under 45 s |
| Snapshot coverage | Share of watched figures with a snapshot for the current day | 99% |
| Cost per appraisal | Claude tokens logged per identify and price call | Measured, then capped |
| Collection adoption | Share of active users with 5+ owned figures | 50% |
| Weekly return rate | Users who open the app in a given week and again the next | 40% |

## Risks, open questions and roadmap

The biggest product risk is that values are built from asking prices, which usually run above what figures actually sell for.

### Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Asking prices, not sold prices | Values overstate worth | Apply for eBay Marketplace Insights; show asking and sold side by side |
| Look-alike releases (e.g. LJN 8 in vs 16 in Giant Hogan) | Wrong match, very wrong price | Quick questions; a reference catalogue with comparison photos |
| Listings judged by title only | Mistitled listings skew comps | Also check listing photos |
| Appraisal accuracy tested on 3 photos of 1 figure | Unknown real-world accuracy | Labelled test set of 20–30 owner photos |
| Claude cost per appraisal unmeasured | Cost could outgrow usage | Log tokens per call |
| Daily job loops every figure in one process | Slow or rate-limited as users grow | Batch and throttle eBay calls; monitor failures |

### Known technical gaps

- The cron runs at server-local midnight, but snapshots are keyed by UTC day.
- eBay search is built three times (`index.js`, `cronJob.js`, `appraisal.js`).
- `EBAY_MOCK=1` only changes a UI label; no mock exists.
- Server port defaults to 5000 but the dev proxy expects 5001.
- Unit tests cover only the price and collection math (`npm test`); routes, auth and the daily job are untested. No CI, Dockerfile or hosting target.

### Open questions

- [ ] Where will production run, and who pays for MongoDB, R2 and Claude usage?
- [ ] Is the app free, or does appraisal need a limit or a paid tier?
- [ ] Should collections be shareable (read-only link) for insurance or trading?
- [ ] Should saved figure photos feed appraisal, so a figure can be re-graded later?
- [ ] Should watched figures, collection items and appraisals point at a shared catalogue entry? Today a `TrackedFigure` is one user's saved eBay search, so two users watching the same figure keep separate, unrelated price histories, and an appraisal's match cannot be stored as a link to a known figure. See Draft catalogue model below.
- [ ] Are the personas and metric targets in this document right?

### Roadmap

1. **Harden** — delete a watched figure, password reset, fix the UTC/midnight mismatch, share one eBay search module, extend tests to the API routes, add CI.
2. **Deploy** — pick hosting, set production eBay keys, add logging for snapshot failures and Claude cost.
3. **Trust the numbers** — labelled photo test set, sold prices via Marketplace Insights, listing-photo checks.
4. **Grow the collection** — reference catalogue of figures (see below), price alerts on watched figures, collection export.

### Draft catalogue model

A shared catalogue gives every figure one canonical record that all users point at. This is a starting proposal for roadmap step 4, not a settled design.

| Entity | Key fields | Notes |
| --- | --- | --- |
| Wrestler | name, aliases[] (ring names, e.g. "Hollywood Hogan") | Lets searches and appraisals match any name a figure was sold under |
| Line | maker (Mattel, Jazwares, Hasbro, LJN), name (e.g. Elite, Wrestling Superstars), yearStart, yearEnd | Groups releases; maker also drives the eBay brand filter |
| Release | line, series or wave, year, wrestlers[], scale (e.g. 8 in, 16 in), variant (standard, chase, exclusive, retailer), accessories[], referencePhotos[], ebayKeywords, ebayExclude[] | The canonical figure. Look-alike releases (e.g. LJN 8 in vs 16 in Giant Hogan) are separate records |
| ReleasePriceSnapshot | release, packaging, date, listingCount, min, max, avg, median | Shared across users; replaces per-user snapshots for catalogued figures |

How existing models would change:

- **TrackedFigure** gains an optional `release` reference. With it, the figure reads shared snapshots; without it, it stays a custom saved search as today.
- **CollectionItem** reaches the release through its TrackedFigure, so grade and packaging can price against the matching shared snapshot.
- **Appraisal** candidates return a `release` ID when the match is in the catalogue, and the catalogue's reference photos power "is it this one?" comparisons.
- **Daily job** snapshots each release once, not once per user, which cuts eBay calls as users grow.

Open points: who curates the catalogue (admin only, or user suggestions with review), how to seed it (start with the most-owned lines), and how to migrate existing TrackedFigures (match by keywords, then let users confirm).
