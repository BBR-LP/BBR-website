import { Inter, Outfit } from "next/font/google";
import { SiteAnalytics } from "@bbr/ui";
import "./globals.css";

// Boat's brand fonts (bre/shared/design-journal/004): Outfit for headings, Inter for text.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
