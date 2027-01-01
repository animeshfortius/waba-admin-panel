"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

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
  const [chatsOpen, setChatsOpen] = useState(
    pathname.startsWith("/dashboard/chat")
  );
  const [commerceOpen, setCommerceOpen] = useState(
    pathname.startsWith("/dashboard/commerce")
  );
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
    if (pathname.startsWith("/dashboard/commerce")) {
      setCommerceOpen(true);
    }
    if (pathname.startsWith("/dashboard/chat")) {
      setChatsOpen(true);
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
  const isCommerceActive = pathname.startsWith("/dashboard/commerce");

  const handleChatsClick = () => {
    if (isChatsActive) {
      setChatsOpen((prev) => !prev);
    } else {
      setChatsOpen(true);
    }
  };

  const handleCommerceClick = () => {
    if (isCommerceActive) {
      setCommerceOpen((prev) => !prev);
    } else {
      setCommerceOpen(true);
    }
  };

  const navItemClass = (active: boolean) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] uppercase tracking-[0.06em] border transition-all duration-150 ${
      active
        ? "bg-[#f3f7f5] text-[#043629] border-white font-extrabold shadow-[0_6px_16px_rgba(0,0,0,0.22)]"
        : "bg-white/[0.04] border-emerald-200/12 text-emerald-50/90 font-bold hover:bg-white/14 hover:border-emerald-200/25 hover:text-white"
    }`;

  const renderCommerceSection = () => (
    <div className="space-y-1.5">
      <div
        onClick={handleCommerceClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleCommerceClick();
          }
        }}
        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[12px] uppercase tracking-[0.06em] border transition-all duration-150 cursor-pointer select-none ${
          isCommerceActive
            ? "bg-[#f3f7f5] text-[#043629] border-white font-extrabold shadow-[0_6px_16px_rgba(0,0,0,0.22)]"
            : "bg-white/[0.04] border-emerald-200/12 text-emerald-50/90 font-bold hover:bg-white/14 hover:border-emerald-200/25 hover:text-white"
        }`}
        style={UI_FONT}
      >
        <Link
          href="/dashboard/commerce"
          onClick={(e) => {
            e.stopPropagation();
            setCommerceOpen(true);
          }}
          className="flex items-center gap-3 flex-1 text-left"
        >
          <span className="text-base leading-none">🛍️</span>
          <span>Catalogs</span>
        </Link>
        <span className="text-xs font-black opacity-85">
          {commerceOpen ? "▾" : "▸"}
        </span>
      </div>

      {commerceOpen && (
        <div className="p-2 rounded-xl bg-[#011c15]/85 border border-emerald-200/15 space-y-1 text-[11.5px] font-bold tracking-[0.04em]">
          <Link
            href="/dashboard/commerce/catalogs"
            className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg transition ${
              pathname.startsWith("/dashboard/commerce/catalogs")
                ? "bg-emerald-400/20 text-emerald-200 font-extrabold"
                : "hover:bg-white/10 text-emerald-50/85"
            }`}
          >
            <span>🏪</span>
            <span>Manage Catalog</span>
          </Link>

          <Link
            href="/dashboard/commerce/activity"
            className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg transition ${
              pathname.startsWith("/dashboard/commerce/activity")
                ? "bg-emerald-400/20 text-emerald-200 font-extrabold"
                : "hover:bg-white/10 text-emerald-50/85"
            }`}
          >
            <span>📊</span>
            <span>Catalog Activity</span>
          </Link>
        </div>
      )}
    </div>
  );

  const renderChatsSection = (includeAiChat: boolean) => (
    <div className="space-y-1.5">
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
        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[12px] uppercase tracking-[0.06em] border transition-all duration-150 cursor-pointer select-none ${
          isChatsActive
            ? "bg-[#f3f7f5] text-[#043629] border-white font-extrabold shadow-[0_6px_16px_rgba(0,0,0,0.22)]"
            : "bg-white/[0.04] border-emerald-200/12 text-emerald-50/90 font-bold hover:bg-white/14 hover:border-emerald-200/25 hover:text-white"
        }`}
        style={UI_FONT}
      >
        <Link
          href="/dashboard/chat"
          onClick={(e) => {
            e.stopPropagation();
            setChatsOpen(true);
          }}
          className="flex items-center gap-3 flex-1 text-left"
        >
          <span className="text-base leading-none">💬</span>
          <span>Chats</span>
        </Link>
        <span className="text-xs font-black opacity-85">
          {chatsOpen ? "▾" : "▸"}
        </span>
      </div>

      {chatsOpen && (
        <div className="p-2 rounded-xl bg-[#011c15]/85 border border-emerald-200/15 space-y-1 text-[11.5px] font-bold tracking-[0.04em]">
          <Link
            href="/dashboard/chat?tab=live"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("waba-chat-tab", { detail: "LIVE_CHAT" })
              );
            }}
            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-emerald-50/90 transition"
          >
            <span>🟢</span>
            <span>Live Chat</span>
          </Link>

          <Link
            href="/dashboard/chat?tab=history"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("waba-chat-tab", { detail: "HISTORY" })
              );
            }}
            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-emerald-50/90 transition"
          >
            <span>🕒</span>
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
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-emerald-200 transition"
            >
              <span>🤖</span>
              <span>AI Chat</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );

  const hasAdminAccess =
    Boolean(isReseller) ||
    [
      "SUPER_ADMIN",
      "ADMIN",
      "WHITE_LABEL_RESELLER",
      "RESELLER",
      "SUB_RESELLER",
    ].includes(userRole);

  return (
    <aside
      data-panel-sidebar="true"
      className="w-64 shrink-0 text-emerald-50 flex flex-col justify-between border-r border-emerald-200/15 min-h-screen p-3 gap-3 relative overflow-hidden"
      style={{
        backgroundColor: "#043629",
        backgroundImage:
          "radial-gradient(circle at 25% 0%, rgba(16, 185, 129, 0.24), transparent 55%), linear-gradient(180deg, #032d22 0%, #064e3b 58%, #043629 100%)",
        ...UI_FONT,
      }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />

      <div className="space-y-3 pt-0.5">
        {/* Top Brand Box */}
        <div className="p-3.5 rounded-2xl bg-[#02241b]/70 border border-emerald-200/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="bg-emerald-400/20 border border-emerald-300/35 text-emerald-100 px-2.5 py-1 rounded-md text-[11px] font-black tracking-[0.12em] uppercase">
              {isAgentMode ? "AGENT" : "WABA"}
            </span>
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          </div>

          {effectiveLogoUrl && !isAgentMode && !logoLoadFailed && (
            <div className="bg-white rounded-xl p-2 flex items-center justify-center shadow-[0_6px_22px_rgba(4,54,41,0.08)] border border-slate-200/85">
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
            <div
              className="text-[11px] font-semibold text-emerald-200/90 truncate tabular-nums bg-black/20 px-2.5 py-1 rounded-lg border border-emerald-200/10"
              style={MONO_FONT}
            >
              IP: {activeIp}
            </div>
          )}
        </div>

        {/* Main Navigation Box */}
        <nav className="p-2.5 rounded-2xl bg-[#02241b]/65 border border-emerald-200/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_28px_rgba(0,0,0,0.24)] space-y-1.5 overflow-y-auto">
          <div className="px-2 pb-1 text-[10px] font-black uppercase tracking-[0.14em] text-emerald-300/80">
            Navigation
          </div>

          {isAgentMode ? (
            <>
              {renderChatsSection(false)}

              {agentData?.sendTemplate === true && (
                <Link
                  href="/dashboard/templates"
                  className={navItemClass(pathname.includes("/dashboard/templates"))}
                >
                  <span className="text-base leading-none">📄</span>
                  <span>Manage Template</span>
                </Link>
              )}

              {agentData?.sendCampaign === true && (
                <Link
                  href="/dashboard/campaigns"
                  className={navItemClass(pathname.includes("/dashboard/campaigns"))}
                >
                  <span className="text-base leading-none">📢</span>
                  <span>Campaigns &amp; Broadcast</span>
                </Link>
              )}

              {agentData?.manageCatalog === true && (
                <Link
                  href="/dashboard/commerce/catalogs"
                  className={navItemClass(
                    pathname.startsWith("/dashboard/commerce")
                  )}
                >
                  <span className="text-base leading-none">🛍️</span>
                  <span>Catalogs</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem("currentAgent");
                  window.location.href = "/agent-signin";
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/25 hover:bg-rose-500/25 text-rose-200 text-[12px] uppercase tracking-[0.06em] font-extrabold transition mt-3 cursor-pointer"
              >
                <span className="text-base leading-none">🚪</span>
                <span>Agent Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/dashboard"
                className={navItemClass(pathname === "/dashboard")}
              >
                <span className="text-base leading-none">🏠</span>
                <span>Dashboard</span>
              </Link>

              <Link
                href="/dashboard/configuration"
                className={navItemClass(pathname === "/dashboard/configuration")}
              >
                <span className="text-base leading-none">⚙️</span>
                <span>Configuration</span>
              </Link>

              <Link
                href="/dashboard/credit-history"
                className={navItemClass(pathname === "/dashboard/credit-history")}
              >
                <span className="text-base leading-none">📜</span>
                <span>Wallet Recharge History</span>
              </Link>

              <Link
                href="/dashboard/api-docs"
                className={navItemClass(pathname === "/dashboard/api-docs")}
              >
                <span className="text-base leading-none">🔌</span>
                <span>API Keys &amp; Docs</span>
              </Link>

              <Link
                href="/dashboard/templates"
                className={navItemClass(pathname === "/dashboard/templates")}
              >
                <span className="text-base leading-none">📄</span>
                <span>Manage Template</span>
              </Link>

              <Link
                href="/dashboard/campaigns"
                className={navItemClass(pathname === "/dashboard/campaigns")}
              >
                <span className="text-base leading-none">📢</span>
                <span>Campaigns &amp; Broadcast</span>
              </Link>

              {renderCommerceSection()}

              <Link
                href="/dashboard/agents"
                className={navItemClass(pathname === "/dashboard/agents")}
              >
                <span className="text-base leading-none">👥</span>
                <span>Agents</span>
              </Link>

              <Link
                href="/dashboard/automation"
                className={navItemClass(pathname === "/dashboard/automation")}
              >
                <span className="text-base leading-none">⚡</span>
                <span>Automation &amp; Chatbot</span>
              </Link>

              <Link
                href="/dashboard/reports"
                className={navItemClass(pathname === "/dashboard/reports")}
              >
                <span className="text-base leading-none">📊</span>
                <span>Reports</span>
              </Link>

              {renderChatsSection(true)}
            </>
          )}
        </nav>

        {/* Management Suite Box */}
        {!isAgentMode && hasAdminAccess && (
          <div className="p-2.5 rounded-2xl bg-[#02241b]/65 border border-amber-300/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_24px_rgba(0,0,0,0.22)] space-y-1.5">
            <div className="px-2 pb-1 text-[10px] font-black uppercase tracking-[0.14em] text-amber-300">
              Management Suite
            </div>

            <Link
              href="/admin"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] uppercase tracking-[0.06em] border transition-all ${
                pathname.startsWith("/admin")
                  ? "bg-amber-400 text-[#042f24] border-amber-300 font-extrabold shadow-md"
                  : "bg-amber-400/[0.06] border-amber-300/15 text-amber-100/95 font-bold hover:bg-amber-400/15 hover:text-amber-200"
              }`}
            >
              <span className="text-base leading-none">🛡️</span>
              <span>Admin Panel</span>
            </Link>

            <Link
              href="/dashboard/clients-wallet-history"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] uppercase tracking-[0.06em] border transition-all ${
                pathname === "/dashboard/clients-wallet-history"
                  ? "bg-amber-400 text-[#042f24] border-amber-300 font-extrabold shadow-md"
                  : "bg-amber-400/[0.06] border-amber-300/15 text-amber-100/95 font-bold hover:bg-amber-400/15 hover:text-amber-200"
              }`}
            >
              <span className="text-base leading-none">💳</span>
              <span>Clients Wallet History</span>
            </Link>

            <Link
              href="/dashboard/meta-reports"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] uppercase tracking-[0.06em] border transition-all ${
                pathname === "/dashboard/meta-reports"
                  ? "bg-amber-400 text-[#042f24] border-amber-300 font-extrabold shadow-md"
                  : "bg-amber-400/[0.06] border-amber-300/15 text-amber-100/95 font-bold hover:bg-amber-400/15 hover:text-amber-200"
              }`}
            >
              <span className="text-base leading-none">📈</span>
              <span>Meta User Reports</span>
            </Link>

            <Link
              href="/dashboard/refund-status"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] uppercase tracking-[0.06em] border transition-all ${
                pathname === "/dashboard/refund-status"
                  ? "bg-amber-400 text-[#042f24] border-amber-300 font-extrabold shadow-md"
                  : "bg-amber-400/[0.06] border-amber-300/15 text-amber-100/95 font-bold hover:bg-amber-400/15 hover:text-amber-200"
              }`}
            >
              <span className="text-base leading-none">💸</span>
              <span>Refund Status</span>
            </Link>
          </div>
        )}
      </div>

      {/* Footer Box */}
      <div className="p-3 rounded-2xl bg-[#02241b]/65 border border-emerald-200/15 space-y-2">
        {isAgentMode && agentData && (
          <div className="bg-black/25 p-2.5 rounded-xl border border-emerald-200/15 text-xs space-y-0.5">
            <div className="text-emerald-300 font-extrabold uppercase tracking-wider">
              Agent Account
            </div>
            <div
              className="text-white font-semibold truncate tabular-nums"
              style={MONO_FONT}
            >
              {agentData.name}
            </div>
            <div className="text-emerald-100/70 text-[10px] truncate">
              {agentData.email}
            </div>
          </div>
        )}
        <div className="text-[10.5px] font-extrabold tracking-[0.1em] uppercase text-emerald-200/75 text-center">
          WABA SaaS Platform v1.0
        </div>
      </div>
    </aside>
  );
}