import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="container py-16">
      <h1 className="text-heading">This page does not exist</h1>
      <p className="mt-3 max-w-prose text-muted">The address may be mistyped. The revenue overview is one step away.</p>
      <Link
        href="/"
        className="press mt-6 inline-flex h-11 items-center rounded-md bg-accent px-5 font-medium text-accent-ink hover:bg-accent-hover"
      >
        Open the overview
      </Link>
    </main>
  );
}
