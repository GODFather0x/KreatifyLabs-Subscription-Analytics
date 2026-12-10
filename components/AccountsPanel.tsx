import Link from "next/link";
import { money, monthLabel, plural, signedMoney } from "@/lib/format";
import { MOVEMENT_LABEL, MOVEMENT_SIGN, PLAN_LABEL } from "@/lib/labels";
import type { Movement, MovementRow } from "@/lib/metrics/engine";

interface AccountsPanelProps {
  month: string;
  movement: Movement;
  rows: MovementRow[];
  total: number;
  showAll: boolean;
  toggleHref: string;
}

const PREVIEW = 8;

export function AccountsPanel({ month, movement, rows, total, showAll, toggleHref }: AccountsPanelProps) {
  const visible = showAll ? rows : rows.slice(0, PREVIEW);
  return (
    <section aria-labelledby="accounts-heading" className="min-w-0">
      <h3 id="accounts-heading" className="text-title">
        {MOVEMENT_LABEL[movement]}, {monthLabel(month)}
      </h3>
      <p className="mt-1 text-muted" role="status">
        {rows.length === 0
          ? "No accounts moved this way in this month."
          : `${plural(rows.length, "account")}, ${signedMoney(total * MOVEMENT_SIGN[movement])} in MRR. Largest first.`}
      </p>

      {rows.length > 0 && (
        <table className="mt-4 w-full border-collapse text-left text-label">
          <thead>
            <tr className="border-b border-line text-muted">
              <th scope="col" className="py-2 pr-3 font-medium">Account</th>
              <th scope="col" className="hidden py-2 pr-3 font-medium sm:table-cell">Plan</th>
              <th scope="col" className="hidden py-2 pr-3 text-right font-medium sm:table-cell">Before</th>
              <th scope="col" className="hidden py-2 pr-3 text-right font-medium sm:table-cell">After</th>
              <th scope="col" className="py-2 text-right font-medium">Change</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.customer.id} className="border-b border-line">
                <th scope="row" className="w-full max-w-0 py-2.5 pr-3 font-normal">
                  <span className="block truncate text-body font-medium" title={row.customer.name}>{row.customer.name}</span>
                  <span className="block truncate text-muted">
                    {row.customer.region}, {row.customer.channel.toLowerCase()}
                    <span className="sm:hidden">, {PLAN_LABEL[row.plan]}</span>
                  </span>
                </th>
                <td className="hidden py-2.5 pr-3 sm:table-cell">{PLAN_LABEL[row.plan]}</td>
                <td className="num hidden py-2.5 pr-3 text-right text-muted sm:table-cell">{money(row.before)}</td>
                <td className="num hidden py-2.5 pr-3 text-right text-muted sm:table-cell">{money(row.after)}</td>
                <td className="num py-2.5 text-right font-semibold whitespace-nowrap">{signedMoney(row.delta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {rows.length > PREVIEW && (
        <Link
          href={toggleHref}
          scroll={false}
          className="press mt-3 inline-flex min-h-11 items-center rounded-sm font-medium text-accent hover:text-accent-hover"
        >
          {showAll ? `Show the largest ${PREVIEW} only` : `Show all ${rows.length} accounts`}
        </Link>
      )}
    </section>
  );
}
