"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Settings,
  Wallet,
  KeyRound,
  FileSpreadsheet,
  Megaphone,
  Users,
  Bot,
  BarChart3,
  MessageSquare,
  ShieldCheck,
  LineChart,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  LogOut,
  Radio,
  History,
  Sparkles,
} from "lucide-react";

interface SidebarProps {
  domainIp?: string;
  isReseller?: boolean;
  brandLogoUrl?: string;
  brandName?: string;
}

interface SidebarBranding {
  brandName: string;
  logoUrl?: string | null;
  primaryColor?: string;
  serverIp?: string | null;
}

interface MenuEntry {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: boolean;
}

const MAIN_MENUS: MenuEntry[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Configuration", href: "/dashboard/configuration", icon: Settings },
  { label: "Credit History", href: "/dashboard/credit-history", icon: Wallet },
  { label: "API Keys & Docs", href: "/dashboard/api-docs", icon: KeyRound },
  { label: "Manage Template", href: "/dashboard/templates", icon: FileSpreadsheet },
  { label: "Campaigns & Broadcast", href: "/dashboard/campaigns", icon: Megaphone },
  { label: "Agents", href: "/dashboard/agents", icon: Users },
  { label: "Automation & Chatbot", href: "/dashboard/automation", icon: Bot },
  { label: "Reports", href: "/dashboard/reports", icon: BarChart3 },
];

const ADMIN_RESELLER_MENUS: MenuEntry[] = [
  {
    label: "Admin Panel",
    href: "/admin",
    icon: ShieldCheck,
    matchPrefix: true,
  },
  {
    label: "Meta User Reports",
    href: "/dashboard/meta-reports",
    icon: LineChart,
  },
  {
    label: "Refund Status",
    href: "/dashboard/refund-status",
    icon: RotateCcw,
  },
];

