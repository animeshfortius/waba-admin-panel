"use client";

import { useEffect, useState } from "react";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const DEFAULT_BRAND_NAME = "Fortius Infocom Private Limited";
const COPYRIGHT_YEAR = 2027;

interface FooterProps {
  brandName?: string;
  supportPhone?: string;
  supportEmail?: string;
}

function normalizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "#";
}

export default function Footer({
  brandName,
  supportPhone,
  supportEmail,
}: FooterProps) {
  const [fetched, setFetched] = useState<{
    brandName?: string;
    supportPhone?: string;
    supportEmail?: string;
  }>({});

  useEffect(() => {
    let active = true;

    async function loadBranding() {
      let resolvedBrand = "";
      let resolvedPhone = "";
      let resolvedEmail = "";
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
          }
        }
      } catch {}

      try {
        const meRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "include",
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          if (meData?.user?.id) userId = String(meData.user.id);
        }
      } catch {}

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
            }
          }
        } catch {}
      }

      if (!active) return;
      setFetched({
        brandName: resolvedBrand || undefined,
        supportPhone: resolvedPhone || undefined,
        supportEmail: resolvedEmail || undefined,
      });
    }

    loadBranding();
    return () => {
      active = false;
    };
  }, []);

  const activeBrandName = (
    brandName ||
    fetched.brandName ||
    DEFAULT_BRAND_NAME
  ).trim();
  const activePhone = (supportPhone || fetched.supportPhone || "").trim();
  const activeEmail = (supportEmail || fetched.supportEmail || "").trim();

  return (
    <footer
      className="bg-white border-t border-slate-200/85 px-6 py-3 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2"
      style={UI_FONT}
    >
      <span className="font-bold text-[#043629]">
        © {COPYRIGHT_YEAR} {activeBrandName}
      </span>

      <div className="flex flex-wrap items-center gap-4">
        {activePhone && (
          <a
            href={normalizeTelHref(activePhone)}
            style={MONO_FONT}
            className="text-[#043629] hover:text-emerald-700 font-semibold tabular-nums transition"
          >
            📞 {activePhone}
          </a>
        )}
        {activeEmail && (
          <a
            href={`mailto:${activeEmail}`}
            style={MONO_FONT}
            className="text-[#043629] hover:text-emerald-700 font-semibold transition"
          >
            ✉️ {activeEmail}
          </a>
        )}
      </div>
    </footer>
  );
}