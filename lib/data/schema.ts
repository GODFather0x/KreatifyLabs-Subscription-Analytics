import { z } from "zod";

export const PLANS = ["starter", "team", "scale"] as const;
export const REGIONS = ["North America", "Europe", "Asia Pacific", "Latin America", "Africa"] as const;
export const CHANNELS = ["Organic", "Paid", "Referral", "Partner"] as const;
export const EVENT_TYPES = ["started", "upgraded", "downgraded", "canceled", "reactivated"] as const;

export type Plan = (typeof PLANS)[number];
export type Region = (typeof REGIONS)[number];
export type Channel = (typeof CHANNELS)[number];

const monthKey = z.string().regex(/^\d{4}-\d{2}$/);

export const customerSchema = z.object({
  id: z.string(),
  name: z.string(),
  region: z.enum(REGIONS),
  channel: z.enum(CHANNELS),
});

export const eventSchema = z.object({
  id: z.string(),
  customerId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(EVENT_TYPES),
  plan: z.enum(PLANS),
  seats: z.number().int().positive(),
  mrrCents: z.number().int().nonnegative(),
});

export const ledgerSchema = z.object({
  meta: z.object({
    workspace: z.string(),
    note: z.string(),
    currency: z.literal("USD"),
    firstMonth: monthKey,
    lastMonth: monthKey,
    seed: z.number(),
  }),
  customers: z.array(customerSchema),
  events: z.array(eventSchema),
});

export type Customer = z.infer<typeof customerSchema>;
export type LedgerEvent = z.infer<typeof eventSchema>;
export type Ledger = z.infer<typeof ledgerSchema>;
