import { CHANNELS, PLANS, REGIONS, type Channel, type Plan, type Region } from "@/lib/data/schema";
import { MOVEMENTS, type CohortMode, type Filters, type Movement } from "@/lib/metrics/engine";

export const RANGES = [6, 12, 24] as const;
export type Range = (typeof RANGES)[number];

export interface View {
  range: Range;
  month: string;
  move: Movement;
  cohort: CohortMode;
  all: boolean;
  filters: Filters;
}

export type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const oneOf = <T extends string>(options: readonly T[], value: string | undefined): T | undefined =>
  options.find((option) => option === value);

/** Query strings are untrusted input: anything unknown falls back to the default view. */
export function parseView(raw: RawParams, months: string[]): View {
  const range = RANGES.find((r) => String(r) === first(raw.range)) ?? 12;
  const visible = months.slice(-range);
  const month = visible.find((m) => m === first(raw.month)) ?? months[months.length - 1];
  return {
    range,
    month,
    move: oneOf(MOVEMENTS, first(raw.move)) ?? "churn",
    cohort: first(raw.cohort) === "revenue" ? "revenue" : "logos",
    all: first(raw.all) === "1",
    filters: {
      plan: oneOf<Plan>(PLANS, first(raw.plan)),
      region: oneOf<Region>(REGIONS, first(raw.region)),
      channel: oneOf<Channel>(CHANNELS, first(raw.channel)),
    },
  };
}

export function toQuery(view: View, latestMonth: string): URLSearchParams {
  const query = new URLSearchParams();
  if (view.range !== 12) query.set("range", String(view.range));
  if (view.month !== latestMonth) query.set("month", view.month);
  if (view.move !== "churn") query.set("move", view.move);
  if (view.cohort !== "logos") query.set("cohort", view.cohort);
  if (view.all) query.set("all", "1");
  if (view.filters.plan) query.set("plan", view.filters.plan);
  if (view.filters.region) query.set("region", view.filters.region);
  if (view.filters.channel) query.set("channel", view.filters.channel);
  return query;
}

export function hrefFor(view: View, latestMonth: string, patch: Partial<View> = {}, path = "/"): string {
  const query = toQuery({ ...view, ...patch }, latestMonth).toString();
  return query ? `${path}?${query}` : path;
}

export const hasFilters = (filters: Filters) => Boolean(filters.plan || filters.region || filters.channel);
