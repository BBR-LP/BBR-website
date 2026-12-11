import { Barlow_Condensed, Inter } from "next/font/google";
import { SiteAnalytics } from "@bbr/ui";
import "./globals.css";

// Bike's brand fonts (bre/shared/design-journal/004): Barlow Condensed for headings, Inter for text.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const barlowCondensed = Barlow_Condensed({ variable: "--font-barlow-condensed", subsets: ["latin"], weight: "700" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${barlowCondensed.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
