"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/Footer";

const AUTH_ROUTES = [
  "/login",
  "/signin",
  "/signup",
  "/register",
  "/forgot-password",
  "/reset-password",
];

export default function PanelFooterGate() {
  const pathname = usePathname() || "";

  const isAuthPage = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (isAuthPage) {
    return null;
  }

  return <Footer />;
}