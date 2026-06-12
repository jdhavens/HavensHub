import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navigation from "@/components/Navigation";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Havens Hub ERP",
  description: "HVAC ERP System for Havens Hub",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        style={{ backgroundColor: '#f9f9f9' }}
      >
        <Navigation />
        <main className="md:ml-64 pb-16 md:pb-0 min-h-screen" style={{ backgroundColor: '#2f2f2f' }}>
          {children}
        </main>
      </body>
    </html>
  );
}
