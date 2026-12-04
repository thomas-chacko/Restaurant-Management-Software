import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SessionRestorer } from "@/components/SessionRestorer";
import { ToastContainer } from "@/components/ui/Toast";
import { PWAInstallListener } from "@/components/PWAInstallListener";

export const metadata: Metadata = {
  title: "Restaurant Management System",
  description: "Comprehensive restaurant management solution for orders, billing, inventory, and staff management",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Restaurant",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon-192x192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#18181b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Restaurant" />
      </head>
      <body className="antialiased">
        <SessionRestorer />
        <ToastContainer />
        <PWAInstallListener />
        {children}
      </body>
    </html>
  );
}
