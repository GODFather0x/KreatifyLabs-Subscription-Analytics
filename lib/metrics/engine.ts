import type { Channel, Customer, Ledger, Plan, Region } from "@/lib/data/schema";

export const MOVEMENTS = ["new", "expansion", "reactivation", "contraction", "churn"] as const;
export type Movement = (typeof MOVEMENTS)[number];

export interface Account {
  customer: Customer;
  /** MRR in cents at the end of each month, indexed like Model.months. */
  mrr: number[];
  /** Plan at the end of each month. Before the first event it is the first plan. */
  plan: Plan[];
  /** Index of the first month with MRR. */
  startIndex: number;
}

export interface Model {
  workspace: string;
  note: string;
  months: string[];
  accounts: Account[];
}

export interface Filters {
  plan?: Plan;
  region?: Region;
  channel?: Channel;
}

export interface MonthPoint {
  month: string;
  startMrr: number;
  mrr: number;
  customers: number;
  startCustomers: number;
  newLogos: number;
  churnedLogos: number;
  movements: Record<Movement, number>;
  movementCounts: Record<Movement, number>;
}

export function monthRange(first: string, last: string): string[] {
  const [fy, fm] = first.split("-").map(Number);
  const [ly, lm] = last.split("-").map(Number);
  const out: string[] = [];
  for (let y = fy, m = fm; y < ly || (y === ly && m <= lm); m === 12 ? ((m = 1), y++) : m++) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
  }
  return out;
}

export function buildModel(ledger: Ledger): Model {
  const months = monthRange(ledger.meta.firstMonth, ledger.meta.lastMonth);
  const index = new Map(months.map((m, i) => [m, i]));
  const byCustomer = new Map<string, Ledger["events"]>();
  for (const event of ledger.events) {
    const list = byCustomer.get(event.customerId);
    if (list) list.push(event);
    else byCustomer.set(event.customerId, [event]);
  }

  const accounts: Account[] = [];
  for (const customer of ledger.customers) {
    const events = (byCustomer.get(customer.id) ?? [])
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
    if (events.length === 0) continue;
    const mrr = new Array<number>(months.length).fill(0);
    const plan = new Array<Plan>(months.length).fill(events[0].plan);
    let cursor = 0;
    let currentMrr = 0;
    let currentPlan = events[0].plan;
    for (let i = 0; i < months.length; i++) {
      while (cursor < events.length && (index.get(events[cursor].date.slice(0, 7)) ?? Infinity) <= i) {
        currentMrr = events[cursor].mrrCents;
        currentPlan = events[cursor].plan;
        cursor++;
      }
      mrr[i] = currentMrr;
      plan[i] = currentPlan;
    }
    const startIndex = mrr.findIndex((value) => value > 0);
    if (startIndex === -1) continue;
    accounts.push({ customer, mrr, plan, startIndex });
  }
  return { workspace: ledger.meta.workspace, note: ledger.meta.note, months, accounts };
}

/** Plan filter uses the plan at the end of the latest month in the ledger. */
export function filterAccounts(accounts: Account[], filters: Filters): Account[] {
  return accounts.filter(
    (a) =>
      (!filters.plan || a.plan[a.plan.length - 1] === filters.plan) &&
      (!filters.region || a.customer.region === filters.region) &&
      (!filters.channel || a.customer.channel === filters.channel),
  );
}

export function classify(account: Account, i: number): Movement | null {
  const before = i === 0 ? 0 : account.mrr[i - 1];
  const after = account.mrr[i];
  if (before === after) return null;
  if (before === 0) return i === account.startIndex ? "new" : "reactivation";
  if (after === 0) return "churn";
  return after > before ? "expansion" : "contraction";
}

const zeroes = (): Record<Movement, number> => ({ new: 0, expansion: 0, reactivation: 0, contraction: 0, churn: 0 });

export function monthPoint(accounts: Account[], months: string[], i: number): MonthPoint {
  const point: MonthPoint = {
    month: months[i],
    startMrr: 0,
    mrr: 0,
    customers: 0,
    startCustomers: 0,
    newLogos: 0,
    churnedLogos: 0,
    movements: zeroes(),
    movementCounts: zeroes(),
  };
  for (const account of accounts) {
    const before = i === 0 ? 0 : account.mrr[i - 1];
    const after = account.mrr[i];
    point.startMrr += before;
    point.mrr += after;
    if (before > 0) point.startCustomers++;
    if (after > 0) point.customers++;
    const movement = classify(account, i);
    if (!movement) continue;
    point.movements[movement] += Math.abs(after - before);
    point.movementCounts[movement]++;
    if (movement === "new") point.newLogos++;
    if (movement === "churn") point.churnedLogos++;
  }
  return point;
}

