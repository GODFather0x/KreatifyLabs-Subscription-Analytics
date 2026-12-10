import Link from "next/link";
import { AccountsPanel } from "@/components/AccountsPanel";
import { Bridge } from "@/components/Bridge";
import { CohortTable } from "@/components/CohortTable";
import { CountUp } from "@/components/CountUp";
import { Filters } from "@/components/Filters";
import { MrrChart, type ChartPoint } from "@/components/MrrChart";
import { PlanTable } from "@/components/PlanTable";
import { ChevronLeft, ChevronRight, Download } from "@/components/icons";
import AnimatedContent from "@/components/reactbits/AnimatedContent";
import { getModel } from "@/lib/data/ledger";
import { CHANNELS, PLANS, REGIONS } from "@/lib/data/schema";
import { count, money, monthLabel, monthLong, percent, plural, signedMoney, signedPercent } from "@/lib/format";
import { MOVEMENT_LABEL, PLAN_LABEL } from "@/lib/labels";
import {
  cohorts,
  filterAccounts,
  logoChurnRate,
  MOVEMENTS,
  movementAccounts,
  netNew,
  netRevenueRetention,
  planBreakdown,
  quickRatio,
  series,
  type Movement,
} from "@/lib/metrics/engine";
import { hasFilters, hrefFor, parseView, RANGES, toQuery, type RawParams, type View } from "@/lib/params";

// The whole view depends on the query string, so the route renders per request and is
// allowed to block instead of streaming a placeholder first.
export const instant = false;

const reveal = { distance: 16, duration: 0.5, ease: "power3.out", threshold: 0.12 } as const;

