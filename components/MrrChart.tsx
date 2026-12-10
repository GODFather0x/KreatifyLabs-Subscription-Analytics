"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { money, moneyCompact, monthLabel, monthLong, monthShort, signedMoney } from "@/lib/format";
import { MOVEMENT_COLOR, MOVEMENT_LABEL, MOVEMENT_SIGN } from "@/lib/labels";
import { MOVEMENTS, type Movement } from "@/lib/metrics/engine";

export interface ChartPoint {
  month: string;
  mrr: number;
  net: number;
  movements: Record<Movement, number>;
  href: string;
}

const Revenue3D = dynamic(() => import("./Revenue3D"), { ssr: false });

const GAINS = MOVEMENTS.filter((m) => MOVEMENT_SIGN[m] === 1);
const LOSSES = MOVEMENTS.filter((m) => MOVEMENT_SIGN[m] === -1);

function niceCeiling(value: number) {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8, 10].find((s) => s * magnitude >= value) ?? 10;
  return step * magnitude;
}

export function MrrChart({ points, selected }: { points: ChartPoint[]; selected: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [stage, setStage] = useState<"flat" | "loading" | "live">("flat");
  const router = useRouter();

  // The 3D stage is an enhancement: it loads after the page is idle, and only where WebGL is available.
  useEffect(() => {
    const start = () => {
      try {
        if (document.createElement("canvas").getContext("webgl2")) setStage("loading");
      } catch {
        // No WebGL: the SVG chart stays.
      }
    };
    // Phones start the stage on first touch or scroll, so it never competes with the first render.
    if (window.matchMedia("(max-width: 767px)").matches) {
      const events = ["pointerdown", "scroll", "keydown"] as const;
      const once = () => {
        events.forEach((name) => window.removeEventListener(name, once));
        start();
      };
      events.forEach((name) => window.addEventListener(name, once, { passive: true }));
      return () => events.forEach((name) => window.removeEventListener(name, once));
    }
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 1500 }) : window.setTimeout(start, 400);
    return () => (window.cancelIdleCallback ? window.cancelIdleCallback(idle) : window.clearTimeout(idle));
  }, []);
  const live = stage === "live";
  const root = useRef<HTMLElement>(null);
  const mounted = useRef(false);
  const n = points.length;
  const dataKey = points.map((p) => `${p.month}:${p.mrr}`).join("|");

  const top = niceCeiling(Math.max(...points.map((p) => p.mrr)));
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  const y = (value: number) => 100 - (value / top) * 100;
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${i + 0.5} ${y(p.mrr).toFixed(2)}`).join(" ");
  const area = `${line} L${n - 0.5} 100 L0.5 100 Z`;

  const sum = (p: ChartPoint, keys: Movement[]) => keys.reduce((total, key) => total + p.movements[key], 0);
  const maxGain = Math.max(1, ...points.map((p) => sum(p, GAINS)));
  const maxLoss = Math.max(1, ...points.map((p) => sum(p, LOSSES)));
  const gainShare = (maxGain / (maxGain + maxLoss)) * 100;

  const selectedIndex = points.findIndex((p) => p.month === selected);
  const shown = active ?? null;
  const columns = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };
  const desktopStep = n > 12 ? 2 : 1;
  const mobileStep = n > 12 ? 4 : n > 6 ? 2 : 1;

  // Motion is feedback for a change of range or filter, never an entrance effect.
  useGSAP(
    () => {
      if (!mounted.current) {
        mounted.current = true;
        return;
      }
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-plot]", { opacity: 0.35, duration: 0.35, ease: "power2.out" });
        gsap.from("[data-seg]", { scaleY: 0.4, opacity: 0.4, duration: 0.45, ease: "power3.out", stagger: 0.004 });
      });
      return () => mm.revert();
    },
    { dependencies: [dataKey], scope: root },
  );

  return (
    <figure ref={root} className="min-w-0">
      <figcaption className="sr-only">
        Monthly recurring revenue for the last {n} months, with the movements behind each month underneath.
      </figcaption>

      <div className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[3.5rem_minmax(0,1fr)]">
        <div className={`relative h-64 transition-opacity duration-500 sm:h-[26rem] ${live ? "opacity-0" : ""}`} aria-hidden="true">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="num absolute right-0 -translate-y-1/2 text-caption text-muted"
              style={{ top: `${(1 - tick) * 100}%` }}
            >
              {tick === 0 ? "$0" : moneyCompact(top * tick)}
            </span>
          ))}
        </div>

        <div className="relative h-64 sm:h-[26rem]" onPointerLeave={() => setActive(null)}>
          {stage !== "flat" && (
            <div className={`absolute -inset-x-2 -top-6 bottom-0 transition-opacity duration-700 ${live ? "opacity-100" : "opacity-0"}`}>
              <Revenue3D
                values={points.map((p) => p.mrr)}
                selected={Math.max(selectedIndex, 0)}
                active={active}
                onHover={setActive}
                onSelect={(i) => router.push(points[i].href, { scroll: false })}
                onReady={() => setStage("live")}
              />
            </div>
          )}
          <div className={`absolute inset-0 transition-opacity duration-500 ${live ? "pointer-events-none opacity-0" : ""}`}>
          {ticks.map((tick) => (
            <span
              key={tick}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-line"
              style={{ top: `${(1 - tick) * 100}%`, borderTopStyle: tick === 0 ? "solid" : "dashed" }}
            />
          ))}
          <svg
            data-plot
            aria-hidden="true"
            className="absolute inset-0 size-full"
            viewBox={`0 0 ${n} 100`}
            preserveAspectRatio="none"
          >
            <path d={area} fill="var(--accent)" opacity="0.1" />
            <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>

          {[selectedIndex, shown].map((index, k) =>
            index === null || index < 0 || (k === 1 && index === selectedIndex) ? null : (
              <span
                key={k}
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-px"
                style={{
                  left: `${((index + 0.5) / n) * 100}%`,
                  background: k === 0 ? "var(--text)" : "var(--text-muted)",
                  opacity: k === 0 ? 0.55 : 0.4,
                }}
              >
                <span
                  className="absolute left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-accent"
                  style={{ top: `${y(points[index].mrr)}%` }}
                />
              </span>
            ),
          )}

          </div>

          <div className={`absolute inset-0 grid ${live ? "pointer-events-none" : ""}`} style={columns}>
            {points.map((p, i) => (
              <div key={p.month} className="relative" onPointerEnter={() => setActive(i)}>
                <Link
                  href={p.href}
                  scroll={false}
                  prefetch={false}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  aria-current={p.month === selected ? "true" : undefined}
                  aria-label={`${monthLong(p.month)}: ${money(p.mrr)} MRR, net change ${signedMoney(p.net)}. Show movements.`}
                  className={`absolute inset-0 hidden cursor-pointer rounded-sm min-[1100px]:block ${live ? "" : "hover:bg-ink/5"}`}
                />
              </div>
            ))}
          </div>

          {shown !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-2 z-10 w-56 rounded-md border border-line bg-raised p-3 shadow-pop"
              style={
                live
                  ? { left: 0 }
                  : shown < n / 2
                    ? { left: `calc(${((shown + 0.5) / n) * 100}% + 12px)` }
                    : { right: `calc(${(1 - (shown + 0.5) / n) * 100}% + 12px)` }
              }
            >
              <p className="text-label font-medium text-muted">{monthLabel(points[shown].month)}</p>
              <p className="num text-title font-semibold">{money(points[shown].mrr)}</p>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-label">
                {MOVEMENTS.map((m) => (
                  <div key={m} className="col-span-2 grid grid-cols-subgrid items-center">
                    <dt className="flex items-center gap-2 text-muted">
                      <span className="size-2 rounded-[2px]" style={{ background: MOVEMENT_COLOR[m] }} />
                      {MOVEMENT_LABEL[m]}
                    </dt>
                    <dd className="num text-right">{signedMoney(points[shown].movements[m] * MOVEMENT_SIGN[m])}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>

        <p className="self-center text-right text-caption leading-tight text-muted" aria-hidden="true">
          Net
          <br />
          new
        </p>
        <div className="mt-3 grid h-20" style={columns} aria-hidden="true">
          {points.map((p) => (
            <div
              key={p.month}
              className={`flex flex-col items-center rounded-sm ${p.month === selected ? "bg-ink/[0.07]" : ""}`}
            >
              <div className="flex w-3/5 max-w-7 flex-col justify-end" style={{ height: `${gainShare}%` }}>
                {[...GAINS].reverse().map((m) => (
                  <span
                    key={m}
                    data-seg
                    className="block origin-bottom first:rounded-t-[2px]"
                    style={{ height: `${(p.movements[m] / maxGain) * 100}%`, background: MOVEMENT_COLOR[m] }}
                  />
                ))}
              </div>
              <span className="h-px w-full bg-line" />
              <div className="flex w-3/5 max-w-7 flex-col" style={{ height: `${100 - gainShare}%` }}>
                {LOSSES.map((m) => (
                  <span
                    key={m}
                    data-seg
                    className="block origin-top last:rounded-b-[2px]"
                    style={{ height: `${(p.movements[m] / maxLoss) * 100}%`, background: MOVEMENT_COLOR[m] }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <span />
        <div className="mt-2 grid" style={columns} aria-hidden="true">
          {points.map((p, i) => {
            const fromEnd = n - 1 - i;
            const onMobile = fromEnd % mobileStep === 0;
            const onDesktop = fromEnd % desktopStep === 0;
            return (
              <span
                key={p.month}
                className={`num text-center text-caption whitespace-nowrap ${p.month === selected ? "font-semibold text-ink" : "text-muted"} ${
                  onMobile ? "" : onDesktop ? "invisible sm:visible" : "invisible"
                }`}
              >
                {monthShort(p.month)}
                {(p.month.endsWith("-01") || i === 0) && <span className="block">{p.month.slice(0, 4)}</span>}
              </span>
            );
          })}
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-label text-muted" aria-label="Movement types">
        {MOVEMENTS.map((m) => (
          <li key={m} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 rounded-[2px]" style={{ background: MOVEMENT_COLOR[m] }} />
            {MOVEMENT_LABEL[m]}
            <span className="sr-only">{MOVEMENT_SIGN[m] === 1 ? "(adds MRR)" : "(removes MRR)"}</span>
          </li>
        ))}
      </ul>

      <details className="mt-4 text-label">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-sm font-medium text-accent hover:text-accent-hover">
          View these months as a table
        </summary>
        <div className="relative mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label="Monthly recurring revenue table">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-muted">
                <th scope="col" className="py-2 pr-4 font-medium">Month</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">MRR</th>
                {MOVEMENTS.map((m) => (
                  <th key={m} scope="col" className="py-2 pr-4 text-right font-medium">
                    {MOVEMENT_LABEL[m]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.month} className="border-b border-line">
                  <th scope="row" className="py-2 pr-4 font-medium">{monthLabel(p.month)}</th>
                  <td className="num py-2 pr-4 text-right">{money(p.mrr)}</td>
                  {MOVEMENTS.map((m) => (
                    <td key={m} className="num py-2 pr-4 text-right">
                      {signedMoney(p.movements[m] * MOVEMENT_SIGN[m])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
