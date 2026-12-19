import type { Metadata } from "next";
import "./globals.css";
import { PanelThemeProvider } from "@/components/PanelThemeProvider";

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="min-h-screen font-sans bg-background text-foreground antialiased overflow-x-hidden">
        <PanelThemeProvider>{children}</PanelThemeProvider>
      </body>
    </html>
  );
}