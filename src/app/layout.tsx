import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "LUMARA — Sparkling Botanical Soda",
  description: "Botanical sparkle, bottled light. Explore six flavours of LUMARA sparkling botanical soda.",
  icons: { icon: "/lumara-sun.svg" },
  other: { "page-type": "product", "site-kind": "other" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#352822" };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-type="product">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=zodiak@900,700&display=swap" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=bespoke-serif@800,700,801,701&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
