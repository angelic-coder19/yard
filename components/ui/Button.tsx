import Link from "next/link";
import { ArrowRight } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost";
const base = "inline-flex items-center justify-center font-semibold transition-colors duration-[120ms] ease-[var(--ease)]";
const styles: Record<Variant, string> = {
  primary: "h-[52px] rounded-full bg-ink pl-6 pr-6 text-[16px] text-page shadow-[var(--shadow-cta)] hover:bg-ink-2",
  secondary: "h-11 rounded-full border border-line bg-surface px-5 text-[15px] text-ink hover:bg-sunken",
  ghost: "text-[15px] text-ink underline-offset-4 hover:underline",
};

export function ButtonLink({ href, variant = "primary", arrow = false, full = false, children }: {
  href: string; variant?: Variant; arrow?: boolean; full?: boolean; children: React.ReactNode;
}) {
  if (variant === "primary" && arrow) {
    return (
      <Link href={href} className={`${base} press group h-[52px] gap-4 rounded-full bg-ink pl-6 pr-2 text-[16px] text-page shadow-[var(--shadow-cta)] hover:bg-ink-2 ${full ? "w-full justify-between" : ""}`}>
        {children}
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-2 transition-colors duration-[120ms] group-hover:bg-gold">
          <ArrowRight size={18} strokeWidth={2} className="text-page transition-transform duration-[120ms] group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
        </span>
      </Link>
    );
  }
  return <Link href={href} className={`${base} press ${styles[variant]} ${full ? "w-full" : ""}`}>{children}</Link>;
}
