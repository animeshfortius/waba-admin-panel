"use client";

import Sidebar from "@/components/sidebar";
import LogoutButton from "@/components/LogoutButton";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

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

function formatINR(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [agentData, setAgentData] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [profilePic, setProfilePic] = useState("");
  const [domainInfo, setDomainInfo] = useState<DomainBrandingInfo>({
    hostname: "",
    ip: "",
    brandName: "",
    logoUrl: "",
  });
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user) {
          const normalizedRole = String(data.user.role || "USER")
            .trim()
            .toUpperCase();
          setCurrentUser({
            ...data.user,
            role: normalizedRole,
          });
        }
      })
      .catch((err) => console.error("Error fetching current user:", err));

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

    const agentStr = localStorage.getItem("currentAgent");
    if (agentStr) {
      try {
        const parsedAgent = JSON.parse(agentStr);
        setAgentData(parsedAgent);

        const allowedPaths = ["/dashboard/chat"];
        if (parsedAgent.sendTemplate) allowedPaths.push("/dashboard/templates");
        if (parsedAgent.sendCampaign) allowedPaths.push("/dashboard/campaigns");

        const isAllowed = allowedPaths.some((path) => pathname.startsWith(path));
        if (!isAllowed) {
          router.push("/dashboard/chat");
        }
      } catch (e) {
        console.error(e);
      }
    } else {
      setAgentData(null);
    }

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
  }, [pathname, router]);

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

  const role = String(currentUser?.role || "USER").trim().toUpperCase();
  const isSuperAdmin = role === "SUPER_ADMIN";
  const isReseller =
    role === "RESELLER" ||
    role === "WHITE_LABEL_RESELLER" ||
    Boolean(currentUser?.isWhiteLabel);

  const actualBal = Number(currentUser?.actualBalance ?? 0);
  const virtualBal = Number(currentUser?.virtualBalance ?? 0);
  const walletBal = Number(
    currentUser?.walletBalance ?? currentUser?.virtualBalance ?? 0
  );

  const displayName =
    currentUser?.name || currentUser?.username || "Account";
  const initials = displayName.substring(0, 2).toUpperCase() || "AC";

  const panelLabel = isSuperAdmin
    ? "Super Admin Panel"
    : isReseller
    ? "Reseller Panel"
    : "User Panel";

  const brandingCompanyName =
    domainInfo.brandName || (isSuperAdmin ? "Fortius Infocom" : displayName);

  return (
    <div
      className="flex min-h-screen text-xs font-sans text-slate-900"
      style={{
        backgroundColor: "#f3f7f5",
        backgroundImage:
          "radial-gradient(circle at 85% 0%, rgba(5, 150, 105, 0.08), transparent 42%)",
      }}
    >
      <Sidebar
        domainIp={domainInfo.ip}
        isReseller={isReseller}
        brandLogoUrl={domainInfo.logoUrl}
        brandName={brandingCompanyName}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header
          data-panel-topbar="true"
          className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-5 sm:px-6 py-3 flex justify-between items-center shadow-[0_4px_20px_rgba(4,54,41,0.05)]"
        >
          <div className="flex items-center gap-3 min-w-0">
            {brandingCompanyName && (
              <div className="flex items-center gap-2.5 bg-emerald-50/75 border border-emerald-200/75 px-3 py-1.5 rounded-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                {domainInfo.logoUrl ? (
                  <img
                    src={domainInfo.logoUrl}
                    alt={brandingCompanyName}
                    className="w-6 h-6 rounded-md object-contain shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#0b8f65] to-[#064e3b] text-white font-extrabold flex items-center justify-center text-[10px] shrink-0">
                    {brandingCompanyName.substring(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="font-extrabold text-slate-900 text-xs tracking-tight truncate">
                  {brandingCompanyName}
                </span>
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/10 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Live
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {!agentData && currentUser && (
              <div className="flex items-center gap-2 sm:gap-2.5">
                {isSuperAdmin && (
                  <Link
                    href="/admin"
                    aria-label="Admin"
                    className="bg-[#043629] hover:bg-[#064e3b] text-white px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 shadow-[0_6px_16px_rgba(4,54,41,0.18)] border border-emerald-400/20 transition"
                  >
                    <span aria-hidden="true">⚙️</span>
                    <span>Admin</span>
                  </Link>
                )}

                {isSuperAdmin || isReseller ? (
                  <>
                    <div className="bg-white border border-emerald-200/90 text-emerald-900 px-3 py-1.5 rounded-xl font-bold text-xs shadow-[0_2px_8px_rgba(5,150,105,0.08)] hidden sm:flex items-center gap-1.5 font-mono tabular-nums">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600">
                        Actual
                      </span>
                      <span>{formatINR(actualBal)}</span>
                    </div>

                    <div className="bg-emerald-50/90 border border-emerald-200/90 text-emerald-950 px-3 py-1.5 rounded-xl font-bold text-xs shadow-[0_2px_8px_rgba(5,150,105,0.08)] hidden sm:flex items-center gap-1.5 font-mono tabular-nums">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                        Virtual
                      </span>
                      <span>{formatINR(virtualBal)}</span>
                    </div>
                  </>
                ) : (
                  <div className="bg-emerald-50/90 border border-emerald-200/90 text-emerald-950 px-3 py-1.5 rounded-xl font-bold text-xs shadow-[0_2px_8px_rgba(5,150,105,0.08)] hidden sm:flex items-center gap-1.5 font-mono tabular-nums">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                      Wallet
                    </span>
                    <span>{formatINR(walletBal)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Profile Dropdown Container */}
            <div className="relative border-l border-slate-200 pl-3 sm:pl-4" ref={dropdownRef}>
              <div
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2.5 px-2 py-1 rounded-xl border border-transparent hover:border-slate-200 hover:bg-slate-50/90 cursor-pointer transition select-none"
              >
                {agentData ? (
                  <div className="w-9 h-9 bg-gradient-to-br from-[#0b8f65] to-[#043629] text-white font-extrabold rounded-full flex items-center justify-center text-xs shadow-sm tracking-wider ring-2 ring-emerald-500/20">
                    {agentData.name.substring(0, 2).toUpperCase()}
                  </div>
                ) : profilePic ? (
                  <img
                    src={profilePic}
                    alt="Profile"
                    className="w-9 h-9 rounded-full object-cover shadow-sm border border-emerald-200 ring-2 ring-emerald-500/20"
                  />
                ) : (
                  <div className="w-9 h-9 bg-gradient-to-br from-[#0b8f65] to-[#043629] text-white font-extrabold rounded-full flex items-center justify-center text-xs shadow-sm tracking-wider ring-2 ring-emerald-500/20">
                    {initials}
                  </div>
                )}

                <div className="text-right hidden sm:block leading-tight">
                  <div className="font-extrabold text-slate-900 text-xs">
                    {agentData ? agentData.name : displayName}
                  </div>
                  <div className="text-[10px] font-semibold text-emerald-700/80">
                    {agentData ? "Live Agent" : panelLabel}
                  </div>
                </div>
                <span className="hidden sm:inline text-[10px] text-slate-400">
                  {dropdownOpen ? "▴" : "▾"}
                </span>
              </div>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2.5 w-52 bg-white border border-slate-200/90 rounded-2xl shadow-[0_18px_40px_rgba(15,23,42,0.14)] py-2 z-50">
                  {!agentData && (
                    <>
                      <Link
                        href="/Client/MyProfile/Index"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50/70 hover:text-emerald-900 transition"
                      >
                        <span>👤</span> My Profile
                      </Link>

                      <Link
                        href="/change-password"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50/70 hover:text-emerald-900 transition"
                      >
                        <span>🔑</span> Change Password
                      </Link>

                      <div className="border-t border-slate-100 my-1.5" />
                    </>
                  )}

                  <div className="px-2">
                    <LogoutButton />
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
          <div className="max-w-[1600px] mx-auto rounded-2xl bg-white/80 backdrop-blur-xs border border-slate-200/80 shadow-[0_10px_30px_rgba(4,54,41,0.05)] p-4 sm:p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}