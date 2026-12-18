import Link from "next/link";
import { getCampus } from "@/config/campuses";
import { SchoolChip } from "@/components/campus/SchoolChip";
import { HeaderScroll } from "./HeaderScroll";

export function SiteHeader() {
  const campus = getCampus();
  return (
    <header className="site-header sticky top-0 z-30 border-b border-line bg-page transition-transform duration-200 ease-[var(--ease)]">
      <HeaderScroll />
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-4 sm:px-6 md:h-[72px]">
        <Link href="/" aria-label="Yard home" className="rounded-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-horizontal.png" alt="Yard" className="hidden h-12 w-auto md:block" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mobile.png" alt="Yard" className="h-8 w-auto md:hidden" />
        </Link>
        <nav className="flex items-center gap-2 sm:gap-4">
          <Link href="/events" className="t-meta hidden rounded-full px-3 py-2 text-ink hover:bg-sunken md:inline-flex">
            Events
          </Link>
          <SchoolChip shortName={campus.shortName} name={campus.name} logo={campus.logo} />
        </nav>
      </div>
    </header>
  );
}
