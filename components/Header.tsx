"use client";

import LogoutButton from "@/components/LogoutButton";
import Link from "next/link";
import { useState, useRef, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";

interface AuthUser {
  id: string;
  username: string;
  name?: string;
  email?: string;
  role: string;
  isWhiteLabel?: boolean;
  actualBalance?: number;
  virtualBalance?: number;
  walletBalance?: number;
}

interface DomainBrandingInfo {
  hostname: string;
  ip: string;
  brandName: string;
  logoUrl: string;
}

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

const SUPER_ADMIN_FIXED_BALANCE = 123456789;

function formatINR(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function Header() {
  const pathname = usePathname();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [profilePic, setProfilePic] = useState("");
  const [domainInfo, setDomainInfo] = useState<DomainBrandingInfo>({
    hostname: "",
    ip: "",
    brandName: "",
    logoUrl: "",
  });

  const syncSessionAndBalances = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "include",
      });
      if (!meRes.ok) return;

      const meData = await meRes.json();
      if (!meData?.success || !meData?.user) return;

      const normalizedRole = String(meData.user.role || "USER")
        .trim()
        .toUpperCase();
      const isSuper = normalizedRole === "SUPER_ADMIN";
      const isRes =
        normalizedRole === "RESELLER" ||
        normalizedRole === "WHITE_LABEL_RESELLER" ||
        Boolean(meData.user.isWhiteLabel);

      let actualBal = isSuper
        ? SUPER_ADMIN_FIXED_BALANCE
        : Number(meData.user.actualBalance ?? 0);
      let virtualBal = isSuper
        ? SUPER_ADMIN_FIXED_BALANCE
        : Number(meData.user.virtualBalance ?? 0);
      let walletBal = isSuper
        ? SUPER_ADMIN_FIXED_BALANCE
        : Number(meData.user.walletBalance ?? virtualBal);

      if (!isSuper && isRes && meData.user.id) {
        try {
          const fundsRes = await fetch(
            `/api/admin/funds?userId=${encodeURIComponent(String(meData.user.id))}`,
            { cache: "no-store", credentials: "include" }
          );
          if (fundsRes.ok) {
            const fundsData = await fundsRes.json();
            if (fundsData?.success) {
              if (fundsData.actualBalance !== undefined) {
                actualBal = Number(fundsData.actualBalance);
              }
              if (fundsData.virtualBalance !== undefined) {
                virtualBal = Number(fundsData.virtualBalance);
              }
              if (fundsData.walletBalance !== undefined) {
                walletBal = Number(fundsData.walletBalance);
              }
            }
          }
        } catch {
          // Fallback to /api/auth/me values
        }
      }

      setCurrentUser({
        ...meData.user,
        role: normalizedRole,
        actualBalance: actualBal,
        virtualBalance: virtualBal,
        walletBalance: walletBal,
      });
    } catch (err) {
      console.error("Error fetching header user:", err);
    }
  }, []);

  useEffect(() => {
    syncSessionAndBalances();
  }, [pathname, syncSessionAndBalances]);

  useEffect(() => {
    fetch("/api/client/profile", { cache: "no-store", credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user && data.user.image) {
          setProfilePic(data.user.image);
        }
      })
      .catch((err) => console.error("Error fetching header profile:", err));

    fetch("/api/system/domain-info", {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setDomainInfo((prev) => ({
            hostname: data.hostname || prev.hostname || "",
            ip: data.ip || prev.ip || "",
            brandName: data.brandName || prev.brandName || "",
            logoUrl: data.logoUrl || prev.logoUrl || "",
          }));
        }
      })
      .catch((err) => console.error("Error fetching domain info:", err));
  }, [pathname]);

  useEffect(() => {
    if (!currentUser?.id) return;
    fetch(`/api/admin/branding?userId=${encodeURIComponent(currentUser.id)}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.config) {
          setDomainInfo((prev) => ({
            ...prev,
            brandName: data.config.brandName || prev.brandName,
            logoUrl: data.config.logoUrl || prev.logoUrl,
            ip: data.config.serverIp || prev.ip,
          }));
        }
      })
      .catch(() => {});
  }, [currentUser?.id, pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const role = String(currentUser?.role || "USER").trim().toUpperCase();
  const isSuperAdmin = role === "SUPER_ADMIN";
  const isReseller =
    !isSuperAdmin &&
    (role === "RESELLER" ||
      role === "WHITE_LABEL_RESELLER" ||
      Boolean(currentUser?.isWhiteLabel));
  const canAccessAdmin = isSuperAdmin || isReseller;

  const actualBal = isSuperAdmin
    ? SUPER_ADMIN_FIXED_BALANCE
    : Number(currentUser?.actualBalance ?? 0);
  const virtualBal = isSuperAdmin
    ? SUPER_ADMIN_FIXED_BALANCE
    : Number(currentUser?.virtualBalance ?? 0);
  const walletBal = isSuperAdmin
    ? SUPER_ADMIN_FIXED_BALANCE
    : Number(currentUser?.walletBalance ?? currentUser?.virtualBalance ?? 0);

  const displayName =
    currentUser?.name || currentUser?.username || "Account";
  const initials = displayName.trim().slice(0, 2).toUpperCase() || "AC";

  const panelLabel = isSuperAdmin
    ? "Super Admin Panel"
    : isReseller
    ? "Reseller Panel"
    : "User Panel";

  const brandingCompanyName =
    domainInfo.brandName || (isSuperAdmin ? "Fortius Infocom" : displayName);

  return (
    <header
      className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/85 px-6 py-3 flex justify-between items-center shadow-[0_6px_22px_rgba(4,54,41,0.04)] relative text-xs text-slate-900"
      style={UI_FONT}
    >
      <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />

      <div className="flex items-center gap-3 pt-0.5">
        {brandingCompanyName && (
          <div className="flex items-center gap-2.5 bg-[#f3f7f5] border border-slate-200/85 px-3 py-1.5 rounded-xl">
            {domainInfo.logoUrl ? (
              <img
                src={domainInfo.logoUrl}
                alt={brandingCompanyName}
                className="w-6 h-6 rounded object-contain shrink-0"
              />
            ) : (
              <div className="w-6 h-6 rounded-lg bg-[#043629] text-white font-extrabold flex items-center justify-center text-[10px] shrink-0">
                {brandingCompanyName.substring(0, 2).toUpperCase()}
              </div>
            )}
            <span className="font-black text-[#043629] text-xs tracking-tight">
              {brandingCompanyName}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 pt-0.5">
        {currentUser && (
          <div className="flex items-center gap-2.5">
            {canAccessAdmin && (
              <Link
                href="/admin"
                aria-label="Admin"
                className="bg-[#043629] hover:bg-[#064e3b] text-white px-3.5 py-1.5 rounded-xl font-extrabold flex items-center gap-1.5 shadow-xs transition"
              >
                <span aria-hidden="true">⚙️</span>
                <span>Admin</span>
              </Link>
            )}

            {isSuperAdmin || isReseller ? (
              <>
                <div
                  className="bg-[#f3f7f5] border border-emerald-200 text-[#043629] px-3 py-1.5 rounded-xl font-bold text-xs shadow-xs hidden sm:block tabular-nums"
                  style={MONO_FONT}
                >
                  ACTUAL: {formatINR(actualBal)}
                </div>
                <div
                  className="bg-[#f3f7f5] border border-emerald-200 text-[#043629] px-3 py-1.5 rounded-xl font-bold text-xs shadow-xs hidden sm:block tabular-nums"
                  style={MONO_FONT}
                >
                  VIRTUAL: {formatINR(virtualBal)}
                </div>
              </>
            ) : (
              <div
                className="bg-[#f3f7f5] border border-emerald-200 text-[#043629] px-3 py-1.5 rounded-xl font-bold text-xs shadow-xs hidden sm:block tabular-nums"
                style={MONO_FONT}
              >
                WALLET BALANCE: {formatINR(walletBal)}
              </div>
            )}
          </div>
        )}

        <div className="relative border-l border-slate-200 pl-4" ref={dropdownRef}>
          <div
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-3 cursor-pointer hover:opacity-85 transition select-none"
          >
            {profilePic ? (
              <img
                src={profilePic}
                alt="Profile"
                className="w-9 h-9 rounded-full object-cover shadow-xs border border-slate-200"
              />
            ) : (
              <div className="w-9 h-9 bg-[#043629] text-white font-extrabold rounded-full flex items-center justify-center text-xs shadow-xs tracking-wider">
                {initials}
              </div>
            )}

            <div className="text-right hidden sm:block">
              <div className="font-black text-slate-950 text-xs">
                {displayName}
              </div>
              <div className="text-[10px] font-semibold text-emerald-800 capitalize">
                {panelLabel}
              </div>
            </div>
          </div>

          {dropdownOpen && (
            <div
              className={`${CARD_CLASS} absolute right-0 mt-3 w-52 py-2 z-50 overflow-hidden`}
            >
              <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
              <div className="px-4 py-1.5 text-[10px] font-black text-[#043629] uppercase tracking-[0.12em]">
                Account
              </div>

              <Link
                href="/Client/MyProfile/Index"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#f3f7f5] hover:text-[#043629] transition"
              >
                <span>👤</span> My Profile
              </Link>

              <Link
                href="/Client/ChangePassword/Index"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#f3f7f5] hover:text-[#043629] transition"
              >
                <span>🔑</span> Change Password
              </Link>

              <Link
                href="#"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition"
              >
                <span>🌐</span> System Support
              </Link>

              <div className="border-t border-slate-100 my-1" />

              <div className="px-2">
                <LogoutButton />
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}