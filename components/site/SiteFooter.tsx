import Link from "next/link";

const LINKS = [
  { href: "/events", label: "Events" },
  { href: "/events?tab=school", label: "School dates" },
  { href: "/#organizers", label: "For organizers" },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line md:mt-24">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between md:py-10">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mobile.png" alt="Yard" className="h-8 w-auto" />
          <p className="t-meta text-muted">Every campus event, in one feed.</p>
        </div>
        {/* phones: 2-column list with 44px rows (MOBILE.md §11) */}
        <nav className="t-meta grid grid-cols-2 text-muted md:flex md:gap-5">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="flex min-h-11 items-center hover:underline md:min-h-0">{l.label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
