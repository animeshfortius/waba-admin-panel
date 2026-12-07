import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { PanelThemeProvider } from "@/components/PanelThemeProvider";

const inter = Inter({ subsets: ["latin"] });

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
    <html lang="en">
      <body
        className={`${inter.className} bg-background text-foreground antialiased`}
      >
        <PanelThemeProvider>{children}</PanelThemeProvider>
      </body>
    </html>
  );
}