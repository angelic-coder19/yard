import type { Metadata, Viewport } from "next";
import { Baloo_2, Inter } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Toaster } from "@/components/ui/Toast";
import { EmailDialog } from "@/components/events/rsvp/EmailDialog";
import { getCampus } from "@/config/campuses";

const baloo = Baloo_2({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-baloo" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

// viewport-fit=cover lets the safe-area insets work on notched phones (MOBILE.md §2.1).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#FAF3E9" };

export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_BASE_URL ?? "http://localhost:3000"),
  title: "Yard: every campus event, in one feed",
  description: "Yard pulls events from group chats and your school's calendar into one feed per campus.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${baloo.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <Toaster />
        <EmailDialog domain={getCampus().emailDomains[0]} />
      </body>
    </html>
  );
}
