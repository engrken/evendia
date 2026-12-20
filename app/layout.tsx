import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./auth/legal.css";

const siteUrl = "https://evendia.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Evendia — Plan. Celebrate. Remember.",
    template: "%s | Evendia",
  },
  description:
    "A thoughtful home for every celebration. Bring your event website, invitations, guest list, RSVPs, and seating plan together with Evendia.",
  applicationName: "Evendia",
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Evendia",
    title: "Evendia — Plan. Celebrate. Remember.",
    description:
      "Everything coming together for the moments that matter.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Evendia — Plan. Celebrate. Remember.",
    description:
      "A thoughtful home for every celebration.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#f8f7f3",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
