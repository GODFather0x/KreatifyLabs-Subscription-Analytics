// Generates data/ledger.json: a deterministic, fictional subscription billing ledger.
// Run with: npm run seed. The seed is fixed so every run produces the same file.
import { writeFileSync } from "node:fs";

const SEED = 20261210;
const FIRST = { y: 2024, m: 1 };
const MONTHS = 35; // 2024-01 through 2026-11

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const pick = (items) => items[Math.floor(rand() * items.length)];
const weighted = (pairs) => {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [value, w] of pairs) {
    r -= w;
    if (r <= 0) return value;
  }
  return pairs[pairs.length - 1][0];
};
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

const PLAN = {
  starter: { base: 4900, perSeat: 0, seats: [1, 1], churn: 0.042 },
  team: { base: 0, perSeat: 1900, seats: [4, 22], churn: 0.021 },
  scale: { base: 0, perSeat: 3900, seats: [24, 110], churn: 0.008 },
};
const mrr = (plan, seats) => PLAN[plan].base + PLAN[plan].perSeat * seats;

const A = ["Alder", "Bram", "Calo", "Dune", "Elm", "Fen", "Garn", "Halo", "Iris", "Juno", "Kite", "Lumen", "Moss", "Nori", "Opal", "Pine", "Quill", "Rune", "Sable", "Tarn", "Umber", "Vale", "Wren", "Yarrow", "Zephyr"];
const B = ["field", "mark", "stead", "wick", "loft", "gate", "ford", "crest", "well", "bay", "moor", "haven"];
const C = ["Studio", "Labs", "Works", "Collective", "Partners", "Supply", "Health", "Logistics", "Media", "Learning"];
const usedNames = new Set();
function name() {
  for (;;) {
    const n = `${pick(A)}${pick(B)} ${pick(C)}`;
    if (!usedNames.has(n)) {
      usedNames.add(n);
      return n;
    }
  }
}

const monthKey = (i) => {
  const idx = FIRST.m - 1 + i;
  const y = FIRST.y + Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
};
const day = (i) => `${monthKey(i)}-${String(int(1, 27)).padStart(2, "0")}`;

const customers = [];
const events = [];
const live = []; // working state per customer
let eventSeq = 0;
const push = (c, i, type) => {
  events.push({
    id: `evt_${String(++eventSeq).padStart(6, "0")}`,
    customerId: c.id,
    date: day(i),
    type,
    plan: c.plan,
    seats: c.seats,
    mrrCents: type === "canceled" ? 0 : mrr(c.plan, c.seats),
  });
};

for (let i = 0; i < MONTHS; i++) {
  // Existing customers move first, so a customer never has two events in its first month.
  for (const c of live) {
    const age = i - c.start;
    if (!c.active) {
      if (i - c.canceledAt <= 6 && rand() < 0.03) {
        c.active = true;
        push(c, i, "reactivated");
      }
      continue;
    }
    let hazard = PLAN[c.plan].churn * (age <= 3 ? 1.8 : 1) * c.risk;
    if (rand() < hazard) {
      c.active = false;
      c.canceledAt = i;
      push(c, i, "canceled");
      continue;
    }
    const r = rand();
    if (c.plan === "starter") {
      if (r < 0.016) {
        c.plan = "team";
        c.seats = int(4, 9);
        push(c, i, "upgraded");
      }
    } else if (r < 0.07) {
      c.seats += c.plan === "scale" ? int(3, 14) : int(1, 4);
      push(c, i, "upgraded");
    } else if (r < 0.085 && c.seats > PLAN[c.plan].seats[0] + 2) {
      c.seats -= c.plan === "scale" ? int(2, 8) : int(1, 2);
      push(c, i, "downgraded");
    } else if (r < 0.092 && c.plan === "team" && c.seats >= 16) {
      c.plan = "scale";
      c.seats = Math.max(c.seats, 24);
      push(c, i, "upgraded");
    } else if (r < 0.095 && c.plan === "team") {
      c.plan = "starter";
      c.seats = 1;
      push(c, i, "downgraded");
    }
  }

  // New business grows over time. One paid campaign (2026-03) brings a larger, weaker cohort.
  const campaign = monthKey(i) === "2026-03";
  const count = Math.round((26 + i * 1.35) * (0.85 + rand() * 0.3) * (campaign ? 1.45 : 1));
  for (let n = 0; n < count; n++) {
    const channel = campaign
      ? weighted([["Paid", 6], ["Organic", 2], ["Referral", 1], ["Partner", 1]])
      : weighted([["Organic", 4.2], ["Paid", 2.4], ["Referral", 2], ["Partner", 1.4]]);
    const plan = weighted([["starter", channel === "Paid" ? 6.4 : 5], ["team", 3.6], ["scale", channel === "Partner" ? 1.6 : 0.6]]);
    const c = {
      id: `cus_${String(customers.length + 1).padStart(5, "0")}`,
      name: name(),
      region: weighted([["North America", 4.4], ["Europe", 3.1], ["Asia Pacific", 1.4], ["Latin America", 0.7], ["Africa", 0.4]]),
      channel,
      plan,
      seats: int(...PLAN[plan].seats.map((s, k) => (k === 1 ? Math.ceil(s * 0.6) : s))),
      start: i,
      active: true,
      canceledAt: -1,
      risk: (channel === "Paid" ? 1.35 : channel === "Referral" ? 0.75 : 1) * (campaign && channel === "Paid" ? 1.9 : 1),
    };
    customers.push({ id: c.id, name: c.name, region: c.region, channel: c.channel });
    live.push(c);
    push(c, i, "started");
  }
}

events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
const ledger = {
  meta: {
    workspace: "Fernway",
    note: "Fictional company. Every customer, event and amount in this file is generated sample data.",
    currency: "USD",
    firstMonth: monthKey(0),
    lastMonth: monthKey(MONTHS - 1),
    seed: SEED,
  },
  customers,
  events,
};
writeFileSync(new URL("../data/ledger.json", import.meta.url), JSON.stringify(ledger));
console.log(`customers ${customers.length}, events ${events.length}`);