export default async function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  const model = getModel();
  const { months } = model;
  const latestMonth = months[months.length - 1];
  const view = parseView(await searchParams, months);
  const href = (patch: Partial<View>) => hrefFor(view, latestMonth, patch);

  const accounts = filterAccounts(model.accounts, view.filters);
  const to = months.length - 1;
  const from = to - view.range + 1;
  const points = series(accounts, months, from, to);
  const latest = points[points.length - 1];
  const previous = points[points.length - 2];
  const filtered = hasFilters(view.filters);
  const filterSummary = [
    view.filters.plan && `${PLAN_LABEL[view.filters.plan]} plan`,
    view.filters.region,
    view.filters.channel && `${view.filters.channel.toLowerCase()} channel`,
  ]
    .filter(Boolean)
    .join(", ");

  if (points.every((p) => p.mrr === 0 && p.startMrr === 0)) {
    return (
      <main id="main" className="container py-16">
        <h1 className="text-heading">No customers match these filters</h1>
        <p className="mt-3 max-w-prose text-muted">
          Nobody in the {filterSummary} segment paid during the last {view.range} months, so there is nothing to chart.
          Widen the range or clear the filters to see the whole customer base.
        </p>
        <Link
          href={href({ filters: {} })}
          className="press mt-6 inline-flex h-11 items-center rounded-md bg-accent px-5 font-medium text-accent-ink hover:bg-accent-hover"
        >
          Clear filters
        </Link>
      </main>
    );
  }

  const chartPoints: ChartPoint[] = points.map((p) => ({
    month: p.month,
    mrr: p.mrr,
    net: netNew(p),
    movements: p.movements,
    href: href({ month: p.month, all: false }),
  }));

  const selectedIndex = months.indexOf(view.month);
  const selected = points[selectedIndex - from];
  const rows = movementAccounts(accounts, selectedIndex, view.move);
  const moveHrefs = Object.fromEntries(MOVEMENTS.map((m) => [m, href({ move: m, all: false })])) as Record<Movement, string>;
  const prevMonth = selectedIndex > from ? months[selectedIndex - 1] : null;
  const nextMonth = selectedIndex < to ? months[selectedIndex + 1] : null;

  const growth = previous?.mrr ? (latest.mrr - previous.mrr) / previous.mrr : null;
  const churn = logoChurnRate(latest);
  const prevChurn = previous ? logoChurnRate(previous) : null;
  const nrr = netRevenueRetention(accounts, to);
  const ratio = quickRatio(latest);
  const arpa = latest.customers ? latest.mrr / latest.customers : 0;
  const prevArpa = previous?.customers ? previous.mrr / previous.customers : null;

  const moved = MOVEMENTS.some((m) => latest.movements[m] > 0);
  const trend =
    growth === null
      ? ""
      : Math.abs(growth) < 0.0005
        ? `Flat on ${monthLabel(previous.month)}. `
        : `${growth > 0 ? "Up" : "Down"} ${percent(Math.abs(growth))} on ${monthLabel(previous.month)}. `;
  const summary = moved
    ? `${trend}New business and expansion added ${money(latest.movements.new + latest.movements.expansion)}; churn removed ${money(latest.movements.churn)} across ${plural(latest.movementCounts.churn, "account")}.`
    : `${trend}No account in this segment changed what it pays during the month.`;

  const kpis: { label: string; value: string; note: string; help: string }[] = [
    {
      label: "Annual run rate",
      value: money(latest.mrr * 12),
      note: growth === null ? "No earlier month to compare" : `${signedPercent(growth)} vs ${monthLabel(previous.month)}`,
      help: "MRR multiplied by 12",
    },
    {
      label: "Paying customers",
      value: count(latest.customers),
      note: `${count(latest.newLogos)} new, ${count(latest.churnedLogos)} canceled`,
      help: "Accounts with MRR at month end",
    },
    {
      label: "Average per account",
      value: money(arpa),
      note: prevArpa === null ? "No earlier month to compare" : `${signedMoney(arpa - prevArpa)} vs ${monthLabel(previous.month)}`,
      help: "MRR divided by paying customers",
    },
    {
      label: "Logo churn",
      value: percent(churn),
      note:
        churn === null || prevChurn === null
          ? "No earlier month to compare"
          : `${signedPercent(churn - prevChurn).replace("%", " pts")} vs ${monthLabel(previous.month)}`,
      help: "Share of customers who canceled in the month",
    },
    {
      label: "Net revenue retention",
      value: percent(nrr),
      note: "Customers from 12 months ago",
      help: "What that group pays now against what it paid then",
    },
    {
      label: "Quick ratio",
      value: ratio === null ? "n/a" : ratio.toFixed(2),
      note: "MRR gained per $1 lost",
      help: "New, expansion and reactivation over contraction and churn",
    },
  ];

  const cohortRows = cohorts(accounts, months, to, view.cohort);
  const monthThree = cohortRows.filter((r) => r.cells[3] !== null && r.size >= 5);
  const weakest = monthThree.length ? monthThree.reduce((a, b) => ((b.cells[3] ?? 1) < (a.cells[3] ?? 1) ? b : a)) : null;
  const averageThree = monthThree.length ? monthThree.reduce((s, r) => s + (r.cells[3] ?? 0), 0) / monthThree.length : null;

  const plans = planBreakdown(accounts, to, view.filters.plan ? [view.filters.plan] : PLANS);
  const preserved = Object.fromEntries(
    [...toQuery({ ...view, filters: {} }, latestMonth)].filter(([key]) => key !== "all"),
  );
  const exportQuery = toQuery(view, latestMonth).toString();
  const segmented = "press flex h-11 min-w-12 items-center justify-center rounded-[7px] px-4 text-label font-medium";
  const segmentedOn = "bg-accent text-accent-ink";
  const segmentedOff = "text-muted hover:text-ink";
  const stepper = "press grid size-11 place-items-center rounded-md border border-line bg-raised text-ink hover:border-muted";

  return (
    <main id="main" className="pb-24">
      <section id="overview" aria-labelledby="overview-heading" className="hero-glow">
        <div className="container pt-10 sm:pt-16">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 id="overview-heading" className="text-label font-medium text-muted" style={{ fontFamily: "var(--font-sans)" }}>
              Monthly recurring revenue, {monthLong(latest.month)}
              {filtered && <span>, {filterSummary}</span>}
            </h1>
            <p className="figure-ink mt-2 font-display text-figure leading-[0.92] font-[700] tracking-[-0.035em]">
              <CountUp cents={latest.mrr} />
            </p>
            <p className="mt-5 max-w-[52ch] text-title leading-snug text-muted">
              {summary}
            </p>
          </div>

          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex items-center justify-between gap-3">
              <div role="group" aria-label="Time range" className="flex rounded-[10px] bg-line/70 p-0.5">
                {RANGES.map((range) => (
                  <Link
                    key={range}
                    href={href({ range, month: latestMonth, all: false })}
                    scroll={false}
                    aria-current={view.range === range ? "true" : undefined}
                    className={`${segmented} ${view.range === range ? segmentedOn : segmentedOff}`}
                  >
                    {range}
                    <span className="sr-only"> months</span>
                    <span aria-hidden="true">M</span>
                  </Link>
                ))}
              </div>
              <a
                href={`/api/export${exportQuery ? `?${exportQuery}` : ""}`}
                download
                className="press inline-flex h-11 items-center gap-2 rounded-md border border-line bg-raised px-4 text-label font-medium hover:border-muted"
              >
                <Download />
                Export CSV
              </a>
            </div>
            <Filters
              preserved={preserved}
              fields={[
                { name: "plan", label: "Plan", value: view.filters.plan ?? "", options: PLANS.map((p) => ({ value: p, label: PLAN_LABEL[p] })) },
                { name: "region", label: "Region", value: view.filters.region ?? "", options: REGIONS.map((r) => ({ value: r, label: r })) },
                { name: "channel", label: "Channel", value: view.filters.channel ?? "", options: CHANNELS.map((c) => ({ value: c, label: c })) },
              ]}
            />
          </div>
        </div>

        <div className="mt-8">
          <MrrChart points={chartPoints} selected={view.month} />
        </div>

        <dl className="panel mt-10 grid grid-cols-2 px-5 md:grid-cols-3 xl:grid-cols-6">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="py-5 pr-4">
              <dt className="text-label font-medium text-muted">{kpi.label}</dt>
              <dd className="mt-1">
                <span className="num block text-title font-semibold">{kpi.value}</span>
                <span className="block text-label text-muted">{kpi.note}</span>
                <span className="mt-1 hidden text-caption text-muted lg:block">{kpi.help}</span>
              </dd>
            </div>
          ))}
        </dl>
        </div>
      </section>

      <section id="movements" aria-labelledby="movements-heading" className="container mt-20 sm:mt-28">
        <AnimatedContent {...reveal}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="movements-heading" className="text-heading">
                What moved MRR in {monthLong(view.month)}
              </h2>
              <p className="mt-1 max-w-[62ch] text-muted">
                Net change {signedMoney(netNew(selected))}. Pick a movement to see the accounts behind it.
              </p>
            </div>
            <div className="flex items-center gap-2" role="group" aria-label="Change month">
              {prevMonth ? (
                <Link href={href({ month: prevMonth, all: false })} scroll={false} aria-label={`Previous month, ${monthLong(prevMonth)}`} className={stepper}>
                  <ChevronLeft />
                </Link>
              ) : (
                <span aria-hidden="true" className={`${stepper} opacity-40`}>
                  <ChevronLeft />
                </span>
              )}
              <span className="num min-w-24 text-center font-medium" aria-live="polite">
                {monthLabel(view.month)}
              </span>
              {nextMonth ? (
                <Link href={href({ month: nextMonth, all: false })} scroll={false} aria-label={`Next month, ${monthLong(nextMonth)}`} className={stepper}>
                  <ChevronRight />
                </Link>
              ) : (
                <span aria-hidden="true" className={`${stepper} opacity-40`}>
                  <ChevronRight />
                </span>
              )}
            </div>
          </div>

          <div className="panel mt-8 grid gap-10 p-4 sm:p-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
            <Bridge point={selected} selected={view.move} hrefs={moveHrefs} />
            <AccountsPanel
              month={view.month}
              movement={view.move}
              rows={rows}
              total={selected.movements[view.move]}
              showAll={view.all}
              toggleHref={href({ all: !view.all })}
            />
          </div>
        </AnimatedContent>
      </section>

      <section id="cohorts" aria-labelledby="cohorts-heading" className="container mt-20 sm:mt-28">
        <AnimatedContent {...reveal}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="cohorts-heading" className="text-heading">
                Cohort retention
              </h2>
              <p className="mt-1 max-w-[62ch] text-muted">
                {weakest && averageThree !== null
                  ? `By month 3 the average cohort keeps ${percent(averageThree, 0)} of its ${view.cohort === "logos" ? "customers" : "starting MRR"}. ${monthLabel(weakest.month)} is the weakest at ${percent(weakest.cells[3], 0)}.`
                  : "Not enough history in this segment to compare cohorts yet."}
              </p>
            </div>
            <div role="group" aria-label="Retention measure" className="flex rounded-[10px] bg-line/70 p-0.5">
              {(["logos", "revenue"] as const).map((mode) => (
                <Link
                  key={mode}
                  href={href({ cohort: mode })}
                  scroll={false}
                  aria-current={view.cohort === mode ? "true" : undefined}
                  className={`${segmented} ${view.cohort === mode ? segmentedOn : segmentedOff}`}
                >
                  {mode === "logos" ? "Customers" : "Revenue"}
                </Link>
              ))}
            </div>
          </div>
          <div className="panel mt-8 p-4 sm:p-8">
            <CohortTable rows={cohortRows} mode={view.cohort} />
          </div>
        </AnimatedContent>
      </section>

      <section id="plans" aria-labelledby="plans-heading" className="container mt-20 sm:mt-28">
        <AnimatedContent {...reveal}>
          <h2 id="plans-heading" className="text-heading">
            Plans in {monthLong(latest.month)}
          </h2>
          <p className="mt-1 max-w-[62ch] text-muted">
            Where the revenue sits and which plan is losing customers fastest.
            {view.filters.plan ? ` Showing accounts currently on ${PLAN_LABEL[view.filters.plan]}.` : ""}
          </p>
          <div className="panel mt-8 p-4 sm:p-8">
            <PlanTable rows={plans} />
          </div>
        </AnimatedContent>
      </section>

      <p className="sr-only" role="status">
        Showing {MOVEMENT_LABEL[view.move].toLowerCase()} for {monthLong(view.month)}.
      </p>
    </main>
  );
}
