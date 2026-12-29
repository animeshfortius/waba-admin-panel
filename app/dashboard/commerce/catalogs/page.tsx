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
  CheckCircle2,
  Pencil,
  Trash2,
  X,
  Building2,
  ShoppingBag,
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

interface DiscoveredBusiness {
  id: string;
  name: string;
}

interface DiscoveredCatalog {
  id: string;
  name: string;
  vertical?: string;
  businessId: string;
  businessName: string;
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

  const [filterOpen, setFilterOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // BM -> Catalog Picker Modal State
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [linkingCatalog, setLinkingCatalog] = useState(false);
  const [discoveredBusinesses, setDiscoveredBusinesses] = useState<DiscoveredBusiness[]>([]);
  const [discoveredCatalogs, setDiscoveredCatalogs] = useState<DiscoveredCatalog[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState("");
  const [selectedCatalogId, setSelectedCatalogId] = useState("");

  const cardBase =
    "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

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

  const openDiscoveredPicker = useCallback(async () => {
    setPickerOpen(true);
    setPickerLoading(true);
    try {
      const res = await fetch("/api/catalogs/discovered", {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      const bizList: DiscoveredBusiness[] = data.businesses || [];
      const catList: DiscoveredCatalog[] = data.catalogs || [];

      setDiscoveredBusinesses(bizList);
      setDiscoveredCatalogs(catList);

      const initialBiz = bizList[0]?.id || catList[0]?.businessId || "";
      setSelectedBusinessId(initialBiz);

      const catsForBiz = catList.filter((c) => c.businessId === initialBiz);
      setSelectedCatalogId(catsForBiz[0]?.id || catList[0]?.id || "");
    } catch {
      setBanner({ type: "err", msg: "Failed to load Business Managers & Catalogs." });
    } finally {
      setPickerLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("fb_catalog") === "connected" && qs.get("pick_catalog") === "1") {
      openDiscoveredPicker();
    }
  }, [openDiscoveredPicker]);

  // Listen for Facebook OAuth popup completion
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "META_CATALOG_OAUTH_DONE") {
        if (event.data.status === "connected") {
          setBanner({
            type: "ok",
            msg: `Facebook connected (${event.data.businessCount || 0} BM, ${
              event.data.catalogCount || 0
            } catalog(s)). Select BM and Catalog to connect.`,
          });
          openDiscoveredPicker();
        } else {
          setBanner({
            type: "err",
            msg: event.data.message || "Facebook connection failed.",
          });
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [openDiscoveredPicker]);

  const catalogsInSelectedBiz = useMemo(
    () =>
      selectedBusinessId
        ? discoveredCatalogs.filter((c) => c.businessId === selectedBusinessId)
        : discoveredCatalogs,
    [discoveredCatalogs, selectedBusinessId]
  );

  const handleConfirmCatalogLink = async () => {
    if (!selectedWabaId || !selectedCatalogId) {
      setBanner({ type: "err", msg: "Please select both WABA and Catalog." });
      return;
    }

    const pickedCatalog = discoveredCatalogs.find((c) => c.id === selectedCatalogId);
    setLinkingCatalog(true);
    setBanner(null);

    try {
      const res = await fetch("/api/catalogs/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "CONNECT",
          wabaId: selectedWabaId,
          businessId: selectedBusinessId,
          catalogId: selectedCatalogId,
          catalogName: pickedCatalog?.name || `Catalog ${selectedCatalogId}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setPickerOpen(false);
        setBanner({
          type: "ok",
          msg: data.message || `Catalog ${selectedCatalogId} connected.`,
        });
        await loadData(selectedWabaId);
      } else {
        setBanner({
          type: "err",
          msg: data.error || "Failed to connect selected catalog.",
        });
      }
    } catch {
      setBanner({ type: "err", msg: "Failed to connect catalog." });
    } finally {
      setLinkingCatalog(false);
    }
  };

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
      popup: "1",
      returnTo: "/dashboard/commerce/catalogs",
      ...(selectedWabaId ? { wabaId: selectedWabaId } : {}),
    });

    const width = 620;
    const height = 720;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    const popup = window.open(
      `/api/auth/meta/catalog?${params.toString()}`,
      "FacebookCatalogLogin",
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );

    if (!popup) {
      window.location.href = `/api/auth/meta/catalog?returnTo=${encodeURIComponent(
        "/dashboard/commerce/catalogs"
      )}`;
    }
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

  const hasConnectedCatalog = scopedCatalogs.length > 0;

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 space-y-4 text-xs text-slate-900"
      style={headingFont}
    >
      {/* Top Breadcrumb Bar */}
      <div
        className={`${cardBase} px-5 py-4 flex flex-wrap items-center justify-between gap-3 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="pt-0.5">
          <Link
            href="/dashboard/commerce"
            className="inline-flex items-center gap-1.5 text-sm font-black text-slate-950 hover:text-[#043629]"
          >
            <ArrowLeft className="w-4 h-4 text-[#043629]" />
            <span>WA Catalog</span>
          </Link>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Commerce › Configuration › Manage WA Catalog
          </div>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <select
            value={selectedWabaId}
            onChange={(e) => {
              const v = e.target.value;
              setSelectedWabaId(v);
              if (typeof window !== "undefined") localStorage.setItem("activeWabaId", v);
              loadData(v);
            }}
            className="text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] text-slate-800 focus:bg-white focus:outline-none focus:border-emerald-600"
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
            className="inline-flex items-center gap-1.5 text-xs font-bold border border-slate-200 bg-white hover:bg-emerald-50 text-[#043629] px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Facebook Catalog Onboarding Hero + Right Coexistence Note */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className={`xl:col-span-9 ${cardBase} p-5 space-y-4`}>
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#043629] text-emerald-300 font-black text-2xl flex items-center justify-center shrink-0">
              f
            </div>
            <div className="space-y-3 flex-1">
              <div>
                <h2 className="text-base font-black text-slate-950">Facebook Catalog</h2>
                <p className="text-xs text-slate-500">
                  Sync products seamlessly and share items with customers directly within WhatsApp
                  chats.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="flex items-start gap-2 bg-[#f3f7f5]/70 border border-slate-200/70 rounded-xl p-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Connect Account</div>
                    <div className="text-slate-500 text-[11px]">Link via Facebook OAuth</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 bg-[#f3f7f5]/70 border border-slate-200/70 rounded-xl p-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Map Catalog</div>
                    <div className="text-slate-500 text-[11px]">Assign to a channel (WABA)</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 bg-[#f3f7f5]/70 border border-slate-200/70 rounded-xl p-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Start Selling</div>
                    <div className="text-slate-500 text-[11px]">Share items in one click</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleFacebookConnect}
                  className="inline-flex items-center gap-2 bg-[#043629] hover:bg-[#064e3b] text-white text-xs font-extrabold px-4 py-2.5 rounded-xl cursor-pointer transition"
                >
                  <span className="font-black text-emerald-300">f</span>
                  <span>Connect with Facebook</span>
                </button>

                <button
                  type="button"
                  onClick={openDiscoveredPicker}
                  className="inline-flex items-center gap-1.5 border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] text-xs font-bold px-3.5 py-2.5 rounded-xl cursor-pointer transition"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Select BM &amp; Catalog</span>
                </button>
              </div>

              <p className="text-[11px] text-rose-600 font-medium">
                Only the Commerce (E-Commerce) vertical is supported for creating a WhatsApp Catalog.
              </p>
            </div>
          </div>
        </div>

        <div className="xl:col-span-3 bg-[#fffdf5] border border-amber-200 rounded-2xl p-4 space-y-2.5 shadow-[0_6px_22px_rgba(4,54,41,0.03)]">
          <div className="flex items-center gap-2 text-amber-800 font-extrabold text-xs">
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
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#043629] hover:underline"
          >
            <span>View Meta Documentation</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-bold ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {banner.msg}
        </div>
      )}

      {/* Sub-Tabs + Right Actions */}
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
              className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                tab === t.id
                  ? "bg-[#043629] text-white shadow-xs"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 relative" ref={menuRef}>
          <Link
            href="/dashboard/commerce/activity"
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 text-xs font-bold text-[#043629] transition"
          >
            Catalog Activity
          </Link>

          <button
            type="button"
            onClick={() => setAddMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Items</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {addMenuOpen && (
            <div className="absolute right-0 top-12 z-30 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl p-1.5 space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-700">
                Add Products Via
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddMenuOpen(false);
                  router.push("/dashboard/commerce/catalogs/data-file");
                }}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#f3f7f5] flex items-start gap-2.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-slate-900">Data file</div>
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
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#f3f7f5] flex items-start gap-2.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-slate-900">Manual entry</div>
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
        <div className={`${cardBase} p-12 text-center text-xs text-slate-500 font-semibold`}>
          Loading...
        </div>
      ) : tab === "catalogs" ? (
        !hasConnectedCatalog ? (
          <div className={`${cardBase} py-16 px-6 text-center space-y-2`}>
            <FolderOpen className="w-10 h-10 text-[#043629] mx-auto" />
            <div className="text-sm font-black text-slate-950">No Catalogues Available</div>
            <div className="text-xs text-slate-500">
              Currently there are no catalogs linked to your WABA numbers.
            </div>
          </div>
        ) : (
          <div className={`${cardBase} overflow-hidden`}>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f3f7f5] border-b border-slate-200 text-[#043629] uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4 font-black">Catalog</th>
                  <th className="py-3 px-4 font-black">Meta Catalog ID</th>
                  <th className="py-3 px-4 font-black">Items</th>
                  <th className="py-3 px-4 font-black text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedCatalogs.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#f3f7f5]/60">
                    <td className="py-3 px-4 font-bold text-slate-950">{cat.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">{cat.metaCatalogId}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold">
                      {(cat.items || []).length}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/dashboard/commerce/catalogs/items/new?catalogId=${encodeURIComponent(
                          cat.metaCatalogId
                        )}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#043629] hover:bg-[#064e3b] text-white font-bold transition"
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
        <div className={`${cardBase} overflow-hidden`}>
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className="text-xs font-extrabold text-[#043629] hover:underline cursor-pointer"
            >
              ▾ Filter Records
            </button>
            {filterOpen && (
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search title, SKU, category..."
                className="text-xs border border-slate-200 rounded-xl px-3 py-1.5 w-64 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f3f7f5] border-b border-slate-200 text-[#043629] uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4 font-black">Product</th>
                  <th className="py-3 px-4 font-black">Retailer Product ID</th>
                  <th className="py-3 px-4 font-black">Price</th>
                  <th className="py-3 px-4 font-black">Availability</th>
                  <th className="py-3 px-4 font-black">Visibility</th>
                  <th className="py-3 px-4 font-black">Group ID</th>
                  <th className="py-3 px-4 font-black">Updated On</th>
                  <th className="py-3 px-4 font-black text-right">Action</th>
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
                    <tr key={p.id} className="hover:bg-[#f3f7f5]/60">
                      <td className="py-3 px-4 font-bold text-slate-950">{p.title}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{p.retailerId}</td>
                      <td className="py-3 px-4 tabular-nums font-semibold">
                        {p.currency || "INR"} {Number(p.price || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">{p.availability || "in stock"}</td>
                      <td className="py-3 px-4">{p.visibility || "published"}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{p.metaCatalogId}</td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums">
                        {p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <Link
                          href={`/dashboard/commerce/catalogs/items/new?catalogId=${encodeURIComponent(
                            p.metaCatalogId
                          )}&sku=${encodeURIComponent(p.retailerId)}`}
                          className="inline-flex items-center px-2 py-1 border border-slate-200 rounded-lg text-slate-700 hover:bg-emerald-50"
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
                          className="inline-flex items-center px-2 py-1 border border-rose-200 text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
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
          <div className="px-4 py-2.5 border-t border-slate-100 text-[11px] text-slate-500 tabular-nums">
            Showing {allProducts.length} record(s)
          </div>
        </div>
      ) : (
        <div className={`${cardBase} overflow-hidden`}>
          <div className="px-4 py-3 border-b border-slate-100">
            <div className="text-sm font-black text-slate-950">Data sources</div>
            <div className="text-xs text-slate-500">
              Manage the data sources that supply information about the products in your catalogue.
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f3f7f5] border-b border-slate-200 text-[#043629] uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4 font-black">Feed Name</th>
                  <th className="py-3 px-4 font-black">Catalog</th>
                  <th className="py-3 px-4 font-black">Last Update</th>
                  <th className="py-3 px-4 font-black text-right">Action</th>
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
                    <tr key={f.id} className="hover:bg-[#f3f7f5]/60">
                      <td className="py-3 px-4 font-mono text-slate-900">{f.fileName}</td>
                      <td className="py-3 px-4">{f.catalogName}</td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums">
                        {new Date(f.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-500 tabular-nums">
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

      {/* Business Manager -> Catalog Selection Modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden relative">
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={{
                background:
                  "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
              }}
            />
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-950">
                  Select Business Manager &amp; Catalog
                </h3>
                <p className="text-[11px] text-slate-500">
                  Step 1: Choose BM • Step 2: Choose Catalog to link with WABA
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-[#f3f7f5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {pickerLoading ? (
                <div className="py-8 text-center text-slate-500">
                  Loading Business Managers &amp; Catalogs...
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#043629] flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>1. Business Manager</span>
                    </label>
                    <select
                      value={selectedBusinessId}
                      onChange={(e) => {
                        const bizId = e.target.value;
                        setSelectedBusinessId(bizId);
                        const nextCats = discoveredCatalogs.filter((c) => c.businessId === bizId);
                        setSelectedCatalogId(nextCats[0]?.id || "");
                      }}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5] text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600"
                    >
                      {discoveredBusinesses.length === 0 ? (
                        <option value="">No Business Managers discovered</option>
                      ) : (
                        discoveredBusinesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.id})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-[#043629] flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5 text-emerald-700" />
                      <span>2. Catalog inside Business Manager</span>
                    </label>
                    <select
                      value={selectedCatalogId}
                      onChange={(e) => setSelectedCatalogId(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5] text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600"
                    >
                      {catalogsInSelectedBiz.length === 0 ? (
                        <option value="">No catalogs found for this BM</option>
                      ) : (
                        catalogsInSelectedBiz.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.id}){c.vertical ? ` • ${c.vertical}` : ""}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[#f3f7f5] border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={linkingCatalog || !selectedCatalogId || !selectedWabaId}
                onClick={handleConfirmCatalogLink}
                className="px-4 py-2 rounded-xl bg-[#043629] hover:bg-[#064e3b] text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer transition"
              >
                {linkingCatalog ? "Connecting..." : "Connect Catalog"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}