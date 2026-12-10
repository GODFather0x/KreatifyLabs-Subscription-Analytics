import Link from "next/link";
import { money, plural, signedMoney } from "@/lib/format";
import { MOVEMENT_COLOR, MOVEMENT_HELP, MOVEMENT_LABEL, MOVEMENT_SIGN } from "@/lib/labels";
import { MOVEMENTS, type MonthPoint, type Movement } from "@/lib/metrics/engine";

interface BridgeProps {
  point: MonthPoint;
  selected: Movement;
  hrefs: Record<Movement, string>;
}

/**
 * A waterfall laid out as ledger rows. The scale is cropped to the range the month moved
 * through, so opening and closing MRR are drawn as markers, never as bars from a false zero.
 */
export function Bridge({ point, selected, hrefs }: BridgeProps) {
  const steps: { movement: Movement; from: number; to: number }[] = [];
  let running = point.startMrr;
  for (const movement of MOVEMENTS) {
    const next = running + point.movements[movement] * MOVEMENT_SIGN[movement];
    steps.push({ movement, from: running, to: next });
    running = next;
  }
  const values = [point.startMrr, ...steps.map((s) => s.to)];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.08, 1);
  const x = (value: number) => ((value - (lo - pad)) / (hi - lo + pad * 2)) * 100;

  const rowBase = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-3 py-3 sm:grid-cols-[13rem_minmax(0,1fr)_7rem]";
  const marker = (label: string, value: number) => (
    <li className={`${rowBase} border-b border-line`}>
      <span className="font-medium">{label}</span>
      <span className="num text-right font-semibold sm:order-3">{money(value)}</span>
      <span className="relative col-span-2 h-4 sm:order-2 sm:col-span-1" aria-hidden="true">
        <span className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
        <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink" style={{ left: `${x(value)}%` }} />
      </span>
    </li>
  );

  return (
    <ol className="border-t border-line" aria-label="MRR bridge from opening to closing">
      {marker("Opening MRR", point.startMrr)}
      {steps.map(({ movement, from, to }) => {
        const amount = point.movements[movement] * MOVEMENT_SIGN[movement];
        const isSelected = movement === selected;
        return (
          <li key={movement} className="border-b border-line">
            <Link
              href={hrefs[movement]}
              scroll={false}
              aria-current={isSelected ? "true" : undefined}
              className={`${rowBase} press relative min-h-14 cursor-pointer rounded-sm hover:bg-surface ${isSelected ? "bg-surface" : ""}`}
            >
              {isSelected && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-accent" />}
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-medium">
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[2px]" style={{ background: MOVEMENT_COLOR[movement] }} />
                  {MOVEMENT_LABEL[movement]}
                </span>
                <span className="block text-label text-muted">
                  {plural(point.movementCounts[movement], "account")}
                  <span className="hidden lg:inline">. {MOVEMENT_HELP[movement]}</span>
                </span>
              </span>
              <span className="num text-right font-semibold sm:order-3">{signedMoney(amount)}</span>
              <span className="relative col-span-2 h-4 sm:order-2 sm:col-span-1" aria-hidden="true">
                <span className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
                <span
                  className="absolute inset-y-0 min-w-0.5 rounded-[2px]"
                  style={{
                    left: `${x(Math.min(from, to))}%`,
                    width: `${Math.abs(x(to) - x(from))}%`,
                    background: MOVEMENT_COLOR[movement],
                  }}
                />
              </span>
            </Link>
          </li>
        );
      })}
      {marker("Closing MRR", point.mrr)}
    </ol>
  );
}
