import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { PanelThemeProvider } from "@/components/PanelThemeProvider";
import PanelFooterGate from "@/components/PanelFooterGate";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "WABA Panel - WhatsApp Business API",
  description: "Official WhatsApp Business API Platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <body
        data-theme-shell="emerald"
        className="min-h-screen flex flex-col font-sans bg-[#f3f7f5] text-slate-900 antialiased overflow-x-hidden selection:bg-emerald-900 selection:text-white"
      >
        <PanelThemeProvider>
          <div className="flex-1 flex flex-col min-w-0 pb-16 sm:pb-14">
            {children}
          </div>
          <PanelFooterGate />
        </PanelThemeProvider>
      </body>
    </html>
  );
}