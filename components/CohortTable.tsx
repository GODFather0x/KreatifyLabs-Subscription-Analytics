import { count, money, monthLabel } from "@/lib/format";
import type { CohortMode, CohortRow } from "@/lib/metrics/engine";

/** Maps retention to a tint strength. Capped so cell text keeps its contrast in both themes. */
function tint(value: number, floor: number) {
  const span = Math.max(1 - floor, 0.01);
  const t = Math.min(Math.max((value - floor) / span, 0), 1.15);
  return 8 + t * 52;
}

export function CohortTable({ rows, mode }: { rows: CohortRow[]; mode: CohortMode }) {
  const horizon = rows[0]?.cells.length ?? 0;
  const observed = rows.flatMap((r) => r.cells.filter((c): c is number => c !== null));
  const floor = observed.length ? Math.min(...observed) : 0;

  return (
    <div
      className="relative overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label={mode === "logos" ? "Customer retention by signup month" : "Revenue retention by signup month"}
    >
      <table className="w-full min-w-[820px] border-separate border-spacing-0.5 text-label">
        <caption className="sr-only">
          Each row is the group of customers who first paid in that month. Each column is the share
          {mode === "logos" ? " of those customers still paying" : " of their starting MRR still billed"} that many months later.
        </caption>
        <thead>
          <tr className="text-muted">
            <th scope="col" className="sticky left-0 z-10 w-28 bg-surface py-2 pr-3 text-left font-medium">Signup month</th>
            <th scope="col" className="w-28 px-2 py-2 text-right font-medium">{mode === "logos" ? "Customers" : "Starting MRR"}</th>
            {Array.from({ length: horizon }, (_, k) => (
              <th key={k} scope="col" className="num px-1 py-2 text-center font-medium">
                <span className="sr-only">Month </span>
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.month}>
              <th scope="row" className="sticky left-0 z-10 bg-surface py-1 pr-3 text-left font-medium whitespace-nowrap">
                {monthLabel(row.month)}
              </th>
              <td className="num px-2 text-right text-muted">{mode === "logos" ? count(row.size) : money(row.baseMrr)}</td>
              {row.cells.map((cell, k) =>
                cell === null ? (
                  <td key={k} className="h-10 rounded-[3px] text-center text-muted" aria-label="Not reached yet">
                    <span aria-hidden="true">·</span>
                  </td>
                ) : (
                  <td
                    key={k}
                    className="num h-10 rounded-[3px] text-center"
                    style={{ background: `color-mix(in oklab, var(--accent) ${tint(cell, floor).toFixed(1)}%, var(--surface))` }}
                  >
                    {Math.round(cell * 100)}%
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
