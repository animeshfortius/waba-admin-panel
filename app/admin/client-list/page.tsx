"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";

interface ClientRow {
  id: string;
  clientName: string;
  phone: string;
  email: string;
  role: string;
  createdById?: string | null;
  isWhiteLabel?: boolean;
  customDomain?: string | null;
  actualBalance: number;
  virtualBalance: number;
  createdAt?: string | null;
  expiryDate?: string | null;
  isActive: boolean;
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

export default function ClientListPage() {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fallbackRole =
      localStorage.getItem("userRole") ||
      localStorage.getItem("adminRole") ||
      "";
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
        if (data?.success && Array.isArray(data.users)) {
          const formattedClients: ClientRow[] = data.users.map((u: any) => ({
            id: u.id,
            clientName: u.name || u.username || "User",
            phone: u.phone || "N/A",
            email: u.email || "N/A",
            role: String(u.role || "USER").toUpperCase(),
            createdById: u.createdById || null,
            isWhiteLabel: Boolean(u.isWhiteLabel),
            customDomain: u.whiteLabelConfig?.domain || null,
            actualBalance: Number(u.actualBalance ?? 0),
            virtualBalance: Number(u.virtualBalance ?? 0),
            createdAt: u.createdAt || null,
            expiryDate: u.expiryDate || null,
            isActive:
              u.isActive !== undefined
                ? Boolean(u.isActive)
                : String(u.status || "Active").toLowerCase() !== "inactive",
          }));
          setClients(formattedClients);
        }
      })
      .catch((err) => console.error("Error fetching users:", err))
      .finally(() => setLoading(false));
  }, []);

  const normalizedRole = String(currentUserRole || "").trim().toUpperCase();
  const isSuperAdminViewer = normalizedRole === "SUPER_ADMIN";
  const canDelete = isSuperAdminViewer;

  const visibleClients = useMemo(() => {
    return clients.filter((c) => {
      if (!isSuperAdminViewer && c.role === "SUPER_ADMIN") {
        return false;
      }

      if (isResellerRole(normalizedRole) && currentUserId) {
        const isOwned =
          c.createdById === currentUserId || c.id === currentUserId;
        if (!isOwned) return false;
      }

      if (roleFilter !== "ALL" && c.role !== roleFilter) {
        return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const match =
          c.clientName.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.customDomain && c.customDomain.toLowerCase().includes(q));
        if (!match) return false;
      }

      return true;
    });
  }, [
    clients,
    normalizedRole,
    isSuperAdminViewer,
    currentUserId,
    roleFilter,
    searchTerm,
  ]);

  const handleDeleteUser = async (userId: string) => {
    if (!canDelete) {
      alert("Only Super Admin has permission to delete this account.");
      return;
    }

    if (
      !confirm(
        "Are you sure you want to permanently delete this user account?"
      )
    )
      return;

    try {
      const res = await fetch("/api/admin/users/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId,
          requesterId: currentUserId,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success !== false) {
        alert(data.message || "User deleted successfully.");
        setClients((prev) => prev.filter((c) => c.id !== userId));
      } else {
        alert(
          data.error ||
            data.message ||
            "You do not have permission to delete this account."
        );
      }
    } catch (err) {
      console.error("Delete request failed:", err);
      alert("Unable to connect to server.");
    }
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
            <span>Admin Home › Client List</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Client List Management
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-800 tabular-nums"
            style={MONO_FONT}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            {visibleClients.length} Clients
          </span>
          <Link
            href="/admin"
            className="border border-slate-200 px-3.5 py-2 rounded-xl font-extrabold text-[#043629] hover:bg-emerald-50 bg-[#f3f7f5] transition"
          >
            ⬅ Back to Admin Hub
          </Link>
        </div>
      </header>

      {/* Main Table Card */}
      <div
        className={`${CARD_CLASS} w-full overflow-hidden relative`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={TOP_BAR_GRADIENT}
        />

        <div className="p-4 bg-[#f3f7f5] border-b border-slate-200/85 flex flex-wrap items-center justify-between gap-3">
          <div className="font-black text-[#043629] flex items-center gap-1.5">
            <span>🎛️</span>
            <span>Filter Records</span>
            <span
              className="tabular-nums text-emerald-800"
              style={MONO_FONT}
            >
              ({visibleClients.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, email, phone, domain..."
              className="border border-slate-200 rounded-xl px-3 py-2 bg-white text-xs text-slate-800 focus:outline-none focus:border-emerald-600 min-w-[220px]"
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

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f3f7f5] text-[#043629] uppercase tracking-[0.1em] border-b border-slate-200 font-black text-[10px]">
                <th className="p-3.5 whitespace-nowrap">USER NAME</th>
                <th className="p-3.5 whitespace-nowrap">MOBILE NUMBER</th>
                <th className="p-3.5 whitespace-nowrap">EMAIL ID</th>
                <th className="p-3.5 whitespace-nowrap">ROLE</th>
                <th className="p-3.5 whitespace-nowrap">
                  BALANCES (ACTUAL / VIRTUAL)
                </th>
                <th className="p-3.5 whitespace-nowrap">IS ACTIVE</th>
                <th className="p-3.5 whitespace-nowrap">REGISTRATION DATE</th>
                <th className="p-3.5 whitespace-nowrap">EXPIRY DATE</th>
                {canDelete && (
                  <th className="p-3.5 text-center whitespace-nowrap">
                    ACTION
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={canDelete ? 9 : 8}
                    className="p-8 text-center text-slate-400 font-semibold"
                  >
                    Loading clients...
                  </td>
                </tr>
              ) : visibleClients.length === 0 ? (
                <tr>
                  <td
                    colSpan={canDelete ? 9 : 8}
                    className="p-8 text-center text-slate-400 font-semibold"
                  >
                    No matching clients found.
                  </td>
                </tr>
              ) : (
                visibleClients.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-[#f3f7f5]/80 transition"
                  >
                    <td className="p-3.5">
                      <div className="font-bold text-slate-950">
                        {c.clientName}
                      </div>
                      {c.customDomain && (
                        <div
                          className="text-[10px] text-emerald-700 font-semibold"
                          style={MONO_FONT}
                        >
                          {c.customDomain}
                        </div>
                      )}
                    </td>
                    <td
                      className="p-3.5 text-slate-700 whitespace-nowrap tabular-nums"
                      style={MONO_FONT}
                    >
                      {c.phone !== "N/A"
                        ? `+${c.phone.replace(/^\+/, "")}`
                        : "N/A"}
                    </td>
                    <td className="p-3.5 text-slate-700">{c.email}</td>
                    <td className="p-3.5 whitespace-nowrap">
                      <span className="font-extrabold text-[10px] tracking-wide px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#043629] border border-emerald-200">
                        {c.role}
                      </span>
                    </td>
                    <td
                      className="p-3.5 text-[11px] leading-relaxed whitespace-nowrap tabular-nums"
                      style={MONO_FONT}
                    >
                      <div className="text-emerald-700 font-bold">
                        A: ₹{c.actualBalance.toFixed(2)}
                      </div>
                      <div className="text-sky-700 font-bold">
                        V: ₹{c.virtualBalance.toFixed(2)}
                      </div>
                    </td>
                    <td className="p-3.5 whitespace-nowrap">
                      {c.isActive ? (
                        <span className="text-emerald-700 font-extrabold bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px]">
                          ✔ Active
                        </span>
                      ) : (
                        <span className="text-rose-700 font-extrabold bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full text-[10px]">
                          ✕ Inactive
                        </span>
                      )}
                    </td>
                    <td
                      className="p-3.5 text-slate-600 whitespace-nowrap tabular-nums"
                      style={MONO_FONT}
                    >
                      {formatDateDisplay(c.createdAt)}
                    </td>
                    <td
                      className="p-3.5 text-slate-600 whitespace-nowrap tabular-nums"
                      style={MONO_FONT}
                    >
                      {formatDateDisplay(c.expiryDate)}
                    </td>
                    {canDelete && (
                      <td className="p-3.5 text-center whitespace-nowrap">
                        {c.role !== "SUPER_ADMIN" ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(c.id)}
                            className="bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 px-3 py-1 rounded-xl text-[10px] font-extrabold transition cursor-pointer"
                          >
                            Delete
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}