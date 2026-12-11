import { Bebas_Neue, Inter } from "next/font/google";
import { SiteAnalytics } from "@bbr/ui";
import "./globals.css";

// The 10K's brand fonts (bre/shared/design-journal/004): Bebas Neue for headings, Inter for text.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const bebasNeue = Bebas_Neue({ variable: "--font-bebas-neue", subsets: ["latin"], weight: "400" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${bebasNeue.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
