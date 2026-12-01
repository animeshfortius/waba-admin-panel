"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface SidebarProps {
  domainIp?: string;
  isReseller?: boolean;
}

interface SidebarBranding {
  brandName: string;
  logoUrl?: string | null;
  primaryColor?: string;
}

export default function Sidebar({
  domainIp = "",
  isReseller = false,
}: SidebarProps) {
  const pathname = usePathname();
  const [isAgentMode, setIsAgentMode] = useState(false);
  const [agentData, setAgentData] = useState<any>(null);
  const [userRole, setUserRole] = useState<string>("");
  const [branding, setBranding] = useState<SidebarBranding>({
    brandName: "WABA Cloud",
    logoUrl: null,
    primaryColor: "#059669",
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
      let userFallbackName = "WABA Cloud";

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
              meData.user.name || meData.user.username || "WABA Cloud";
          }
        }
      } catch {
        // ignore
      }

      let ownWL: {
        brandName?: string | null;
        logoUrl?: string | null;
        primaryColor?: string | null;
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

      if (ownWL?.brandName) {
        setBranding({
          brandName: ownWL.brandName,
          logoUrl: ownWL.logoUrl || null,
          primaryColor: ownWL.primaryColor || "#059669",
        });
      } else if (role === "SUPER_ADMIN") {
        setBranding({
          brandName: "Fortius Infocom",
          logoUrl: null,
          primaryColor: "#059669",
        });
      } else {
        setBranding({
          brandName: userFallbackName,
          logoUrl: null,
          primaryColor: "#059669",
        });
      }
    }

    loadRoleAndBranding();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const roleIsReseller =
    isReseller ||
    userRole === "RESELLER" ||
    userRole === "WHITE_LABEL_RESELLER";

  const hasAdminAccess =
    userRole === "SUPER_ADMIN" ||
    userRole === "WHITE_LABEL_RESELLER" ||
    userRole === "RESELLER";

  const headerTitle = isAgentMode
    ? "Agent Portal"
    : branding.brandName || "WABA Cloud";

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 font-sans min-h-screen">
      <div className="space-y-1">
        <div className="p-5 font-bold text-white flex items-center space-x-2.5 border-b border-slate-800">
          {roleIsReseller && !isAgentMode ? (
            <>
              <span className="bg-emerald-600 text-white px-2.5 py-1 rounded text-xs font-extrabold shrink-0 tracking-wide">
                WABA
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  WhatsApp Business API
                </div>
                {domainIp && (
                  <div className="text-[11px] font-mono text-emerald-400 truncate">
                    IP: {domainIp}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {branding.logoUrl && !isAgentMode ? (
                <img
                  src={branding.logoUrl}
                  alt={headerTitle}
                  className="w-8 h-8 rounded-lg object-cover border border-slate-700 shrink-0"
                />
              ) : (
                <span className="bg-emerald-600 text-white px-2 py-1 rounded text-xs font-extrabold shrink-0">
                  WABA
                </span>
              )}
              <div className="min-w-0">
                <div className="text-base font-bold text-white truncate">
                  {headerTitle}
                </div>
                {domainIp && !isAgentMode && (
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    IP: {domainIp}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto text-sm font-medium">
          {isAgentMode ? (
            <>
              <Link
                href="/dashboard/chat"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname.includes("/dashboard/chat")
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>💬</span>
                <span>Live Chat</span>
              </Link>

              {agentData?.sendTemplate === true && (
                <Link
                  href="/dashboard/templates"
                  className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                    pathname.includes("/dashboard/templates")
                      ? "bg-emerald-600 text-white font-bold"
                      : "hover:bg-slate-800 text-slate-300"
                  }`}
                >
                  <span>📄</span>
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
                  <span>📢</span>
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
                <span>🚪</span>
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
                    <span>🛡️</span>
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
                    <span>📈</span>
                    <span>Meta User Reports</span>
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
                <span>🏠</span>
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
                <span>📜</span>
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
                <span>📄</span>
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
                <span>📢</span>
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
                <span>👥</span>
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
                <span>⚡</span>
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
                <span>📊</span>
                <span>Reports</span>
              </Link>

              <Link
                href="/dashboard/chat"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/chat"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>💬</span>
                <span>Live Chat</span>
              </Link>

              <Link
                href="/dashboard/api-docs"
                className={`flex items-center space-x-3 px-4 py-2.5 rounded-lg transition ${
                  pathname === "/dashboard/api-docs"
                    ? "bg-emerald-600 text-white font-bold"
                    : "hover:bg-slate-800 text-slate-300"
                }`}
              >
                <span>🔌</span>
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
                <span>⚙️</span>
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
            <div className="text-slate-400 text-[10px] truncate">{agentData.email}</div>
          </div>
        )}
        <div className="text-xs text-slate-500 text-center">
          WABA SaaS Platform v1.0
        </div>
      </div>
    </aside>
  );
}