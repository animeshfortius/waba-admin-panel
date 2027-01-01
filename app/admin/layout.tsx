"use client";

import Sidebar from "@/components/sidebar";
import LogoutButton from "@/components/LogoutButton";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

interface BrandingInfo {
  isWhiteLabel?: boolean;
  brandName?: string;
  logoUrl?: string | null;
  serverIp?: string;
}

interface WhiteLabelConfigInfo {
  isActive?: boolean;
  brandName?: string | null;
  logoUrl?: string | null;
  serverIp?: string | null;
  domain?: string | null;
  customDomain?: string | null;
}

interface CurrentUserInfo {
  id?: string;
  username?: string;
  name?: string;
  role?: string;
  image?: string | null;
  avatarUrl?: string | null;
  profileImage?: string | null;
  photoUrl?: string | null;
  actualBalance?: number;
  virtualBalance?: number;
  walletBalance?: number;
  whiteLabelConfig?: WhiteLabelConfigInfo | null;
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

function formatINR(amount?: number): string {
  const num = Number(amount ?? 0);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getUserInitials(name?: string | null, username?: string | null): string {
  const source = String(name || username || "").trim();
  if (!source) return "AN";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase() || "AN";
  }
  return source.slice(0, 2).toUpperCase() || "AN";
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [branding, setBranding] = useState<BrandingInfo>({
    isWhiteLabel: false,
    brandName: "Fortius Infocom",
    logoUrl: null,
    serverIp: "",
  });
  const [currentUser, setCurrentUser] = useState<CurrentUserInfo | null>(null);
  const [profilePic, setProfilePic] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    let active = true;

    fetch("/api/system/domain-info", {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        setBranding((prev) => ({
          ...prev,
          serverIp: data.ip || prev.serverIp || "",
          brandName: data.brandName || prev.brandName,
          logoUrl: data.logoUrl || prev.logoUrl,
        }));
      })
      .catch(() => {});

    if (typeof window !== "undefined") {
      const host = window.location.hostname;
      if (host && host !== "localhost" && host !== "127.0.0.1") {
        fetch(`/api/admin/branding?domain=${encodeURIComponent(host)}`, {
          cache: "no-store",
          credentials: "include",
        })
          .then((res) => res.json())
          .then((data) => {
            if (!active) return;
            if (data?.success && data?.config?.isActive) {
              setBranding((prev) => ({
                isWhiteLabel: true,
                brandName:
                  data.config.brandName || prev.brandName || "Partner Portal",
                logoUrl: data.config.logoUrl ?? prev.logoUrl ?? null,
                serverIp: data.config.serverIp || prev.serverIp || "",
              }));
            }
          })
          .catch(() => {});
      }
    }

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setCurrentUser({
            ...data.user,
            role: String(data.user.role || "USER").toUpperCase(),
          });
          const directPic =
            data.user.image ||
            data.user.avatarUrl ||
            data.user.profileImage ||
            data.user.photoUrl ||
            "";
          if (directPic) {
            setProfilePic(String(directPic));
            setAvatarFailed(false);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSessionLoaded(true);
      });

