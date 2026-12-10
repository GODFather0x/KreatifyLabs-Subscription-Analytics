"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useTransition } from "react";

interface Option {
  value: string;
  label: string;
}

interface Field {
  name: string;
  label: string;
  value: string;
  options: Option[];
}

interface FiltersProps {
  fields: Field[];
  /** Query values that must survive a filter change (range, month and so on). */
  preserved: Record<string, string>;
}

export function Filters({ fields, preserved }: FiltersProps) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();

  const apply = () => {
    if (!form.current) return;
    const query = new URLSearchParams();
    for (const [key, value] of new FormData(form.current)) {
      if (typeof value === "string" && value) query.set(key, value);
    }
    const search = query.toString();
    startTransition(() => router.replace(search ? `/?${search}` : "/", { scroll: false }));
  };

  return (
    <form ref={form} action="/" method="get" className="flex flex-wrap items-end gap-3" aria-label="Filter customers">
      {Object.entries(preserved).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {fields.map((field) => (
        <div key={field.name} className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none">
          <label htmlFor={`${id}-${field.name}`} className="text-label font-medium text-muted">
            {field.label}
          </label>
          <select
            id={`${id}-${field.name}`}
            name={field.name}
            defaultValue={field.value}
            key={field.value}
            onChange={apply}
            className="h-11 min-w-0 cursor-pointer rounded-md border border-line bg-raised px-3 text-body text-ink hover:border-muted sm:min-w-36"
          >
            <option value="">All</option>
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ))}
      <noscript>
        <button type="submit" className="h-11 rounded-md bg-accent px-4 font-medium text-accent-ink">
          Apply filters
        </button>
      </noscript>
      <p role="status" aria-live="polite" className="h-11 content-center text-label text-muted">
        {pending ? "Updating…" : ""}
      </p>
    </form>
  );
}
