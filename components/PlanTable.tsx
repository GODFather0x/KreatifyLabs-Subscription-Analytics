import { count, money, percent } from "@/lib/format";
import { PLAN_LABEL, PLAN_PRICE } from "@/lib/labels";
import type { PlanRow } from "@/lib/metrics/engine";

export function PlanTable({ rows }: { rows: PlanRow[] }) {
  const total = rows.reduce((sum, r) => sum + r.mrr, 0);
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-line text-label text-muted">
          <th scope="col" className="py-2 pr-3 font-medium">Plan</th>
          <th scope="col" className="py-2 pr-3 text-right font-medium">Customers</th>
          <th scope="col" className="py-2 pr-3 text-right font-medium">MRR</th>
          <th scope="col" className="hidden w-1/4 py-2 pr-3 font-medium md:table-cell">Share of MRR</th>
          <th scope="col" className="hidden py-2 pr-3 text-right font-medium sm:table-cell">Average per account</th>
          <th scope="col" className="py-2 text-right font-medium">
            Logo churn<span className="hidden sm:inline">, 3 month average</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const share = total ? row.mrr / total : 0;
          return (
            <tr key={row.plan} className="border-b border-line">
              <th scope="row" className="py-3 pr-3 font-normal">
                <span className="block font-medium">{PLAN_LABEL[row.plan]}</span>
                <span className="block text-label text-muted">{PLAN_PRICE[row.plan]}</span>
              </th>
              <td className="num py-3 pr-3 text-right">{count(row.customers)}</td>
              <td className="num py-3 pr-3 text-right font-semibold">{money(row.mrr)}</td>
              <td className="hidden py-3 pr-3 md:table-cell">
                <span className="flex items-center gap-3">
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
                    <span className="block h-full origin-left rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
                  </span>
                  <span className="num w-12 text-right text-label">{percent(share, 0)}</span>
                </span>
              </td>
              <td className="num hidden py-3 pr-3 text-right sm:table-cell">{row.customers ? money(row.mrr / row.customers) : "n/a"}</td>
              <td className="num py-3 text-right">{percent(row.churnRate)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
