import { describe, expect, it } from "vitest";
import raw from "../../data/ledger.json";
import { ledgerSchema, PLANS, type Ledger } from "../data/schema";
import {
  buildModel,
  classify,
  cohorts,
  filterAccounts,
  logoChurnRate,
  monthPoint,
  movementAccounts,
  netNew,
  netRevenueRetention,
  planBreakdown,
  quickRatio,
  series,
} from "./engine";

const event = (id: number, customerId: string, date: string, type: Ledger["events"][number]["type"], mrrCents: number, plan: Ledger["events"][number]["plan"] = "team") => ({
  id: `evt_${id}`,
  customerId,
  date,
  type,
  plan,
  seats: 1,
  mrrCents,
});

const fixture: Ledger = {
  meta: { workspace: "Test", note: "fixture", currency: "USD", firstMonth: "2026-01", lastMonth: "2026-04", seed: 1 },
  customers: [
    { id: "a", name: "A", region: "Europe", channel: "Organic" },
    { id: "b", name: "B", region: "Africa", channel: "Paid" },
    { id: "c", name: "C", region: "Europe", channel: "Paid" },
  ],
  events: [
    event(1, "a", "2026-01-05", "started", 10000),
    event(2, "a", "2026-02-10", "upgraded", 15000),
    event(3, "a", "2026-04-02", "downgraded", 12000),
    event(4, "b", "2026-01-20", "started", 5000, "starter"),
    event(5, "b", "2026-02-11", "canceled", 0, "starter"),
    event(6, "b", "2026-04-15", "reactivated", 5000, "starter"),
    event(7, "c", "2026-02-01", "started", 20000, "scale"),
    event(8, "c", "2026-03-09", "canceled", 0, "scale"),
  ],
};

describe("metrics engine on a hand-built ledger", () => {
  const model = buildModel(fixture);
  const [a, b, c] = model.accounts;

  it("carries MRR forward month by month", () => {
    expect(a.mrr).toEqual([10000, 15000, 15000, 12000]);
    expect(b.mrr).toEqual([5000, 0, 0, 5000]);
    expect(c.mrr).toEqual([0, 20000, 0, 0]);
  });

  it("classifies every movement type", () => {
    expect(classify(a, 0)).toBe("new");
    expect(classify(a, 1)).toBe("expansion");
    expect(classify(a, 2)).toBeNull();
    expect(classify(a, 3)).toBe("contraction");
    expect(classify(b, 1)).toBe("churn");
    expect(classify(b, 3)).toBe("reactivation");
    expect(classify(c, 1)).toBe("new");
  });

  it("totals a month and derives its ratios", () => {
    const feb = monthPoint(model.accounts, model.months, 1);
    expect(feb).toMatchObject({ startMrr: 15000, mrr: 35000, customers: 2, startCustomers: 2, newLogos: 1, churnedLogos: 1 });
    expect(feb.movements).toEqual({ new: 20000, expansion: 5000, reactivation: 0, contraction: 0, churn: 5000 });
    expect(netNew(feb)).toBe(20000);
    expect(logoChurnRate(feb)).toBe(0.5);
    expect(quickRatio(feb)).toBe(5);
  });

  it("measures net revenue retention against the earlier customer base", () => {
    expect(netRevenueRetention(model.accounts, 3, 3)).toBeCloseTo(17000 / 15000);
    expect(netRevenueRetention(model.accounts, 1, 12)).toBeNull();
  });

  it("lists the accounts behind a movement, largest first", () => {
    const rows = movementAccounts(model.accounts, 1, "churn");
    expect(rows.map((r) => [r.customer.id, r.plan, r.delta])).toEqual([["b", "starter", -5000]]);
  });

  it("builds logo and revenue cohorts", () => {
    const logos = cohorts(model.accounts, model.months, 3, "logos", 4, 4);
    expect(logos[0]).toMatchObject({ month: "2026-01", size: 2 });
    expect(logos[0].cells).toEqual([1, 0.5, 0.5, 1]);
    expect(logos[1].cells).toEqual([1, 0, 0, null]);
    const revenue = cohorts(model.accounts, model.months, 3, "revenue", 4, 4);
    expect(revenue[0].cells[3]).toBeCloseTo(17000 / 15000);
  });

  it("filters by customer attributes and latest plan", () => {
    expect(filterAccounts(model.accounts, { region: "Europe" }).map((x) => x.customer.id)).toEqual(["a", "c"]);
    expect(filterAccounts(model.accounts, { plan: "starter", channel: "Paid" }).map((x) => x.customer.id)).toEqual(["b"]);
  });

  it("breaks the base down by plan", () => {
    const rows = planBreakdown(model.accounts, 3, PLANS);
    expect(rows.find((r) => r.plan === "team")).toMatchObject({ customers: 1, mrr: 12000, churnRate: 0 });
    expect(rows.find((r) => r.plan === "scale")).toMatchObject({ customers: 0, churnRate: 1 });
  });
});

describe("the shipped ledger", () => {
  const model = buildModel(ledgerSchema.parse(raw));

  it("passes schema validation and has accounts", () => {
    expect(model.accounts.length).toBeGreaterThan(1000);
  });

  it("reconciles every month: opening MRR plus movements equals closing MRR", () => {
    for (const point of series(model.accounts, model.months, 0, model.months.length - 1)) {
      expect(point.startMrr + netNew(point)).toBe(point.mrr);
      expect(point.startCustomers + point.newLogos + point.movementCounts.reactivation - point.churnedLogos).toBe(point.customers);
    }
  });
});
