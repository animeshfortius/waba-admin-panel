"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  RefreshCw,
  Plus,
  Copy,
  Check,
  ShoppingBag,
  Package,
  AlertCircle,
  Layers,
  CheckCircle2,
} from "lucide-react";

interface WabaOption {
  id: string;
  wabaId: string;
  displayPhone?: string | null;
  userId?: string | null;
}

interface CatalogItemRecord {
  id: string;
  retailerId: string;
  title: string;
  description?: string | null;
  price: number;
  currency: string;
  imageUrl?: string | null;
  availability?: string | null;
}

interface CatalogRecord {
  id: string;
  wabaId: string;
  metaCatalogId: string;
  name: string;
  items: CatalogItemRecord[];
}

export default function CatalogsDashboardPage() {
  const [wabaAccounts, setWabaAccounts] = useState<WabaOption[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState<string>("");
  const [catalogs, setCatalogs] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [copiedSku, setCopiedSku] = useState<string>("");
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [savingItem, setSavingItem] = useState<boolean>(false);
  const [formState, setFormState] = useState({
    metaCatalogId: "",
    retailerId: "",
    title: "",
    description: "",
    price: "",
    currency: "INR",
    imageUrl: "",
    productUrl: "",
    availability: "in stock",
  });

  const getScopedUserId = () => {
    if (typeof window === "undefined") return "";
    return (
      localStorage.getItem("activeUserId") ||
      localStorage.getItem("selectedUserId") ||
      localStorage.getItem("userId") ||
      ""
    );
  };

  const loadCatalogData = useCallback(async (wabaFilter?: string) => {
    setLoading(true);
    try {
      const scopedUserId = getScopedUserId();
      const params = new URLSearchParams();
      if (wabaFilter) params.set("wabaId", wabaFilter);
      if (scopedUserId) params.set("userId", scopedUserId);

      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await fetch(`/api/catalogs/sync${qs}`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();

      if (data.success) {
        const rawAccounts: WabaOption[] = Array.isArray(data.wabaAccounts)
          ? data.wabaAccounts
          : [];

        const accounts = scopedUserId
          ? rawAccounts.filter(
              (acc) => !acc.userId || String(acc.userId) === String(scopedUserId)
            )
          : rawAccounts;

        const allowedWabaIds = new Set(accounts.map((acc) => acc.wabaId));
        const rawCatalogs: CatalogRecord[] = Array.isArray(data.catalogs)
          ? data.catalogs
          : [];
        const scopedCatalogs =
          accounts.length > 0
            ? rawCatalogs.filter((cat) => allowedWabaIds.has(cat.wabaId))
            : [];

        setWabaAccounts(accounts);
        setCatalogs(scopedCatalogs);

        const storedWaba =
          typeof window !== "undefined"
            ? localStorage.getItem("activeWabaId") || ""
            : "";

        const nextSelected =
          (wabaFilter && allowedWabaIds.has(wabaFilter) ? wabaFilter : "") ||
          (storedWaba && allowedWabaIds.has(storedWaba) ? storedWaba : "") ||
          accounts[0]?.wabaId ||
          "";

        setSelectedWabaId(nextSelected);
      } else {
        setWabaAccounts([]);
        setCatalogs([]);
        setSelectedWabaId("");
        setBanner({
          type: "error",
          text: data.error || "Failed to load catalog data.",
        });
      }
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Network error loading catalogs.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogData();
  }, [loadCatalogData]);

  const handleSyncMeta = async () => {
    if (!selectedWabaId) {
      setBanner({ type: "error", text: "Please select a WABA account first." });
      return;
    }

    setSyncing(true);
    setBanner(null);
    try {
      const scopedUserId = getScopedUserId();
      const res = await fetch("/api/catalogs/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "SYNC",
          wabaId: selectedWabaId,
          ...(scopedUserId ? { userId: scopedUserId } : {}),
        }),
      });
      const data = await res.json();

      if (data.success) {
        setBanner({ type: "success", text: data.message });
        setBrokenImages({});
        await loadCatalogData(selectedWabaId);
      } else {
        setBanner({
          type: "error",
          text: data.error || "Catalog sync failed.",
        });
      }
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Sync request failed.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const openAddItemModal = (defaultMetaCatalogId?: string) => {
    const activeCatId =
      defaultMetaCatalogId || catalogs[0]?.metaCatalogId || "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    setFormState({
      metaCatalogId: activeCatId,
      retailerId: `SKU_${Date.now().toString().slice(-6)}`,
      title: "",
      description: "",
      price: "",
      currency: "INR",
      imageUrl: "",
      productUrl: origin,
      availability: "in stock",
    });
    setShowAddModal(true);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWabaId) return;

    setSavingItem(true);
    setBanner(null);
    try {
      const scopedUserId = getScopedUserId();
      const res = await fetch("/api/catalogs/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "ADD_ITEM",
          wabaId: selectedWabaId,
          ...(scopedUserId ? { userId: scopedUserId } : {}),
          ...formState,
        }),
      });
      const data = await res.json();

      if (data.success) {
        setBanner({ type: "success", text: data.message });
        setShowAddModal(false);
        await loadCatalogData(selectedWabaId);
      } else {
        setBanner({
          type: "error",
          text: data.error || "Failed to push product to Meta Catalog.",
        });
      }
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Network error saving product.",
      });
    } finally {
      setSavingItem(false);
    }
  };

  const handleCopySku = (sku: string) => {
    navigator.clipboard.writeText(sku);
    setCopiedSku(sku);
    setTimeout(() => setCopiedSku(""), 2000);
  };

  const filteredCatalogs = useMemo(
    () =>
      selectedWabaId
        ? catalogs.filter((c) => c.wabaId === selectedWabaId)
        : catalogs,
    [catalogs, selectedWabaId]
  );

  const stats = useMemo(() => {
    const allItems = filteredCatalogs.flatMap((c) => c.items || []);
    const inStock = allItems.filter(
      (i) => (i.availability || "in stock").toLowerCase() !== "out of stock"
    ).length;
    return {
      catalogCount: filteredCatalogs.length,
      totalSkus: allItems.length,
      inStock,
    };
  }, [filteredCatalogs]);

  return (
    <div className="w-full px-6 py-6 space-y-6">
      {/* Header & Single-Line Action Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>WhatsApp Commerce Catalog</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Sync connected Meta Catalogs and manage product SKUs (retailer_id)
            for Catalog &amp; MPM campaigns.
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2.5 shrink-0">
          <select
            value={selectedWabaId}
            onChange={(e) => {
              const nextWaba = e.target.value;
              setSelectedWabaId(nextWaba);
              if (typeof window !== "undefined") {
                localStorage.setItem("activeWabaId", nextWaba);
              }
              loadCatalogData(nextWaba);
            }}
            className="max-w-[270px] truncate px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {wabaAccounts.length === 0 && (
              <option value="">No WABA Connected</option>
            )}
            {wabaAccounts.map((w) => (
              <option key={w.id} value={w.wabaId}>
                {w.displayPhone || w.wabaId} ({w.wabaId})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSyncMeta}
            disabled={syncing || !selectedWabaId}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Syncing..." : "Sync from Meta"}</span>
          </button>

          <button
            type="button"
            onClick={() => openAddItemModal()}
            disabled={!selectedWabaId}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Connected Catalogs
            </div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {stats.catalogCount}
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Product SKUs
            </div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {stats.totalSkus}
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
              In Stock Items
            </div>
            <div className="text-2xl font-bold text-emerald-600 tabular-nums mt-1">
              {stats.inStock}
            </div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {banner && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center gap-2 ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{banner.text}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
          Loading catalogs and products...
        </div>
      ) : filteredCatalogs.length === 0 ? (
        <div className="bg-white p-12 rounded-xl border border-dashed border-slate-300 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="text-base font-semibold text-slate-800">
            No Synced Meta Catalog Found
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Ensure your catalog is linked to this WABA in Meta WhatsApp Manager,
            then click <strong>Sync from Meta</strong> above.
          </p>
        </div>
      ) : (
        filteredCatalogs.map((cat) => (
          <div
            key={cat.id}
            className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden"
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {cat.name}
                </h2>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  Meta Catalog ID: {cat.metaCatalogId} • WABA: {cat.wabaId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAddItemModal(cat.metaCatalogId)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item to This Catalog</span>
              </button>
            </div>

            {cat.items.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No products synced in this catalog yet. Add a product above.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                      <th className="py-3.5 px-4">Product</th>
                      <th className="py-3.5 px-4">Retailer ID (SKU)</th>
                      <th className="py-3.5 px-4">Price</th>
                      <th className="py-3.5 px-4">Availability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {cat.items.map((item) => {
                      const showImg =
                        Boolean(item.imageUrl) && !brokenImages[item.id];
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              {showImg ? (
                                <img
                                  src={item.imageUrl!}
                                  alt=""
                                  onError={() =>
                                    setBrokenImages((prev) => ({
                                      ...prev,
                                      [item.id]: true,
                                    }))
                                  }
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-500 shrink-0">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900">
                                  {item.title}
                                </div>
                                {item.description && (
                                  <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                    {item.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleCopySku(item.retailerId)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 font-mono text-xs text-slate-800 whitespace-nowrap cursor-pointer"
                              title="Copy Retailer ID (SKU)"
                            >
                              <span>{item.retailerId}</span>
                              {copiedSku === item.retailerId ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-slate-500" />
                              )}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                            {item.currency} {Number(item.price || 0).toFixed(2)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                item.availability === "out of stock"
                                  ? "bg-red-50 text-red-700 border border-red-200/70"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                              }`}
                            >
                              {item.availability || "in stock"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Add &amp; Push Product to Meta Catalog
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-sm text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleAddProduct} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Meta Catalog ID *
                </label>
                <input
                  type="text"
                  required
                  value={formState.metaCatalogId}
                  onChange={(e) =>
                    setFormState({ ...formState, metaCatalogId: e.target.value })
                  }
                  placeholder="e.g. 123456789012345"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Retailer ID / SKU *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.retailerId}
                    onChange={(e) =>
                      setFormState({ ...formState, retailerId: e.target.value })
                    }
                    placeholder="SKU_PLAN_01"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Price (INR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={formState.price}
                    onChange={(e) =>
                      setFormState({ ...formState, price: e.target.value })
                    }
                    placeholder="999"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Product Title *
                </label>
                <input
                  type="text"
                  required
                  value={formState.title}
                  onChange={(e) =>
                    setFormState({ ...formState, title: e.target.value })
                  }
                  placeholder="Starter Pack"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Image URL (HTTPS, min 500x500) *
                </label>
                <input
                  type="url"
                  required
                  value={formState.imageUrl}
                  onChange={(e) =>
                    setFormState({ ...formState, imageUrl: e.target.value })
                  }
                  placeholder="https://example.com/product.jpg"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) =>
                    setFormState({ ...formState, description: e.target.value })
                  }
                  placeholder="Short product summary"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingItem}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {savingItem ? "Pushing to Meta..." : "Save & Sync Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}