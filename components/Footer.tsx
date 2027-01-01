"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const DEFAULT_BRAND_NAME = "Fortius Infocom Private Limited";
const COPYRIGHT_YEAR = 2027;

interface BrandingContactInfo {
  brandName?: string | null;
  supportPhone?: string | null;
  supportEmail?: string | null;
  serverIp?: string | null;
}

export interface FooterProps {
  brandName?: string;
  supportPhone?: string;
  supportEmail?: string;
  version?: string;
  apiVersion?: string;
  showOpsMeta?: boolean;
  autoFetchBranding?: boolean;
  children?: ReactNode;
}

function normalizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "#";
}

export default function Footer({
  brandName,
  supportPhone,
  supportEmail,
  version = "v1.0",
  apiVersion = "v21.0",
  showOpsMeta = false,
  autoFetchBranding = true,
  children,
}: FooterProps) {
  const [branding, setBranding] = useState<BrandingContactInfo>({});

  useEffect(() => {
    if (!autoFetchBranding) return;
    let active = true;

    async function loadBrandingContact() {
      let resolvedBrand = "";
      let resolvedPhone = "";
      let resolvedEmail = "";
      let resolvedIp = "";
      let userId = "";

      try {
        const domainRes = await fetch("/api/system/domain-info", {
          cache: "no-store",
          credentials: "include",
        });
        if (domainRes.ok) {
          const data = await domainRes.json();
          if (data?.success) {
            resolvedBrand = String(data.brandName || "").trim();
            resolvedPhone = String(
              data.supportPhone || data.supportNumber || data.phone || ""
            ).trim();
            resolvedEmail = String(
              data.supportEmail || data.email || ""
            ).trim();
            resolvedIp = String(data.ip || "").trim();
          }
        }
      } catch {
        // ignore domain lookup error
      }

      try {
        const meRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "include",
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          if (meData?.user?.id) {
            userId = String(meData.user.id);
          }
        }
      } catch {
        // ignore session lookup error
      }

      if (userId) {
        try {
          const brRes = await fetch(
            `/api/admin/branding?userId=${encodeURIComponent(userId)}`,
            { cache: "no-store", credentials: "include" }
          );
          if (brRes.ok) {
            const brData = await brRes.json();
            const cfg = brData?.config || brData?.branding || {};
            if (brData?.success && cfg) {
              resolvedBrand = String(cfg.brandName || resolvedBrand || "").trim();
              resolvedPhone = String(
                cfg.supportPhone ||
                  cfg.supportNumber ||
                  cfg.phone ||
                  resolvedPhone ||
                  ""
              ).trim();
              resolvedEmail = String(
                cfg.supportEmail || cfg.email || resolvedEmail || ""
              ).trim();
              resolvedIp = String(cfg.serverIp || resolvedIp || "").trim();
            }
          }
        } catch {
          // ignore branding lookup error
        }
      }

      if (!active) return;
      setBranding({
        brandName: resolvedBrand || undefined,
        supportPhone: resolvedPhone || undefined,
        supportEmail: resolvedEmail || undefined,
        serverIp: resolvedIp || undefined,
      });
    }

    loadBrandingContact();
    return () => {
      active = false;
    };
  }, [autoFetchBranding]);

  const activeBrandName = (
    brandName ||
    branding.brandName ||
    DEFAULT_BRAND_NAME
  ).trim();
  const activeSupportPhone = (supportPhone || branding.supportPhone || "").trim();
  const activeSupportEmail = (supportEmail || branding.supportEmail || "").trim();

  return (
    <footer
      className="bg-white border-t border-slate-200/85 px-6 py-3 text-[11px] text-slate-600 flex flex-col lg:flex-row items-center justify-between gap-2.5"
      style={UI_FONT}
    >
      <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
        <span className="font-bold text-[#043629]">
          © {COPYRIGHT_YEAR} {activeBrandName}
        </span>
        <span className="text-slate-300">•</span>
        <span style={MONO_FONT} className="text-slate-500">
          WABA Panel {version}
        </span>

        {activeSupportPhone && (
          <>
            <span className="text-slate-300">•</span>
            <a
              href={normalizeTelHref(activeSupportPhone)}
              style={MONO_FONT}
              className="text-[#043629] hover:text-emerald-700 font-semibold tabular-nums transition"
            >
              📞 {activeSupportPhone}
            </a>
          </>
        )}

        {activeSupportEmail && (
          <>
            <span className="text-slate-300">•</span>
            <a
              href={`mailto:${activeSupportEmail}`}
              style={MONO_FONT}
              className="text-[#043629] hover:text-emerald-700 font-semibold transition"
            >
              ✉️ {activeSupportEmail}
            </a>
          </>
        )}

        {showOpsMeta && (
          <>
            <span className="text-slate-300">•</span>
            <span style={MONO_FONT} className="text-emerald-800 font-semibold">
              Graph API {apiVersion}
            </span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 font-semibold">
        {children}
        <Link
          href="/privacy-policy"
          className="hover:text-[#043629] transition"
        >
          Privacy
        </Link>
        <Link href="/terms" className="hover:text-[#043629] transition">
          Terms
        </Link>
        <Link
          href="/refund-policy"
          className="hover:text-[#043629] transition"
        >
          Refunds
        </Link>
        <Link href="/support" className="hover:text-[#043629] transition">
          Support
        </Link>
      </div>
    </footer>
  );
}