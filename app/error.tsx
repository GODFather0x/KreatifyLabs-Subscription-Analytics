"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="container py-16">
      <h1 className="text-heading">The revenue data did not load</h1>
      <p className="mt-3 max-w-prose text-muted">
        Something failed while reading the billing ledger. Nothing was changed. Try again, and if it keeps failing check
        that data/ledger.json is present and valid.
      </p>
      <button
        type="button"
        onClick={reset}
        className="press mt-6 inline-flex h-11 cursor-pointer items-center rounded-md bg-accent px-5 font-medium text-accent-ink hover:bg-accent-hover"
      >
        Try again
      </button>
    </main>
  );
}
