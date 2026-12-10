import "server-only";
import raw from "@/data/ledger.json";
import { buildModel, type Model } from "@/lib/metrics/engine";
import { ledgerSchema } from "./schema";

let cached: Model | undefined;

// The ledger is parsed once per server process. In production this is the seam where a
// billing provider sync (webhooks into Postgres) would replace the JSON file.
export function getModel(): Model {
  if (!cached) cached = buildModel(ledgerSchema.parse(raw));
  return cached;
}
