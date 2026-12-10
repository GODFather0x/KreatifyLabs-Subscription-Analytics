import type { Metadata, Viewport } from "next";
import { SmoothScroll } from "@/components/SmoothScroll";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Mark } from "@/components/icons";
import "./globals.css";

export const metadata: Metadata = {
  title: "Larkspur: subscription analytics for recurring revenue teams",
  description:
    "See what moved monthly recurring revenue, which accounts were behind it, and how each signup cohort is retaining.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f4ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1411" },
  ],
};

const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

const NAV = [
  { href: "#overview", label: "Overview" },
  { href: "#movements", label: "Movements" },
  { href: "#cohorts", label: "Cohorts" },
  { href: "#plans", label: "Plans" },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-raised focus:px-4 focus:py-3 focus:shadow-pop"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-40 border-b border-line bg-bg">
          <div className="container flex h-14 items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Mark />
              <span className="font-display text-title font-[650]">Larkspur</span>
              <span className="hidden truncate border-l border-line pl-3 text-label text-muted sm:block">
                Fernway workspace
              </span>
            </div>
            <ThemeToggle />
          </div>
          <nav aria-label="Sections" className="container">
            <ul className="-mx-3 flex overflow-x-auto">
              {NAV.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="press flex h-11 items-center rounded-sm px-3 text-label font-medium whitespace-nowrap text-muted hover:text-ink"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        {children}
        <footer className="border-t border-line">
          <div className="container flex flex-col gap-2 py-8 text-label text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>Fernway is a fictional company. Every customer and figure shown is generated sample data.</p>
            <p>
              <a
                href="https://www.kreatifylabs.com"
                className="inline-flex min-h-11 items-center rounded-sm font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
              >
                Designed and built by KreatifyLabs
              </a>
            </p>
          </div>
        </footer>
        <SmoothScroll />
      </body>
    </html>
  );
}
