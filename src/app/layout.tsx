import type { Metadata } from "next";
import { Plus_Jakarta_Sans, DM_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CookieBanner } from "@/components/layout/cookie-banner";
import { TopProgressBar } from "@/components/layout/top-progress-bar";
import { ThemeProvider } from "@/components/theme-provider";
import { getAppUrl } from "@/lib/utils";

const plusJakarta = Plus_Jakarta_Sans({
  weight: ["500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const dmSans = DM_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "bountywall.lol — Claim a rank on a public leaderboard",
    template: "%s | bountywall.lol",
  },
  description:
    "The public wall where founders and makers post bounties to rank their products. Higher bounty, higher rank. Post your bounty today.",
  metadataBase: new URL(getAppUrl()),
  alternates: {
    canonical: "./",
  },
  openGraph: {
    title: "Bounty Wall",
    description:
      "Post bounties to rank your product on the wall. Higher bounty, higher rank.",
    url: "/",
    siteName: "Bounty Wall",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bounty Wall",
    description: "Post bounties to rank your product on the wall.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${plusJakarta.variable} ${dmSans.variable} font-body antialiased`}
      >
        {plausibleDomain && (
          <Script
            defer
            data-domain={plausibleDomain}
            src="https://plausible.io/js/script.js"
            strategy="afterInteractive"
          />
        )}
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <div className="min-h-screen flex flex-col bg-parchment dark:bg-saloon-bg text-ink dark:text-saloon-text">
            <TopProgressBar />
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <CookieBanner />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
