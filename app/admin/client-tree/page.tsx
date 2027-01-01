"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";

interface ClientNodeData {
  id: string;
  clientName: string;
  username: string;
  phone: string;
  email: string;
  role: string;
  createdById?: string | null;
  customDomain?: string | null;
  brandName?: string | null;
  actualBalance: number;
  virtualBalance: number;
  createdAt?: string | null;
  expiryDate?: string | null;
  status: string;
}

interface TreeNode extends ClientNodeData {
  depth: number;
  children: TreeNode[];
  descendantCount: number;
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

function formatINR(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateDisplay(val?: string | null, fallback = "N/A"): string {
  if (!val) return fallback;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function isResellerRole(role?: string): boolean {
  const r = String(role || "").toUpperCase();
  return r === "RESELLER" || r === "WHITE_LABEL_RESELLER";
}

function getRoleBadgeStyle(role?: string): {
  label: string;
  badgeClass: string;
  cardBorderClass: string;
} {
  const r = String(role || "USER").toUpperCase();
  if (r === "SUPER_ADMIN") {
    return {
      label: "SUPER ADMIN",
      badgeClass: "bg-purple-50 text-purple-800 border-purple-200",
      cardBorderClass: "border-purple-200/90 bg-purple-50/25",
    };
  }
  if (r === "WHITE_LABEL_RESELLER") {
    return {
      label: "WHITE LABEL RESELLER",
      badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
      cardBorderClass: "border-indigo-200/90 bg-indigo-50/20",
    };
  }
  if (r === "RESELLER") {
    return {
      label: "RESELLER",
      badgeClass: "bg-emerald-50 text-[#043629] border-emerald-200",
      cardBorderClass: "border-emerald-200/90 bg-[#f3f7f5]/60",
    };
  }
  return {
    label: "USER",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    cardBorderClass: "border-slate-200/90 bg-white",
  };
}

export default function ClientTreePage() {
  const [clients, setClients] = useState<ClientNodeData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [currentUserId, setCurrentUserId] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const fallbackRole =
      localStorage.getItem("userRole") ||
      localStorage.getItem("adminRole") ||
      "SUPER_ADMIN";
    const fallbackId =
      localStorage.getItem("userId") || localStorage.getItem("adminId") || "";

    setCurrentUserRole(fallbackRole);
    setCurrentUserId(fallbackId);

    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          if (data.user.id) setCurrentUserId(data.user.id);
          if (data.user.role)
            setCurrentUserRole(String(data.user.role).toUpperCase());
        }
      })
      .catch(() => {});

