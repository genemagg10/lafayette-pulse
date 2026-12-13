import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import Script from "next/script";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import AppShell from "./components/AppShell";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const description =
  "Civic dashboard for Lafayette, California — city projects, the public calendar, and who's who, from public records.";

export const metadata: Metadata = {
  metadataBase: new URL("https://lafayette-pulse.vercel.app"),
  title: {
    default: "Lafayette Pulse — Map, calendar & who's who",
    template: "%s — Lafayette Pulse",
  },
  description,
  keywords: [
    "Lafayette",
    "California",
    "civic",
    "calendar",
    "who's who",
    "public records",
    "city projects",
  ],
  openGraph: {
    title: "Lafayette Pulse",
    description,
    siteName: "Lafayette Pulse",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Lafayette Pulse",
    description,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={dmSans.variable}>
      <body className="bg-canvas text-ink font-body antialiased">
        <AppShell>{children}</AppShell>
        <Script
          data-goatcounter="https://genemaggio.goatcounter.com/count"
          src="//gc.zgo.at/count.js"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
