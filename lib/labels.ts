import type { Plan } from "@/lib/data/schema";
import type { Movement } from "@/lib/metrics/engine";

export const PLAN_LABEL: Record<Plan, string> = { starter: "Starter", team: "Team", scale: "Scale" };
export const PLAN_PRICE: Record<Plan, string> = {
  starter: "$49 flat",
  team: "$19 per seat",
  scale: "$39 per seat",
};

export const MOVEMENT_LABEL: Record<Movement, string> = {
  new: "New business",
  expansion: "Expansion",
  reactivation: "Reactivation",
  contraction: "Contraction",
  churn: "Churn",
};

export const MOVEMENT_HELP: Record<Movement, string> = {
  new: "First payment from a new customer",
  expansion: "Existing customers paying more",
  reactivation: "Canceled customers who came back",
  contraction: "Existing customers paying less",
  churn: "Customers who canceled",
};

export const MOVEMENT_SIGN: Record<Movement, 1 | -1> = {
  new: 1,
  expansion: 1,
  reactivation: 1,
  contraction: -1,
  churn: -1,
};

export const MOVEMENT_COLOR: Record<Movement, string> = {
  new: "var(--new)",
  expansion: "var(--expansion)",
  reactivation: "var(--reactivation)",
  contraction: "var(--contraction)",
  churn: "var(--churn)",
};
