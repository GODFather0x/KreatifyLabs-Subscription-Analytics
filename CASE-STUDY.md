# Case study: a subscription analytics dashboard that explains the number

## Problem

A subscription business lives on one number, monthly recurring revenue, and the number alone explains nothing. The person who reports it has to answer the follow-up: what changed since last month, and should we worry. Billing systems hold the raw events but present totals. So the month-end routine is an export, a pivot table, and a bridge rebuilt by hand, with definitions that drift from one spreadsheet to the next.

The brief for this build: a dashboard where the path from the headline figure to the individual accounts behind a change takes two selections, with definitions that are written down and tested.

## Approach

**Start from events, not from charts.** The first thing built was the data layer: a ledger of subscription events and a pure function library that turns it into month end MRR per account. Every figure in the interface is a query over that one structure, which is why the bridge, the chart, the cohort table and the CSV export cannot disagree with each other.

**Make the bridge the centre.** Reference products in this category lead with a wall of metric tiles. Here the first screen is the MRR series with its movements underneath, and the second is the bridge for the selected month, laid out as ledger rows from opening to closing MRR. Selecting a row lists the accounts that caused it.

**Let the server do the work.** The page is a server component. Range, filters, month, movement and cohort measure are query parameters, the controls are links and one GET form, and the engine runs per request. The result is deep-linkable, works without JavaScript, and ships very little client code: the chart tooltip, the filter enhancement, the theme toggle and motion.

## Key decisions and tradeoffs

| Decision | Why | Cost |
| --- | --- | --- |
| Metrics computed from an event ledger by a pure engine | One source of truth, unit-testable, and the reconciliation rule (opening plus movements equals closing) can be asserted for every month | More upfront work than charting a table of monthly totals |
| Ledger shipped as a generated JSON file | Reproducible, no database to provision, runs anywhere Next.js runs | Not a live system. Data changes only when the seed script runs |
| URL as the only state store | Shareable views, back and forward work, no client state library | Every interaction is a server round trip, which is fast here and would need caching on a large ledger |
| Hand-built SVG and CSS charts | Full control of layout and accessibility, no charting dependency in the bundle | No built-in zoom, brushing or animation helpers. Each chart type is custom work |
| Bridge on a cropped scale with opening and closing drawn as markers | Movements are small next to the base, so a zero-based waterfall would hide them. Markers avoid bars that start at a false zero | Less familiar than a classic waterfall at first glance |
| Plan filter uses each account's current plan | Simple to explain and matches how teams usually segment | A customer who upgraded appears under the new plan for the whole history |
| Month selection by chart columns on wide screens only, with a stepper everywhere | On a phone 24 chart columns are far below a comfortable touch target | Two ways to do one thing on desktop |
| A 3D revenue stage layered over the flat chart | The headline series is the one thing a buyer remembers, so it gets depth, light and a selected month that glows. The SVG chart renders first and stays as the fallback | A WebGL bundle loaded after idle, and a phone build that waits for first touch to protect load time |
| Dark by design | The figures and the lit stage carry the page; a light theme stays available behind the toggle | Two token sets to keep in contrast |
| Net revenue retention measured over 12 months against the earlier customer base | The standard definition, and it cannot be inflated by new business | Needs 12 months of history, so young segments show "n/a" |

## What a production version would add

- **A live billing source.** Webhooks from the billing provider into Postgres, with the event table replacing `data/ledger.json` behind the same engine interface. Idempotent ingestion keyed on the provider's event id, and a backfill job.
- **Authentication and workspaces.** Sign-in, roles, and row-level access so each workspace sees only its own ledger.
- **Money handled per currency.** The sample ledger is single currency. Real ledgers need currency per event, exchange rates by date, and a reporting currency setting.
- **Billing edge cases.** Annual plans normalised to monthly, trials, discounts and coupons, paused subscriptions, refunds, and mid-month proration rules, each with an explicit definition.
- **Precomputed snapshots.** Month end snapshots stored in the database and cached per filter set, so large ledgers do not recompute on each request.
- **Saved views and scheduled reports.** Named filter sets, a monthly email with the bridge, and annotations on the chart for launches and price changes.
- **Forecasting.** A projection from current cohort curves, clearly labelled as an estimate.
- **Monitoring.** Error tracking, an ingestion lag alert, and a reconciliation check against the billing provider's own totals.
- **Testing on real devices and field data.** The performance figures in the README are lab measurements.

## Outcome

A working dashboard with a tested metrics engine, an end-to-end browser test of the core flow, and measured Lighthouse scores recorded in the README. The data is fictional, so there are no business results to report.