    fetch("/api/admin/users", { cache: "no-store", credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        const userList = data.users || (Array.isArray(data) ? data : []);
        if (Array.isArray(userList)) {
          const formattedClients: ClientNodeData[] = userList.map((u: any) => ({
            id: String(u.id),
            clientName: u.name || u.username || "N/A",
            username: u.username || u.name || "N/A",
            phone: u.phone || "N/A",
            email: u.email || "N/A",
            role: String(u.role || "USER").toUpperCase(),
            createdById: u.createdById ? String(u.createdById) : null,
            customDomain: u.whiteLabelConfig?.domain || null,
            brandName: u.whiteLabelConfig?.brandName || null,
            actualBalance: Number(u.actualBalance ?? 0),
            virtualBalance: Number(u.virtualBalance ?? 0),
            createdAt: u.createdAt || null,
            expiryDate: u.expiryDate || null,
            status: u.status || "Active",
          }));
          setClients(formattedClients);

          const initialExpanded: Record<string, boolean> = {};
          formattedClients.forEach((c) => {
            if (isResellerRole(c.role) || c.role === "SUPER_ADMIN") {
              initialExpanded[c.id] = true;
            }
          });
          setExpandedIds(initialExpanded);
        }
      })
      .catch((err) => {
        console.error("Error fetching users for client tree:", err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const normalizedRole = String(currentUserRole || "").toUpperCase();
  const isSuperAdminViewer = normalizedRole === "SUPER_ADMIN";

  const scopedClients = useMemo(() => {
    return clients.filter((c) => {
      if (!isSuperAdminViewer && c.role === "SUPER_ADMIN") {
        return false;
      }
      if (isResellerRole(normalizedRole) && currentUserId) {
        const isSelf = c.id === currentUserId;
        const isDirectChild = c.createdById === currentUserId;
        const isNestedChild = clients.some(
          (parent) =>
            parent.id === c.createdById && parent.createdById === currentUserId
        );
        if (!isSelf && !isDirectChild && !isNestedChild) {
          return false;
        }
      }
      return true;
    });
  }, [clients, normalizedRole, isSuperAdminViewer, currentUserId]);

  const { treeRoots, matchedIds, ancestorIdsToExpand } = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const matched = new Set<string>();
    const ancestorsToExpand = new Set<string>();

    const byId = new Map<string, ClientNodeData>();
    scopedClients.forEach((c) => byId.set(c.id, c));

    const childrenMap = new Map<string, ClientNodeData[]>();
    scopedClients.forEach((c) => {
      const pid =
        c.createdById && byId.has(c.createdById) ? c.createdById : "__ROOT__";
      const arr = childrenMap.get(pid) || [];
      arr.push(c);
      childrenMap.set(pid, arr);
    });

    const roleOrder: Record<string, number> = {
      SUPER_ADMIN: 0,
      WHITE_LABEL_RESELLER: 1,
      RESELLER: 2,
      USER: 3,
    };

    const sortNodes = (list: ClientNodeData[]) =>
      [...list].sort((a, b) => {
        const rDiff = (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9);
        if (rDiff !== 0) return rDiff;
        return a.clientName.localeCompare(b.clientName);
      });

    scopedClients.forEach((c) => {
      const matchesSearch =
        !q ||
        c.clientName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        String(c.customDomain || "").toLowerCase().includes(q) ||
        String(c.brandName || "").toLowerCase().includes(q);

      const matchesRole = roleFilter === "ALL" || c.role === roleFilter;

      if (matchesSearch && matchesRole) {
        matched.add(c.id);
        let currParentId = c.createdById || null;
        const visited = new Set<string>([c.id]);
        while (
          currParentId &&
          byId.has(currParentId) &&
          !visited.has(currParentId)
        ) {
          visited.add(currParentId);
          ancestorsToExpand.add(currParentId);
          currParentId = byId.get(currParentId)?.createdById || null;
        }
      }
    });

    const hasActiveFilter = Boolean(q) || roleFilter !== "ALL";

    const buildNode = (
      item: ClientNodeData,
      depth: number,
      visited: Set<string>
    ): TreeNode | null => {
      if (visited.has(item.id)) return null;
      const nextVisited = new Set(visited);
      nextVisited.add(item.id);

      const rawChildren = sortNodes(childrenMap.get(item.id) || []);
      const childTreeNodes: TreeNode[] = [];

      for (const child of rawChildren) {
        const builtChild = buildNode(child, depth + 1, nextVisited);
        if (builtChild) {
          childTreeNodes.push(builtChild);
        }
      }

      const selfMatches = matched.has(item.id);
      const hasMatchingDescendant = childTreeNodes.length > 0;

      if (hasActiveFilter && !selfMatches && !hasMatchingDescendant) {
        return null;
      }

      const totalDescendants = childTreeNodes.reduce(
        (sum, ch) => sum + 1 + ch.descendantCount,
        0
      );

      return {
        ...item,
        depth,
        children: childTreeNodes,
        descendantCount: totalDescendants,
      };
    };

    const rootCandidates = sortNodes(childrenMap.get("__ROOT__") || []);
    const roots: TreeNode[] = [];
    for (const rc of rootCandidates) {
      const built = buildNode(rc, 0, new Set());
      if (built) roots.push(built);
    }

    return {
      treeRoots: roots,
      matchedIds: matched,
      ancestorIdsToExpand: ancestorsToExpand,
    };
  }, [scopedClients, searchTerm, roleFilter]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? true),
    }));
  }, []);

  const expandAll = useCallback(() => {
    const next: Record<string, boolean> = {};
    scopedClients.forEach((c) => {
      next[c.id] = true;
    });
    setExpandedIds(next);
  }, [scopedClients]);

  const collapseAll = useCallback(() => {
    const next: Record<string, boolean> = {};
    scopedClients.forEach((c) => {
      next[c.id] = false;
    });
    setExpandedIds(next);
  }, [scopedClients]);

  const renderTreeNode = (node: TreeNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded =
      ancestorIdsToExpand.has(node.id) || (expandedIds[node.id] ?? true);
    const badge = getRoleBadgeStyle(node.role);
    const isHighlighted =
      (Boolean(searchTerm.trim()) || roleFilter !== "ALL") &&
      matchedIds.has(node.id);

    return (
      <div key={node.id} className="relative">
        <div
          className={`rounded-xl border p-3.5 transition shadow-[0_2px_10px_rgba(4,54,41,0.03)] ${
            badge.cardBorderClass
          } ${
            isHighlighted
              ? "ring-2 ring-emerald-600 border-emerald-600"
              : ""
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleExpand(node.id)}
                  className="mt-0.5 w-6 h-6 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-[#043629] font-black flex items-center justify-center text-xs shrink-0 cursor-pointer transition"
                  title={isExpanded ? "Collapse branch" : "Expand branch"}
                >
                  {isExpanded ? "−" : "+"}
                </button>
              ) : (
                <span className="mt-2 w-2.5 h-2.5 rounded-full bg-emerald-400/70 shrink-0 ml-1.5 mr-1" />
              )}

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-slate-950 text-sm tracking-tight">
                    {node.clientName}
                  </span>
                  {node.username && node.username !== node.clientName && (
                    <span
                      className="text-[11px] text-slate-500"
                      style={MONO_FONT}
                    >
                      @{node.username}
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold tracking-wide ${badge.badgeClass}`}
                  >
                    {badge.label}
                  </span>
                  {hasChildren && (
                    <span
                      className="px-2.5 py-0.5 rounded-full bg-white text-[#043629] border border-slate-200 text-[10px] font-bold tabular-nums"
                      style={MONO_FONT}
                    >
                      {node.children.length} direct · {node.descendantCount}{" "}
                      total under
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                  {node.phone && node.phone !== "N/A" && (
                    <span className="tabular-nums" style={MONO_FONT}>
                      +{node.phone.replace(/^\+/, "")}
                    </span>
                  )}
                  {node.email && node.email !== "N/A" && (
                    <span>{node.email}</span>
                  )}
                  {node.customDomain && (
                    <span
                      className="text-emerald-800 font-semibold"
                      style={MONO_FONT}
                    >
                      🌐 {node.customDomain}
                    </span>
                  )}
                  {node.brandName && (
                    <span className="text-slate-700 font-semibold">
                      Brand: {node.brandName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 ml-auto">
              <div
                className="text-right text-[11px] bg-white px-3 py-1.5 rounded-xl border border-slate-200/85 tabular-nums"
                style={MONO_FONT}
              >
                <div className="text-emerald-700 font-bold">
                  Actual: {formatINR(node.actualBalance)}
                </div>
                <div className="text-sky-700 font-bold">
                  Virtual: {formatINR(node.virtualBalance)}
                </div>
              </div>

              <div className="text-right text-[10px] text-slate-500 hidden sm:block">
                <div className="text-emerald-700 font-extrabold">
                  ✔ {node.status}
                </div>
                <div className="tabular-nums" style={MONO_FONT}>
                  Exp: {formatDateDisplay(node.expiryDate)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="ml-4 sm:ml-6 pl-4 sm:pl-5 mt-2.5 border-l-2 border-emerald-200/90 space-y-2.5">
            {node.children.map((child) => renderTreeNode(child))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] w-full max-w-none min-w-0 space-y-4 p-4 sm:p-6 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Top Header */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 w-full px-5 py-4 bg-white/95 backdrop-blur flex flex-wrap justify-between items-center gap-3 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={TOP_BAR_GRADIENT}
        />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>Admin Home › Client Hierarchy Tree</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Account &amp; Reseller Hierarchy Tree
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Visual hierarchy showing accounts under Admin, White-Label
            Resellers, Resellers, and nested sub-accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <Link
            href="/admin/client-list"
            className="border border-slate-200 px-3.5 py-2 rounded-xl font-extrabold text-[#043629] hover:bg-emerald-50 bg-[#f3f7f5] transition"
          >
            📋 List View
          </Link>
          <Link
            href="/admin"
            className="border border-slate-200 px-3.5 py-2 rounded-xl font-extrabold text-[#043629] hover:bg-emerald-50 bg-[#f3f7f5] transition"
          >
            ⬅ Back to Admin Hub
          </Link>
        </div>
      </header>

      {/* Main Hierarchy Card */}
      <div className={`${CARD_CLASS} w-full overflow-hidden relative`}>
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={TOP_BAR_GRADIENT}
        />

        <div className="p-4 bg-[#f3f7f5] border-b border-slate-200/85 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black text-[#043629]">
              🌲 Hierarchy Tree
            </span>
            <span
              className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 tabular-nums"
              style={MONO_FONT}
            >
              {scopedClients.length} Accounts
            </span>
            <button
              type="button"
              onClick={expandAll}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 text-[11px] font-extrabold text-[#043629] cursor-pointer transition"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 text-[11px] font-extrabold text-[#043629] cursor-pointer transition"
            >
              Collapse All
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search account, role, email, phone, domain..."
              className="border border-slate-200 rounded-xl px-3 py-2 bg-white text-xs text-slate-800 focus:outline-none focus:border-emerald-600 min-w-[230px]"
            />

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="border border-emerald-500/80 rounded-xl px-3 py-2 bg-white text-xs font-bold text-[#043629] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Roles</option>
              {isSuperAdminViewer && (
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              )}
              <option value="WHITE_LABEL_RESELLER">WHITE_LABEL_RESELLER</option>
              <option value="RESELLER">RESELLER</option>
              <option value="USER">USER</option>
            </select>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {loading ? (
            <div className="p-10 text-center text-slate-400 font-semibold">
              Loading account hierarchy tree...
            </div>
          ) : treeRoots.length === 0 ? (
            <div className="p-10 text-center text-slate-400 font-semibold">
              No matching hierarchy accounts found.
            </div>
          ) : (
            <div className="space-y-4">
              {treeRoots.map((root) => renderTreeNode(root))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}