export function series(accounts: Account[], months: string[], from: number, to: number): MonthPoint[] {
  const out: MonthPoint[] = [];
  for (let i = from; i <= to; i++) out.push(monthPoint(accounts, months, i));
  return out;
}

export const netNew = (p: MonthPoint) =>
  p.movements.new + p.movements.expansion + p.movements.reactivation - p.movements.contraction - p.movements.churn;

/** Share of customers active at the start of the month that canceled during it. */
export const logoChurnRate = (p: MonthPoint) => (p.startCustomers ? p.churnedLogos / p.startCustomers : null);

/** New, expansion and reactivation MRR divided by contraction and churned MRR. */
export function quickRatio(p: MonthPoint): number | null {
  const lost = p.movements.contraction + p.movements.churn;
  return lost ? (p.movements.new + p.movements.expansion + p.movements.reactivation) / lost : null;
}

/** MRR today from the customers who were paying `lookback` months ago, over what they paid then. */
export function netRevenueRetention(accounts: Account[], i: number, lookback = 12): number | null {
  const base = i - lookback;
  if (base < 0) return null;
  let then = 0;
  let now = 0;
  for (const account of accounts) {
    if (account.mrr[base] > 0) {
      then += account.mrr[base];
      now += account.mrr[i];
    }
  }
  return then ? now / then : null;
}

export interface MovementRow {
  customer: Customer;
  plan: Plan;
  before: number;
  after: number;
  delta: number;
}

export function movementAccounts(accounts: Account[], i: number, movement: Movement): MovementRow[] {
  const rows: MovementRow[] = [];
  for (const account of accounts) {
    if (classify(account, i) !== movement) continue;
    const before = i === 0 ? 0 : account.mrr[i - 1];
    const after = account.mrr[i];
    rows.push({
      customer: account.customer,
      plan: after > 0 ? account.plan[i] : account.plan[Math.max(i - 1, 0)],
      before,
      after,
      delta: after - before,
    });
  }
  return rows.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.customer.name.localeCompare(b.customer.name));
}

export type CohortMode = "logos" | "revenue";

export interface CohortRow {
  month: string;
  size: number;
  baseMrr: number;
  /** Retention per month since signup, 0 to 1. null where the month has not happened yet. */
  cells: (number | null)[];
}

export function cohorts(
  accounts: Account[],
  months: string[],
  to: number,
  mode: CohortMode,
  count = 12,
  horizon = 12,
): CohortRow[] {
  const rows: CohortRow[] = [];
  for (let c = Math.max(0, to - count + 1); c <= to; c++) {
    const members = accounts.filter((a) => a.startIndex === c);
    const baseMrr = members.reduce((sum, a) => sum + a.mrr[c], 0);
    const cells: (number | null)[] = [];
    for (let k = 0; k < horizon; k++) {
      const i = c + k;
      if (i > to || members.length === 0) {
        cells.push(null);
        continue;
      }
      cells.push(
        mode === "logos"
          ? members.filter((a) => a.mrr[i] > 0).length / members.length
          : members.reduce((sum, a) => sum + a.mrr[i], 0) / baseMrr,
      );
    }
    rows.push({ month: months[c], size: members.length, baseMrr, cells });
  }
  return rows;
}

export interface PlanRow {
  plan: Plan;
  customers: number;
  mrr: number;
  /** Average monthly logo churn over the trailing three months. */
  churnRate: number | null;
}

export function planBreakdown(accounts: Account[], i: number, plans: readonly Plan[]): PlanRow[] {
  return plans.map((plan) => {
    let customers = 0;
    let mrr = 0;
    let exposed = 0;
    let churned = 0;
    for (const account of accounts) {
      if (account.mrr[i] > 0 && account.plan[i] === plan) {
        customers++;
        mrr += account.mrr[i];
      }
      for (let j = Math.max(1, i - 2); j <= i; j++) {
        if (account.mrr[j - 1] > 0 && account.plan[j - 1] === plan) {
          exposed++;
          if (account.mrr[j] === 0) churned++;
        }
      }
    }
    return { plan, customers, mrr, churnRate: exposed ? churned / exposed : null };
  });
}