export default function Sidebar({
  domainIp = "",
  isReseller = false,
  brandLogoUrl = "",
  brandName = "",
}: SidebarProps) {
  const pathname = usePathname() || "";
  const [isAgentMode, setIsAgentMode] = useState(false);
  const [agentData, setAgentData] = useState<any>(null);
  const [userRole, setUserRole] = useState<string>("");
  const [fetchedIp, setFetchedIp] = useState<string>("");
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const [chatsOpen, setChatsOpen] = useState(false);
  const [branding, setBranding] = useState<SidebarBranding>({
    brandName: "Fortius Infocom",
    logoUrl: null,
    primaryColor: "#059669",
    serverIp: null,
  });

  useEffect(() => {
    const agent = localStorage.getItem("currentAgent");
    if (agent) {
      setIsAgentMode(true);
      try {
        const parsed = JSON.parse(agent);
        setAgentData(parsed);
      } catch (e) {
        console.error("Failed to parse agent data", e);
      }
    } else {
      setIsAgentMode(false);
      setAgentData(null);
    }
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;

    async function loadRoleAndBranding() {
      let role = "";
      let userId = "";
      let userFallbackName = "Fortius Infocom";
      let domainBrandName = "";
      let domainLogo = "";
      let domainResolvedIp = "";

      try {
        const infoRes = await fetch("/api/system/domain-info", {
          cache: "no-store",
          credentials: "include",
        });
        if (infoRes.ok) {
          const infoData = await infoRes.json();
          if (!cancelled) {
            if (infoData?.ip) domainResolvedIp = String(infoData.ip).trim();
            if (infoData?.brandName) {
              domainBrandName = String(infoData.brandName).trim();
            }
            if (infoData?.logoUrl) {
              domainLogo = String(infoData.logoUrl).trim();
            }
          }
        }
      } catch {
        // ignore
      }

      try {
        const meRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "include",
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          if (meData?.user) {
            userId = String(meData.user.id || "");
            role = String(meData.user.role || "USER").trim().toUpperCase();
            userFallbackName =
              meData.user.name || meData.user.username || "Fortius Infocom";
          }
        }
      } catch {
        // ignore
      }

      let ownWL: {
        brandName?: string | null;
        logoUrl?: string | null;
        primaryColor?: string | null;
        serverIp?: string | null;
      } | null = null;

      if (userId) {
        try {
          const brRes = await fetch(
            `/api/admin/branding?userId=${encodeURIComponent(userId)}`,
            { cache: "no-store", credentials: "include" }
          );
          if (brRes.ok) {
            const brData = await brRes.json();
            if (brData?.success && brData?.config) {
              ownWL = brData.config;
            }
          }
        } catch {
          // ignore
        }
      }

      if (cancelled) return;

      setUserRole(role);
      setLogoLoadFailed(false);

      const rawResolvedIp =
        domainResolvedIp ||
        (ownWL?.serverIp ? String(ownWL.serverIp).trim() : "");
      const resolvedIp =
        rawResolvedIp === "171.50.181.171" ? "216.24.57.18" : rawResolvedIp;
      if (resolvedIp) {
        setFetchedIp(resolvedIp);
      }

      const resolvedBrandName =
        ownWL?.brandName ||
        domainBrandName ||
        (role === "SUPER_ADMIN" ? "Fortius Infocom" : userFallbackName);

      const resolvedLogoUrl = ownWL?.logoUrl || domainLogo || null;

      setBranding({
        brandName: resolvedBrandName,
        logoUrl: resolvedLogoUrl,
        primaryColor: ownWL?.primaryColor || "#059669",
        serverIp: ownWL?.serverIp || null,
      });
    }

    loadRoleAndBranding();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const effectiveLogoUrl = (brandLogoUrl || branding.logoUrl || "").trim();
  const effectiveBrandName = (
    brandName ||
    branding.brandName ||
    "Fortius Infocom"
  ).trim();

  const rawIp = (
    domainIp ||
    fetchedIp ||
    (branding.serverIp ? String(branding.serverIp).trim() : "")
  ).trim();
  const activeIp = rawIp === "171.50.181.171" ? "216.24.57.18" : rawIp;

  const isChatsActive = pathname.startsWith("/dashboard/chat");

  const isMenuActive = (item: MenuEntry) => {
    if (item.href === "/dashboard") return pathname === "/dashboard";
    if (item.matchPrefix) return pathname.startsWith(item.href);
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const handleChatsClick = () => {
    if (isChatsActive) {
      setChatsOpen((prev) => !prev);
    } else {
      setChatsOpen(true);
    }
  };

  const renderChatsSection = (includeAiChat: boolean) => (
    <div className="space-y-1">
      <div
        onClick={handleChatsClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleChatsClick();
          }
        }}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 cursor-pointer select-none ${
          isChatsActive
            ? "bg-emerald-600 text-white font-semibold shadow-md shadow-emerald-950/60 ring-1 ring-emerald-300/40 translate-x-0.5"
            : "text-slate-300 font-medium hover:bg-slate-800/80 hover:text-white"
        }`}
      >
        <Link
          href="/dashboard/chat"
          onClick={(e) => {
            e.stopPropagation();
            setChatsOpen(true);
          }}
          className="flex items-center gap-3 flex-1 text-left min-w-0"
        >
          {isChatsActive && (
            <span className="w-1 h-4 rounded-full bg-emerald-200 shrink-0" />
          )}
          <MessageSquare
            className={`w-4 h-4 shrink-0 ${
              isChatsActive ? "text-white scale-105" : "text-slate-400"
            }`}
          />
          <span className="truncate">Chats</span>
        </Link>
        <span className="opacity-80 shrink-0">
          {chatsOpen ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </span>
      </div>

      {chatsOpen && (
        <div className="mx-2 p-2 rounded-xl bg-slate-800/85 border border-slate-700/80 space-y-1 text-xs">
          <Link
            href="/dashboard/chat?tab=live"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("waba-chat-tab", { detail: "LIVE_CHAT" })
              );
            }}
            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-700 text-slate-200 font-medium transition"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Live Chat</span>
          </Link>

          <Link
            href="/dashboard/chat?tab=history"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("waba-chat-tab", { detail: "HISTORY" })
              );
            }}
            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-700 text-slate-200 font-medium transition"
          >
            <History className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>History</span>
          </Link>

          {includeAiChat && (
            <Link
              href="/dashboard/chat?tab=ai"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent("waba-chat-tab", { detail: "AI_CHAT" })
                );
              }}
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-700 text-indigo-300 font-medium transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>AI Chat</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );

  const hasAdminAccess =
    Boolean(isReseller) ||
    ["SUPER_ADMIN", "ADMIN", "WHITE_LABEL_RESELLER", "RESELLER", "SUB_RESELLER"].includes(
      userRole
    );

  return (
    <aside className="w-64 shrink-0 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 font-sans min-h-screen">
      <div className="space-y-1">
        <div className="p-4 text-white border-b border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="bg-emerald-600 text-white px-2.5 py-1 rounded text-xs font-extrabold tracking-wide">
              {isAgentMode ? "AGENT" : "WABA"}
            </span>
          </div>

          {effectiveLogoUrl && !isAgentMode && !logoLoadFailed && (
            <div className="bg-white/95 rounded-lg p-2 flex items-center justify-center">
              <img
                src={effectiveLogoUrl}
                alt={effectiveBrandName}
                onError={() => setLogoLoadFailed(true)}
                style={{ maxWidth: "180px", maxHeight: "50px" }}
                className="max-h-10.5 w-auto object-contain"
              />
            </div>
          )}

          {activeIp && !isAgentMode && (
            <div className="text-[11px] font-mono text-emerald-400 truncate">
              IP: {activeIp}
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {isAgentMode ? (
            <>
              {renderChatsSection(false)}

              {agentData?.sendTemplate === true && (
                <Link
                  href="/dashboard/templates"
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 ${
                    pathname.includes("/dashboard/templates")
                      ? "bg-emerald-600 text-white font-semibold shadow-md shadow-emerald-950/60 ring-1 ring-emerald-300/40 translate-x-0.5"
                      : "hover:bg-slate-800/80 text-slate-300 font-medium hover:text-white"
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span className="truncate">Manage Template</span>
                </Link>
              )}

              {agentData?.sendCampaign === true && (
                <Link
                  href="/dashboard/campaigns"
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 ${
                    pathname.includes("/dashboard/campaigns")
                      ? "bg-emerald-600 text-white font-semibold shadow-md shadow-emerald-950/60 ring-1 ring-emerald-300/40 translate-x-0.5"
                      : "hover:bg-slate-800/80 text-slate-300 font-medium hover:text-white"
                  }`}
                >
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span className="truncate">Campaigns &amp; Broadcast</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem("currentAgent");
                  window.location.href = "/agent-signin";
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-red-500/20 text-red-400 text-[13.5px] font-semibold transition mt-5 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Agent Logout</span>
              </button>
            </>
          ) : (
            <>
              {MAIN_MENUS.map((item) => {
                const Icon = item.icon;
                const active = isMenuActive(item);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 ${
                      active
                        ? "bg-emerald-600 text-white font-semibold shadow-md shadow-emerald-950/60 ring-1 ring-emerald-300/40 translate-x-0.5"
                        : "text-slate-300 font-medium hover:bg-slate-800/80 hover:text-white"
                    }`}
                  >
                    {active && (
                      <span className="w-1 h-4 rounded-full bg-emerald-200 shrink-0" />
                    )}
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                        active
                          ? "text-white scale-105"
                          : "text-slate-400 group-hover:text-emerald-400"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}

              {renderChatsSection(true)}

              {hasAdminAccess && (
                <div className="pt-3 mt-3 border-t border-slate-800 space-y-1.5">
                  <div className="px-3.5 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      Admin &amp; Reseller
                    </span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/25 font-bold">
                      ADMIN / RESELLER
                    </span>
                  </div>

                  {ADMIN_RESELLER_MENUS.map((item) => {
                    const Icon = item.icon;
                    const active = isMenuActive(item);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 ${
                          active
                            ? "bg-amber-500 text-slate-950 font-semibold shadow-md shadow-amber-950/50 ring-1 ring-amber-200/50 translate-x-0.5"
                            : "bg-amber-500/5 text-amber-100 font-medium border border-amber-400/20 hover:bg-amber-500/15 hover:text-amber-200"
                        }`}
                      >
                        {active && (
                          <span className="w-1 h-4 rounded-full bg-slate-950 shrink-0" />
                        )}
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                            active
                              ? "text-slate-950 scale-105"
                              : "text-amber-400 group-hover:text-amber-300"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-800 space-y-2">
        {isAgentMode && agentData && (
          <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700 text-xs space-y-0.5">
            <div className="text-emerald-400 font-bold">Agent Account:</div>
            <div className="text-white font-mono truncate">{agentData.name}</div>
            <div className="text-slate-400 text-[10px] truncate">
              {agentData.email}
            </div>
          </div>
        )}
        <div className="text-xs text-slate-500 text-center">
          WABA SaaS Platform v1.0
        </div>
      </div>
    </aside>
  );
}