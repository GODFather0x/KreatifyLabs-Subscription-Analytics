import { getModel } from "@/lib/data/ledger";
import { filterAccounts, logoChurnRate, MOVEMENTS, series } from "@/lib/metrics/engine";
import { parseView } from "@/lib/params";

/** Monthly series for the current range and filters, as CSV. Amounts are in US dollars. */
export function GET(request: Request) {
  const model = getModel();
  const raw = Object.fromEntries(new URL(request.url).searchParams);
  const view = parseView(raw, model.months);
  const accounts = filterAccounts(model.accounts, view.filters);
  const to = model.months.length - 1;
  const points = series(accounts, model.months, to - view.range + 1, to);

  const dollars = (cents: number) => (cents / 100).toFixed(2);
  const header = ["month", "mrr", "customers", ...MOVEMENTS, "logo_churn_rate"];
  const lines = points.map((p) =>
    [
      p.month,
      dollars(p.mrr),
      p.customers,
      ...MOVEMENTS.map((m) => dollars(p.movements[m])),
      (logoChurnRate(p) ?? 0).toFixed(4),
    ].join(","),
  );

  return new Response([header.join(","), ...lines].join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="fernway-mrr-${points[0].month}-to-${points[points.length - 1].month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
