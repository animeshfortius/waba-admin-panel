"use client";

import Sidebar from "@/components/sidebar";
import Header from "@/components/Header";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex min-h-screen bg-[#f3f7f5] text-xs text-slate-900"
      style={UI_FONT}
    >
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <Header />

        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}