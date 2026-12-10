# Larkspur: subscription analytics

A revenue dashboard for subscription businesses. It answers three questions a founder or finance lead asks every month: how much recurring revenue do we have, what moved it, and which customers are we keeping.

Larkspur and its sample workspace, Fernway, are fictional. Every customer, event and amount in this repository is generated sample data.

![Overview on desktop](docs/overview-desktop.jpg)

| 24 months, Team plan, revenue cohorts | Mobile, 390 px |
| --- | --- |
| ![Filtered view](docs/overview-dark.jpg) | ![Mobile](docs/overview-mobile.jpg) |

## The buyer problem

The buyer is the person who has to explain the MRR number: a founder before a board update, or a finance or revenue operations lead at month end. Billing tools report the total. The work is in the difference between two totals: which part was new business, which part was expansion, who canceled, and whether a weak month is a blip or a cohort problem. That usually means exporting to a spreadsheet and rebuilding the same bridge by hand.

The interaction that sells it: pick any month, read the bridge from opening to closing MRR, select a movement and see the accounts behind it, largest first.

## Features

- **A lit 3D revenue stage**: the MRR series rendered as a bar field you can hover and select, with the flat chart underneath as the fallback and the source of truth.
- **MRR over time** with the new, expansion, reactivation, contraction and churn movements under each month, and a table view of the same series.
- **MRR bridge** for any month. Opening MRR plus the five movements equals closing MRR, and the test suite checks that for every month in the ledger.
- **Account drill-down** for each movement: account, plan, MRR before and after, and the change.
- **Cohort retention** by signup month, switchable between customers kept and revenue kept, with a computed sentence naming the weakest cohort.
- **Key figures**: annual run rate, paying customers, average revenue per account, logo churn, 12 month net revenue retention and quick ratio, each with a one line definition.
- **Plan breakdown**: customers, MRR, share of MRR and trailing three month churn per plan.
- **Filters** for plan, region and acquisition channel, and 6, 12 or 24 month ranges.
- **CSV export** of the current range and filters.
- **Shareable state**: range, filters, month, movement and cohort measure all live in the URL.
- Dark by design, with a light theme behind the toggle, keyboard access throughout, reduced motion respected, and a layout that works from 360 px to 1920 px. Every view works with JavaScript turned off, because navigation is plain links and a GET form.

## How the data layer works

Nothing on screen is hard-coded. The numbers are derived on the server from a ledger of raw subscription events.

1. `scripts/seed.mjs` simulates 35 months of a subscription business with a fixed seed and writes `data/ledger.json`: 1,794 customers and 3,658 events (`started`, `upgraded`, `downgraded`, `canceled`, `reactivated`).
2. `lib/data/schema.ts` validates the ledger with Zod when the server first reads it.
3. `lib/metrics/engine.ts` is a pure TypeScript module. It rolls events into month end MRR per account, classifies each change into a movement, and computes series, bridge, cohorts, retention and plan figures.
4. `app/page.tsx` is a server component that reads the query string, runs the engine and renders. `app/api/export/route.ts` runs the same engine for the CSV.

Definitions used:

| Figure | Definition |
| --- | --- |
| MRR | Sum of each account's recurring amount at month end |
| New business | An account's first month with MRR |
| Reactivation | MRR returning from an account that had canceled |
| Expansion and contraction | An existing account paying more or less than the month before |
| Churn | An account going from paying to zero |
| Logo churn | Accounts canceled in the month, divided by accounts paying at the start of it |
| Net revenue retention | What the accounts that were paying 12 months ago pay now, divided by what they paid then |
| Quick ratio | New, expansion and reactivation MRR, divided by contraction and churned MRR |

## Stack

- Next.js 16 (App Router, server components, route handler) with React 19 and TypeScript in strict mode
- Tailwind CSS 4 with design tokens as CSS variables
- Three.js with React Three Fiber for the 3D revenue stage, loaded after idle on desktop and on first touch on phones
- GSAP for change feedback on the chart and headline figure, Lenis for smooth scrolling, React Bits `AnimatedContent` for section reveals
- Zod for input validation, Vitest for unit tests, Playwright for the end-to-end flow
- The flat charts are hand-built SVG and CSS. There is no charting library.

## Run it

Requires Node.js 20.19 or later.

```bash
npm install
npm run dev        # http://localhost:3000
```

Other scripts:

```bash
npm run build      # production build
npm run start      # serve the production build
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm run test       # unit tests for the metrics engine
npm run e2e        # browser flow; needs the app running and `npx playwright install chromium`
npm run seed       # regenerate data/ledger.json (deterministic)
```

`npm run e2e` reads `BASE_URL` and defaults to `http://localhost:3000`.

## Checks, as measured

Measured on 10 December 2026 against the production build served locally (`next start`), in a 2 core Linux container.

| Check | Result |
| --- | --- |
| ESLint, TypeScript | No errors |
| Unit tests | 10 of 10 pass |
| End-to-end flow at 390 px and 1440 px | Pass, console free of errors |
| Horizontal overflow at 360, 390, 768, 1024, 1280, 1440, 1920 px | None |
| Core views with JavaScript disabled | Visible and navigable |
| Lighthouse mobile (simulated slow 4G, 4x CPU) | Performance 96, Accessibility 100, Best Practices 100, SEO 100 |
| Lighthouse desktop | Performance 100, Accessibility 100, Best Practices 100, SEO 100 |

Lighthouse scores vary between runs and machines. These are single lab runs, not field data, and no real phone was tested. On phones the 3D stage starts on first touch or scroll, so the mobile score does not include it; with the stage starting on load, the same test measured 73. The 3D frame rate was not measured on real hardware.

## Assets and licences

- **Imagery**: none. The brand mark, icons and charts are drawn in code (SVG and CSS) for this project.
- **Fonts**, self-hosted through Fontsource, all under the SIL Open Font License 1.1: [Bricolage Grotesque](https://fontsource.org/fonts/bricolage-grotesque), [Instrument Sans](https://fontsource.org/fonts/instrument-sans), [JetBrains Mono](https://fontsource.org/fonts/jetbrains-mono).
- **React Bits** `AnimatedContent` ([reactbits.dev](https://reactbits.dev)), used under its MIT + Commons Clause licence. The copy in `components/reactbits/` has two small changes, noted at the top of the file.
- **GSAP** under the GSAP standard licence, **Lenis**, **three** and **@react-three/fiber** under MIT.
- **Sample data**: generated by `scripts/seed.mjs`. Company names are built from invented word parts. Any resemblance to a real business is unintended.

## Licence

MIT. See [LICENSE](LICENSE).

Designed and built by [KreatifyLabs](https://www.kreatifylabs.com).
