"use client";

import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  AlertTriangle,
  ExternalLink,
  FolderOpen,
  Link2,
  CheckCircle2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";

interface WabaOption {
  id: string;
  wabaId: string;
  displayPhone?: string | null;
}

interface CatalogItemRecord {
  id: string;
  retailerId: string;
  title: string;
  price: number;
  currency?: string;
  availability?: string | null;
  visibility?: string | null;
  category?: string | null;
  updatedAt?: string;
  imageUrl?: string | null;
}

interface CatalogFeedRecord {
  id: string;
  fileName: string;
  totalRows: number;
  importedCount: number;
  failedCount: number;
  status: string;
  createdAt: string;
}

interface CatalogRecord {
  id: string;
  wabaId: string;
  metaCatalogId: string;
  name: string;
  currency?: string;
  updatedAt?: string;
  items: CatalogItemRecord[];
  dataFeeds?: CatalogFeedRecord[];
}

export default function CommerceCatalogsPage() {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [tab, setTab] = useState<"catalogs" | "products" | "feeds">("catalogs");
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [wabaAccounts, setWabaAccounts] = useState<WabaOption[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState("");
  const [catalogs, setCatalogs] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Connect existing Meta Catalog ID modal (fallback alongside Facebook OAuth)
  const [connectOpen, setConnectOpen] = useState(false);
  const [metaCatalogId, setMetaCatalogId] = useState("");
  const [catalogName, setCatalogName] = useState("");
  const [connecting, setConnecting] = useState(false);

  // Filter bar for Products tab
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const loadData = useCallback(async (wabaFilter?: string) => {
    setLoading(true);
    try {
      const qs = wabaFilter ? `?wabaId=${encodeURIComponent(wabaFilter)}` : "";
      const res = await fetch(`/api/catalogs/sync${qs}`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) {
        const accounts: WabaOption[] = data.wabaAccounts || [];
        setWabaAccounts(accounts);
        setCatalogs(data.catalogs || []);
        const stored =
          typeof window !== "undefined" ? localStorage.getItem("activeWabaId") || "" : "";
        const nextWaba =
          wabaFilter ||
          (accounts.some((a) => a.wabaId === stored) ? stored : "") ||
          accounts[0]?.wabaId ||
          "";
        setSelectedWabaId(nextWaba);
      }
    } catch {
      setBanner({ type: "err", msg: "Failed to load catalog data." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const scopedCatalogs = useMemo(
    () => (selectedWabaId ? catalogs.filter((c) => c.wabaId === selectedWabaId) : catalogs),
    [catalogs, selectedWabaId]
  );

  const allProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedCatalogs.flatMap((cat) =>
      (cat.items || [])
        .filter(
          (item) =>
            !q ||
            item.title.toLowerCase().includes(q) ||
            item.retailerId.toLowerCase().includes(q) ||
            (item.category || "").toLowerCase().includes(q)
        )
        .map((item) => ({ ...item, catalogName: cat.name, metaCatalogId: cat.metaCatalogId }))
    );
  }, [scopedCatalogs, searchTerm]);

  const allFeeds = useMemo(
    () =>
      scopedCatalogs.flatMap((cat) =>
        (cat.dataFeeds || []).map((f) => ({
          ...f,
          catalogName: cat.name,
          metaCatalogId: cat.metaCatalogId,
        }))
      ),
    [scopedCatalogs]
  );

  const handleFacebookConnect = () => {
    const params = new URLSearchParams({
      scope: "catalog_management,business_management",
      returnTo: "/dashboard/commerce/catalogs",
      ...(selectedWabaId ? { wabaId: selectedWabaId } : {}),
    });
    window.location.href = `/api/auth/meta/catalog?${params.toString()}`;
  };

  const handleSync = async () => {
    if (!selectedWabaId) return;
    setSyncing(true);
    setBanner(null);
    try {
      const res = await fetch("/api/catalogs/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "SYNC", wabaId: selectedWabaId }),
      });
      const data = await res.json();
      setBanner({
        type: data.success ? "ok" : "err",
        msg: data.message || data.error || "Sync finished.",
      });
      if (data.success) await loadData(selectedWabaId);
    } finally {
      setSyncing(false);
    }
  };

  const handleConnectCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWabaId || !metaCatalogId.trim()) return;
    setConnecting(true);
    setBanner(null);
    try {
      const res = await fetch("/api/catalogs/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "CONNECT_CATALOG",
          wabaId: selectedWabaId,
          metaCatalogId: metaCatalogId.trim(),
          name: catalogName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setConnectOpen(false);
        setMetaCatalogId("");
        setCatalogName("");
        setBanner({ type: "ok", msg: data.message || "Catalog connected." });
        await loadData(selectedWabaId);
      } else {
        setBanner({ type: "err", msg: data.error || "Failed to connect catalog." });
      }
    } finally {
      setConnecting(false);
    }
  };

  const hasConnectedCatalog = scopedCatalogs.length > 0;

  return (
    <div className="min-h-screen bg-[#f4f7f6] p-5 space-y-4">
      {/* Top Breadcrumb Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/dashboard/commerce"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-emerald-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>WA Catalog</span>
          </Link>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Commerce › Configuration › Manage WA Catalog
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedWabaId}
            onChange={(e) => {
              const v = e.target.value;
              setSelectedWabaId(v);
              if (typeof window !== "undefined") localStorage.setItem("activeWabaId", v);
              loadData(v);
            }}
            className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-700"
          >
            {wabaAccounts.length === 0 && <option value="">No WABA</option>}
            {wabaAccounts.map((w) => (
              <option key={w.id} value={w.wabaId}>
                {w.displayPhone || w.wabaId}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSync}
            disabled={syncing || !selectedWabaId}
            className="inline-flex items-center gap-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 rounded-lg cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Facebook Catalog Onboarding Hero + Right Coexistence Note */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-9 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-[#1877f2] text-white font-bold text-2xl flex items-center justify-center shrink-0">
              f
            </div>
            <div className="space-y-3 flex-1">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Facebook Catalog
                </h2>
                <p className="text-xs text-slate-500">
                  Sync products seamlessly and share items with customers directly within WhatsApp chats.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-800">Connect Account</div>
                    <div className="text-slate-400">Link via Facebook OAuth</div>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-800">Map Catalog</div>
                    <div className="text-slate-400">Assign to a channel (WABA)</div>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-800">Start Selling</div>
                    <div className="text-slate-400">Share items in one click</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleFacebookConnect}
                  className="inline-flex items-center gap-2 bg-[#1877f2] hover:bg-[#166fe5] text-white text-xs font-semibold px-4 py-2.5 rounded-lg cursor-pointer"
                >
                  <span className="font-bold">f</span>
                  <span>Connect with Facebook</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConnectOpen(true)}
                  className="inline-flex items-center gap-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium px-3.5 py-2.5 rounded-lg cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Map Catalog ID</span>
                </button>
              </div>

              <p className="text-[11px] text-rose-600">
                Only the Commerce (E-Commerce) vertical is supported for creating a WhatsApp Catalog.
              </p>
            </div>
          </div>
        </div>

        <div className="xl:col-span-3 bg-[#fffdf5] border border-amber-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-700 font-semibold text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Important Note</span>
          </div>
          <p className="text-[11px] leading-relaxed text-amber-900/80">
            WhatsApp Catalog is not supported for Coexistence numbers. Please use a standard
            WhatsApp Cloud API number to create and manage catalogs.
          </p>
          <a
            href="https://developers.facebook.com/docs/whatsapp/cloud-api/guides/sell-products-and-services"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
          >
            <span>View Meta Documentation</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {banner.msg}
        </div>
      )}

      {/* Sub-Tabs + Right Actions (Catalog Activity & + Add New Items) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5">
          {(
            [
              { id: "catalogs", label: "Catalogs" },
              { id: "products", label: "Products" },
              { id: "feeds", label: "Data Feeds" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                tab === t.id
                  ? "bg-[#10b981] text-white shadow-2xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 relative" ref={menuRef}>
          <Link
            href="/dashboard/commerce/activity"
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            Catalog Activity
          </Link>

          <button
            type="button"
            onClick={() => setAddMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Items</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {addMenuOpen && (
            <div className="absolute right-0 top-11 z-30 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Add Products Via
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddMenuOpen(false);
                  router.push("/dashboard/commerce/catalogs/data-file");
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-slate-800">Data file</div>
                  <div className="text-[11px] text-slate-500">
                    Add multiple products using a pre-filled CSV file
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMenuOpen(false);
                  router.push("/dashboard/commerce/catalogs/items/new");
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-slate-800">Manual entry</div>
                  <div className="text-[11px] text-slate-500">
                    Add products one at a time by filling in a form
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          Loading...
        </div>
      ) : tab === "catalogs" ? (
        !hasConnectedCatalog ? (
          <div className="bg-white border border-slate-200 rounded-xl py-16 px-6 text-center space-y-2">
            <FolderOpen className="w-10 h-10 text-slate-800 mx-auto" />
            <div className="text-sm font-semibold text-slate-900">
              No Catalogues Available
            </div>
            <div className="text-xs text-slate-400">
              Currently there are no catalogs linked to your WABA numbers.
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-500 uppercase">
                <tr>
                  <th className="py-3 px-4">Catalog</th>
                  <th className="py-3 px-4">Meta Catalog ID</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedCatalogs.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">{cat.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">{cat.metaCatalogId}</td>
                    <td className="py-3 px-4 tabular-nums">{(cat.items || []).length}</td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/dashboard/commerce/catalogs/items/new?catalogId=${encodeURIComponent(
                          cat.metaCatalogId
                        )}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-900 text-white font-medium"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Items</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : tab === "products" ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className="text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
            >
              ▾ Filter Records
            </button>
            {filterOpen && (
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search title, SKU, category..."
                className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 w-64"
              />
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-500 uppercase">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Retailer Product ID</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4">Group ID</th>
                  <th className="py-3 px-4">Updated On</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allProducts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No products found
                    </td>
                  </tr>
                ) : (
                  allProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">{p.title}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{p.retailerId}</td>
                      <td className="py-3 px-4 tabular-nums">
                        {p.currency || "INR"} {Number(p.price || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">{p.availability || "in stock"}</td>
                      <td className="py-3 px-4">{p.visibility || "published"}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {p.metaCatalogId}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <Link
                          href={`/dashboard/commerce/catalogs/items/new?catalogId=${encodeURIComponent(
                            p.metaCatalogId
                          )}&sku=${encodeURIComponent(p.retailerId)}`}
                          className="inline-flex items-center px-2 py-1 border rounded text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setCatalogs((prev) =>
                              prev.map((c) => ({
                                ...c,
                                items: c.items.filter((i) => i.id !== p.id),
                              }))
                            )
                          }
                          className="inline-flex items-center px-2 py-1 border border-red-200 text-red-600 rounded hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t text-[11px] text-slate-400">
            Showing {allProducts.length} record(s)
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b">
            <div className="text-sm font-semibold text-slate-800">Data sources</div>
            <div className="text-xs text-slate-400">
              Manage the data sources that supply information about the products in your catalogue.
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-500 uppercase">
                <tr>
                  <th className="py-3 px-4">Feed Name</th>
                  <th className="py-3 px-4">Catalog</th>
                  <th className="py-3 px-4">Last Update</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allFeeds.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-slate-400">
                      No data sources configured yet.
                    </td>
                  </tr>
                ) : (
                  allFeeds.map((f) => (
                    <tr key={f.id}>
                      <td className="py-3 px-4 font-mono text-slate-800">{f.fileName}</td>
                      <td className="py-3 px-4">{f.catalogName}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(f.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-500">
                        {f.importedCount}/{f.totalRows} imported
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Map Catalog Modal */}
      {connectOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConnectCatalog}
            className="bg-white rounded-xl max-w-md w-full p-5 border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Map Meta Catalog to WABA
              </h3>
              <button
                type="button"
                onClick={() => setConnectOpen(false)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Meta Catalog ID *</label>
              <input
                required
                value={metaCatalogId}
                onChange={(e) => setMetaCatalogId(e.target.value)}
                placeholder="e.g. 1629743938903161"
                className="w-full border rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Catalog Name</label>
              <input
                value={catalogName}
                onChange={(e) => setCatalogName(e.target.value)}
                placeholder="Main Store Catalog"
                className="w-full border rounded-lg px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConnectOpen(false)}
                className="px-3.5 py-2 text-xs border rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={connecting}
                className="px-4 py-2 text-xs font-semibold bg-[#10b981] text-white rounded-lg cursor-pointer"
              >
                {connecting ? "Connecting..." : "Connect"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}