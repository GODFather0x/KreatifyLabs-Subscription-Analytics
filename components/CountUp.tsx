"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { money } from "@/lib/format";

/** Shows a currency figure. When the value changes it counts from the old value to the new one. */
export function CountUp({ cents, className }: { cents: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(cents);

  useGSAP(
    () => {
      const from = previous.current;
      previous.current = cents;
      const el = ref.current;
      if (!el || from === cents) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const state = { value: from };
      gsap.to(state, {
        value: cents,
        duration: 0.6,
        ease: "power3.out",
        onUpdate: () => {
          el.textContent = money(state.value);
        },
        onComplete: () => {
          el.textContent = money(cents);
        },
      });
    },
    { dependencies: [cents] },
  );

  return (
    <span ref={ref} className={className}>
      {money(cents)}
    </span>
  );
}
