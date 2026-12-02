import type { Metadata } from "next";
import "./globals.css";
import { SessionRestorer } from "@/components/SessionRestorer";
import { ToastContainer } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: "Restaurant Management System",
  description: "Comprehensive restaurant management solution",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <SessionRestorer />
        <ToastContainer />
        {children}
      </body>
    </html>
  );
}