    fetch("/api/client/profile", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const img =
          data?.user?.image ||
          data?.user?.avatarUrl ||
          data?.user?.profileImage ||
          data?.user?.photoUrl ||
          "";
        if (data?.success && img) {
          setProfilePic(String(img));
          setAvatarFailed(false);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!currentUser?.id) return;
    let active = true;

    fetch(`/api/admin/branding?userId=${encodeURIComponent(currentUser.id)}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success || !data?.config) return;
        setBranding((prev) => ({
          ...prev,
          brandName: data.config.brandName || prev.brandName,
          logoUrl:
            data.config.logoUrl !== undefined && data.config.logoUrl !== null
              ? data.config.logoUrl
              : prev.logoUrl,
          serverIp: data.config.serverIp || prev.serverIp || "",
        }));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [currentUser?.id, pathname]);

  const role = String(currentUser?.role || "USER").toUpperCase();
  const isSuperAdmin = role === "SUPER_ADMIN";
  const isWhiteLabel = role === "WHITE_LABEL_RESELLER";
  const isReseller = role === "RESELLER" || isWhiteLabel;
  const canViewActualBalance = isSuperAdmin || isReseller;

  const wl = currentUser?.whiteLabelConfig;
  const hasResellerBranding = Boolean(
    wl?.isActive &&
      (String(wl?.brandName || "").trim() ||
        String(wl?.domain || wl?.customDomain || "").trim())
  );

  useEffect(() => {
    if (!sessionLoaded) return;

    if (pathname?.startsWith("/admin")) {
      if (!isSuperAdmin && !isReseller) {
        router.replace("/");
        return;
      }

      if (isReseller && !isSuperAdmin) {
        const resellerAllowed = [
          "/admin",
          "/admin/transfer",
          "/admin/user-management",
          "/admin/client-list",
          "/admin/client-tree",
          "/admin/branding",
        ];
        const isAllowedPath = resellerAllowed.some(
          (p) => pathname === p || pathname.startsWith(`${p}/`)
        );
        if (!isAllowedPath) {
          router.replace("/");
          return;
        }

        if (
          isWhiteLabel &&
          pathname.startsWith("/admin/user-management") &&
          !hasResellerBranding
        ) {
          router.replace("/admin/branding");
        }
      }
    }
  }, [
    sessionLoaded,
    pathname,
    isSuperAdmin,
    isReseller,
    isWhiteLabel,
    hasResellerBranding,
    router,
  ]);

  const displayName =
    currentUser?.name || currentUser?.username || branding.brandName || "Account";
  const initials = getUserInitials(currentUser?.name, currentUser?.username);
  const effectiveProfilePic = (
    profilePic ||
    currentUser?.image ||
    currentUser?.avatarUrl ||
    currentUser?.profileImage ||
    currentUser?.photoUrl ||
    ""
  ).trim();
  const showProfilePhoto = Boolean(effectiveProfilePic) && !avatarFailed;

  const headerCompanyName =
    branding.brandName || (isSuperAdmin ? "Fortius Infocom" : displayName);
  const headerLogoUrl = branding.logoUrl || wl?.logoUrl || "";
  const sidebarIp = branding.serverIp || wl?.serverIp || "";

  const actualDisplay = formatINR(currentUser?.actualBalance);
  const virtualDisplay = formatINR(currentUser?.virtualBalance);

  return (
    <div
      className="flex min-h-screen bg-[#f3f7f5] text-xs text-slate-900"
      style={UI_FONT}
    >
      <Sidebar
        domainIp={sidebarIp}
        isReseller={isReseller}
        brandLogoUrl={headerLogoUrl}
        brandName={headerCompanyName}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/85 px-6 py-3 flex justify-between items-center shadow-[0_6px_22px_rgba(4,54,41,0.04)] relative">
          <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />

          <div className="flex items-center gap-3 pt-0.5">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-black text-[#043629] text-sm tracking-tight">
              {headerCompanyName}
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 pt-0.5">
            <div className="flex items-center gap-2.5">
              {canViewActualBalance && (
                <div
                  className="bg-[#f3f7f5] border border-emerald-200 text-[#043629] px-3 py-1.5 rounded-xl font-bold text-[11px] shadow-2xs hidden sm:block tabular-nums"
                  style={MONO_FONT}
                >
                  ACTUAL: {actualDisplay}
                </div>
              )}

              <div
                className="bg-[#f3f7f5] border border-slate-200 text-[#043629] px-3 py-1.5 rounded-xl font-bold text-[11px] shadow-2xs hidden sm:block tabular-nums"
                style={MONO_FONT}
              >
                VIRTUAL: {virtualDisplay}
              </div>
            </div>

            <div className="relative border-l border-slate-200 pl-4" ref={dropdownRef}>
              <div
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-3 cursor-pointer hover:opacity-85 transition select-none"
              >
                {showProfilePhoto ? (
                  <img
                    src={effectiveProfilePic}
                    alt={displayName}
                    onError={() => setAvatarFailed(true)}
                    className="w-9 h-9 rounded-full object-cover border border-slate-200 shadow-2xs shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 bg-[#043629] text-white font-extrabold rounded-full flex items-center justify-center text-xs shadow-2xs tracking-wider shrink-0">
                    {initials}
                  </div>
                )}

                <div className="text-right hidden sm:block">
                  <div className="font-black text-slate-950 text-xs">
                    {displayName}
                  </div>
                  <div className="text-[10px] font-semibold text-emerald-800 capitalize">
                    {role.replace(/_/g, " ").toLowerCase()}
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
                    href="/change-password"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#f3f7f5] hover:text-[#043629] transition"
                  >
                    <span>🔑</span> Change Password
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

        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}