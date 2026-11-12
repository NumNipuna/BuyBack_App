import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Bricolage_Grotesque, Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "./components/theme-provider";
import { AccessProvider } from "./components/access-provider";
import { getCurrentUser } from "@/lib/auth";
import { canEnterData } from "@/lib/permissions";

const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const serif = Fraunces({ subsets: ["latin"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: "Extension Department Operations Portal",
  description: "Extension Department data entry and operations portal",
};

// Reads the session cookie at request time. It sits inside Suspense so the rest of the page is not blocked while prerendering.
async function AccessShell({ children }: { children: ReactNode }) {
  // Wait for a real request first: the session check uses the current time.
  await connection();
  const allowDataEntry = canEnterData(await getCurrentUser());
  return <AccessProvider canEnterData={allowDataEntry}>{children}</AccessProvider>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${body.variable} ${display.variable} ${serif.variable}`}>
      <body className="min-h-full flex flex-col"><ThemeProvider><Suspense fallback={null}><AccessShell>{children}</AccessShell></Suspense></ThemeProvider></body>
    </html>
  );
}
