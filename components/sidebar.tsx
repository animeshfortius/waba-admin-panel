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

export default function Sidebar({
  domainIp = "",
  isReseller = false,
  brandLogoUrl = "",
  brandName = "",
}: SidebarProps) {
  const pathname = usePathname();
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

  const handleChatsClick = () => {
    if (isChatsActive) {
      setChatsOpen((prev) => !prev);
    } else {
      setChatsOpen(true);
    }
  };

  const renderChatsSection = (includeAiChat: boolean) => (
    <div className="space-y-1">
      <button
        type="button"
        onClick={handleChatsClick}
        className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg transition cursor-pointer ${
          isChatsActive
            ? "bg-emerald-600 text-white font-bold"
            : "hover:bg-slate-800 text-slate-300"
        }`}
      >
        <Link
          href="/dashboard/chat"
          onClick={(e) => {
            e.stopPropagation();
            handleChatsClick();
          }}
          className="flex items-center space-x-3 flex-1 text-left"
        >
          <span>{"\uD83D\uDCAC"}</span>
          <span>Chats</span>
        </Link>
        <span className="text-xs opacity-80">{chatsOpen ? "▾" : "▸"}</span>
      </button>

      {chatsOpen && (
        <div className="mx-2 p-2 rounded-lg bg-slate-800/80 border border-slate-700/80 space-y-1 text-xs">
          <Link
            href="/dashboard/chat?tab=live"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("waba-chat-tab", { detail: "LIVE_CHAT" })
              );
            }}
            className="flex items-center space-x-2 px-2.5 py-1.5 rounded-md hover:bg-slate-700 text-slate-200 transition"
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
            className="flex items-center space-x-2 px-2.5 py-1.5 rounded-md hover:bg-slate-700 text-slate-200 transition"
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
              className="flex items-center space-x-2 px-2.5 py-1.5 rounded-md hover:bg-slate-700 text-indigo-300 transition"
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
    userRole === "SUPER_ADMIN" ||
    userRole === "WHITE_LABEL_RESELLER" ||
    userRole === "RESELLER";

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 font-sans min-h-screen">
      <div className="space-y-1">
        <div className="p-5 text-white border-b border-slate-800 space-y-2.5">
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
                className="max-h-[42px] w-auto object-contain"
              />
            </div>
          )}

          {activeIp && !isAgentMode && (
            <div className="text-[11px] font-mono text-emerald-400 truncate">
              IP: {activeIp}
            </div>
          )}
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto text-sm font-medium">
          {isAgentMode ? (
            <>
              {renderChatsSection(false)}

              {agentData?.sendTemplate === true && (
                <Link
                  href="/dashboard/templates"
                  className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                    pathname.includes("/dashboard/templates")
                      ? "bg-emerald-600 text-white font-bold"
                      : "hover:bg-slate-800 text-slate-300"
                  }`}
                >
                  <span>{"\uD83D\uDCC4"}</span>
                  <span>Manage Template</span>
                </Link>
              )}

              {agentData?.sendCampaign === true && (
                <Link
                  href="/dashboard/campaigns"
                  className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                    pathname.includes("/dashboard/campaigns")
                      ? "bg-emerald-600 text-white font-bold"
                      : "hover:bg-slate-800 text-slate-300"
                  }`}
                >
                  <span>{"\uD83D\uDCE2"}</span>
                  <span>Campaigns & Broadcast</span>
                </Link>
              )}

              <button
                onClick={() => {
                  localStorage.removeItem("currentAgent");
                  window.location.href = "/agent-signin";
                }}
                className="w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg hover:bg-red-500/20 text-red-400 font-bold transition mt-6 cursor-pointer"
              >
                <span>{"\uD83D\uDEAA"}</span>
                <span>Agent Logout</span>
              </button>
            </>
          ) : (
            <>
              {hasAdminAccess && (
                <>
                  <Link
                    href="/admin"
                    className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                      pathname.startsWith("/admin")
                        ? "bg-indigo-600 text-white font-bold"
                        : "hover:bg-slate-800 text-indigo-300"
                    }`}
                  >
                    <span>{"\uD83D\uDEE1\uFE0F"}</span>
                    <span>Admin Panel</span>
                  </Link>

                  <Link
                    href="/dashboard/meta-reports"
                    className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                      pathname === "/dashboard/meta-reports"
                        ? "bg-cyan-600 text-white font-bold"
                        : "hover:bg-slate-800 text-cyan-300"
                    }`}
                  >
                    <span>{"\uD83D\uDCC8"}</span>
                    <span>Meta User Reports</span>
                  </Link>

                  <Link
                    href="/dashboard/refund-status"
                    className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                      pathname === "/dashboard/refund-status"
                        ? "bg-emerald-600 text-white font-bold"
                        : "hover:bg-slate-800 text-emerald-300"
                    }`}
                  >
                    <span>{"\uD83D\uDCB8"}</span>
                    <span>Refund Status</span>
                  </Link>
                </>
              )}

              <Link
                href="/dashboard"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\uD83C\uDFE0"}</span>
                <span>Dashboard</span>
              </Link>

              <Link
                href="/dashboard/credit-history"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/credit-history"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\uD83D\uDCDC"}</span>
                <span>Credit History</span>
              </Link>

              <Link
                href="/dashboard/templates"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/templates"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\uD83D\uDCC4"}</span>
                <span>Manage Template</span>
              </Link>

              <Link
                href="/dashboard/campaigns"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/campaigns"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\uD83D\uDCE2"}</span>
                <span>Campaigns & Broadcast</span>
              </Link>

              <Link
                href="/dashboard/agents"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/agents"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\uD83D\uDC65"}</span>
                <span>Agents</span>
              </Link>

              <Link
                href="/dashboard/automation"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/automation"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\u26A1"}</span>
                <span>Automation & Chatbot</span>
              </Link>

              <Link
                href="/dashboard/reports"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/reports"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\uD83D\uDCCA"}</span>
                <span>Reports</span>
              </Link>

              {renderChatsSection(true)}

              <Link
                href="/dashboard/api-docs"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/api-docs"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\uD83D\uDD0C"}</span>
                <span>API Keys & Docs</span>
              </Link>

              <Link
                href="/dashboard/configuration"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/configuration"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>{"\u2699\uFE0F"}</span>
                <span>Configuration</span>
              </Link>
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