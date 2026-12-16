"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { getAgentPermittedChannels } from "@/lib/agentChannelFilter";

interface ConnectedCatalog {
  id: string;
  dbId?: string;
  name: string;
  productCount?: number;
  wabaId: string;
  phoneNumberId?: string;
  channelNumber?: number;
  displayPhone?: string;
  source?: string;
  metaSynced?: boolean;
}

interface CatalogProductItem {
  id: string;
  retailerId?: string;
  retailer_id?: string;
  title?: string;
  name?: string;
  description?: string;
  price?: number | string;
  salePrice?: number | null;
  currency?: string;
  availability?: string;
  status?: string;
  visibility?: string;
  link?: string;
  url?: string;
  imageUrl?: string;
  image_url?: string;
  metaSyncStatus?: string;
}

interface ActivityReportData {
  summary: {
    totalOrders: number;
    totalRevenue: number;
    totalItems: number;
    totalItemsSold: number;
    uniqueBuyers: number;
    avgOrderValue: number;
  };
  revenueOverTime: Array<{ date: string; revenue: number; orders: number }>;
  revenueByCatalog: Array<{
    catalogId: string;
    catalogName: string;
    channelNumber: number;
    revenue: number;
    orders: number;
  }>;
  recentOrders: Array<{
    id: string;
    buyerPhone: string;
    buyerName?: string | null;
    itemsCount: number;
    totalAmount: number;
    currency: string;
    channelNumber: number;
    orderedAt: string;
    catalog?: { name?: string };
  }>;
}

interface EssentialProductDraft {
  tempId: string;
  title: string;
  price: string;
  salePrice: string;
  contentId: string;
  availability: string;
  imageUrl: string;
  link: string;
  description: string;
}

const META_CATALOG_TYPES = [
  {
    value: "commerce",
    label: "Physical products",
    subtitle: "Products you want to sell in a store or WhatsApp catalog",
  },
  {
    value: "commerce",
    label: "Digital products or content",
    subtitle: "Apps, games, digital downloads, or media items",
  },
  {
    value: "commerce",
    label: "Services",
    subtitle: "Appointments, consulting, or business services",
  },
  {
    value: "commerce",
    label: "Local products or services",
    subtitle: "Local storefront products and neighborhood offerings",
  },
  {
    value: "vehicles",
    label: "Vehicles",
    subtitle: "Cars, motorcycles, and automotive inventory",
  },
  {
    value: "destinations",
    label: "Destinations",
    subtitle: "Hotels, stays, and travel destinations",
  },
  {
    value: "home_listings",
    label: "Home listings",
    subtitle: "Real estate and property listings",
  },
];

function createEmptyDraft(index = 1): EssentialProductDraft {
  return {
    tempId: `item_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    title: "",
    price: "",
    salePrice: "",
    contentId: "",
    availability: "in stock",
    imageUrl: "",
    link: "",
    description: "",
  };
}

function getDefaultDateRange() {
  const to = new Date();
  const from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

export default function DashboardCatalogsPage() {
  const [activeView, setActiveView] = useState<
    "hub" | "create" | "workspace" | "add-item" | "activity"
  >("hub");

  const [workspaceTab, setWorkspaceTab] = useState<"catalogs" | "products">(
    "catalogs"
  );

  const [userId, setUserId] = useState("");
  const [wabaAccounts, setWabaAccounts] = useState<any[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState("");
  const [detectedBusinessId, setDetectedBusinessId] = useState<string | null>(
    null
  );
  const [loadingWabas, setLoadingWabas] = useState(true);

  const [catalogs, setCatalogs] = useState<ConnectedCatalog[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState("");
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Meta Business Manager Style Create / Connect State
  const [newCatalogId, setNewCatalogId] = useState("");
  const [newCatalogName, setNewCatalogName] = useState("");
  const [catalogTypeLabel, setCatalogTypeLabel] = useState(
    META_CATALOG_TYPES[0].label
  );
  const [catalogVertical, setCatalogVertical] = useState("commerce");
  const [givePeopleAccess, setGivePeopleAccess] = useState(true);
  const [savingCatalog, setSavingCatalog] = useState(false);

  // Products State
  const [products, setProducts] = useState<CatalogProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Add Product Drafts
  const [draftRows, setDraftRows] = useState<EssentialProductDraft[]>([
    createEmptyDraft(1),
  ]);
  const [savingItem, setSavingItem] = useState(false);

  // Live Activity & Reporting State
  const defaultDates = getDefaultDateRange();
  const [fromDate, setFromDate] = useState(defaultDates.from);
  const [toDate, setToDate] = useState(defaultDates.to);
  const [draftFromDate, setDraftFromDate] = useState(defaultDates.from);
  const [draftToDate, setDraftToDate] = useState(defaultDates.to);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityData, setActivityData] = useState<ActivityReportData>({
    summary: {
      totalOrders: 0,
      totalRevenue: 0,
      totalItems: 0,
      totalItemsSold: 0,
      uniqueBuyers: 0,
      avgOrderValue: 0,
    },
    revenueOverTime: [],
    revenueByCatalog: [],
    recentOrders: [],
  });

  // Live Order Recording State
  const [orderBuyerPhone, setOrderBuyerPhone] = useState("");
  const [orderBuyerName, setOrderBuyerName] = useState("");
  const [orderItemsCount, setOrderItemsCount] = useState("1");
  const [orderAmount, setOrderAmount] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);

  const loadWabas = useCallback(async (uid: string) => {
    setLoadingWabas(true);
    try {
      const url = uid
        ? `/api/templates?userId=${encodeURIComponent(uid)}`
        : `/api/templates`;
      const res = await fetch(url, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.wabaAccounts)) {
        const permitted = getAgentPermittedChannels(data.wabaAccounts);
        setWabaAccounts(permitted);
        if (permitted.length > 0) {
          setSelectedWabaId((prev) =>
            permitted.some((p: any) => p.wabaId === prev)
              ? prev
              : permitted[0].wabaId
          );
        } else {
          setSelectedWabaId("");
        }
      } else {
        setWabaAccounts([]);
        setSelectedWabaId("");
      }
    } catch (err) {
      console.error("Failed to load WABA accounts:", err);
      setWabaAccounts([]);
      setSelectedWabaId("");
    } finally {
      setLoadingWabas(false);
    }
  }, []);

  const getActiveChannelNumber = useCallback(
    (wabaId: string) => {
      const idx = wabaAccounts.findIndex((w) => w.wabaId === wabaId);
      return idx >= 0 ? idx + 1 : 1;
    },
    [wabaAccounts]
  );

  const loadCatalogs = useCallback(
    async (uid: string, wabaId: string) => {
      if (!uid || !wabaId) {
        setCatalogs([]);
        setSelectedCatalogId("");
        setDetectedBusinessId(null);
        return;
      }

      setLoadingCatalogs(true);
      setErrorMessage("");
      try {
        const channelNo = getActiveChannelNumber(wabaId);
        const params = new URLSearchParams({
          userId: uid,
          wabaId,
          channel: String(channelNo),
        });

        const res = await fetch(`/api/catalogs?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          setCatalogs([]);
          setSelectedCatalogId("");
          setDetectedBusinessId(null);
          setErrorMessage(data?.error || "Failed to load catalogs");
          return;
        }

        setDetectedBusinessId(
          data?.metaBusinessId ? String(data.metaBusinessId) : null
        );

        const list: ConnectedCatalog[] = Array.isArray(data.catalogs)
          ? data.catalogs
          : [];
        const onboardedOnly = list.filter(
          (item) => !item.wabaId || item.wabaId === wabaId
        );
        setCatalogs(onboardedOnly);
        setSelectedCatalogId((prev) =>
          onboardedOnly.some((c) => c.id === prev)
            ? prev
            : onboardedOnly[0]?.id || ""
        );
      } catch (err) {
        console.error("Error loading catalogs:", err);
        setCatalogs([]);
        setSelectedCatalogId("");
        setDetectedBusinessId(null);
        setErrorMessage("Network error while fetching catalogs.");
      } finally {
        setLoadingCatalogs(false);
      }
    },
    [getActiveChannelNumber]
  );

  const loadProducts = useCallback(
    async (uid: string, wabaId: string, catId: string) => {
      if (!uid || !wabaId || !catId) {
        setProducts([]);
        return;
      }

      setLoadingProducts(true);
      try {
        const channelNo = getActiveChannelNumber(wabaId);
        const params = new URLSearchParams({
          userId: uid,
          wabaId,
          channel: String(channelNo),
          catalogId: catId,
          mode: "products",
        });

        const res = await fetch(`/api/catalogs?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        if (res.ok) {
          const json = await res.json();
          setProducts(Array.isArray(json?.products) ? json.products : []);
        } else {
          setProducts([]);
        }
      } catch (err) {
        console.error("Error loading products:", err);
        setProducts([]);
      } finally {
        setLoadingProducts(false);
      }
    },
    [getActiveChannelNumber]
  );

  const loadCatalogActivity = useCallback(
    async (
      uid: string,
      wabaId: string,
      catId: string,
      from: string,
      to: string
    ) => {
      if (!uid) return;
      setLoadingActivity(true);
      try {
        const params = new URLSearchParams({ userId: uid });
        if (wabaId) {
          params.set("wabaId", wabaId);
          params.set("channel", String(getActiveChannelNumber(wabaId)));
        }
        if (catId) params.set("catalogId", catId);
        if (from) params.set("from", from);
        if (to) params.set("to", to);

        const res = await fetch(`/api/catalogs/activity?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();
        if (res.ok && data?.success) {
          setActivityData({
            summary: data.summary || {
              totalOrders: 0,
              totalRevenue: 0,
              totalItems: 0,
              totalItemsSold: 0,
              uniqueBuyers: 0,
              avgOrderValue: 0,
            },
            revenueOverTime: Array.isArray(data.revenueOverTime)
              ? data.revenueOverTime
              : [],
            revenueByCatalog: Array.isArray(data.revenueByCatalog)
              ? data.revenueByCatalog
              : [],
            recentOrders: Array.isArray(data.recentOrders)
              ? data.recentOrders
              : [],
          });
        }
      } catch (err) {
        console.error("Error loading catalog activity:", err);
      } finally {
        setLoadingActivity(false);
      }
    },
    [getActiveChannelNumber]
  );

  useEffect(() => {
    const init = async () => {
      let activeUser = "";
      try {
        const meRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "include",
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          if (meData?.user?.id) {
            activeUser = String(meData.user.id).trim();
          }
        }
      } catch {
        // ignore
      }

      if (!activeUser) {
        const storedUser = localStorage.getItem("userId");
        activeUser = storedUser ? storedUser.trim() : "";
      }

      setUserId(activeUser);
      await loadWabas(activeUser);
    };
    init();
  }, [loadWabas]);

  useEffect(() => {
    if (!loadingWabas) {
      loadCatalogs(userId, selectedWabaId);
    }
  }, [userId, selectedWabaId, loadingWabas, loadCatalogs]);

  useEffect(() => {
    if (userId && selectedWabaId && selectedCatalogId) {
      loadProducts(userId, selectedWabaId, selectedCatalogId);
    } else {
      setProducts([]);
    }
  }, [userId, selectedWabaId, selectedCatalogId, loadProducts]);

  useEffect(() => {
    if (userId && activeView === "activity") {
      loadCatalogActivity(
        userId,
        selectedWabaId,
        selectedCatalogId,
        fromDate,
        toDate
      );
    }
  }, [
    userId,
    selectedWabaId,
    selectedCatalogId,
    fromDate,
    toDate,
    activeView,
    loadCatalogActivity,
  ]);

  const activeWabaAccount = wabaAccounts.find(
    (acc) => acc.wabaId === selectedWabaId
  );
  const activeChannelNumber = selectedWabaId
    ? getActiveChannelNumber(selectedWabaId)
    : 1;
  const selectedCatalogObj = catalogs.find((c) => c.id === selectedCatalogId);
  const primaryDraft = draftRows[0];
  const effectiveBusinessId =
    detectedBusinessId || activeWabaAccount?.businessId || null;

  const handleCreateNewCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId) {
      setErrorMessage("Please sign in to create a catalog.");
      return;
    }
    if (!selectedWabaId) {
      setErrorMessage("Please select an onboarded WhatsApp number first.");
      return;
    }

    const cleanName = newCatalogName.trim();
    if (!cleanName) {
      setErrorMessage("Please enter a Catalogue Name.");
      return;
    }

    setSavingCatalog(true);
    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const res = await fetch("/api/catalogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "create_meta_catalog",
          name: cleanName,
          vertical: catalogVertical,
          catalogType: catalogTypeLabel,
          grantPeopleAccess: givePeopleAccess,
          wabaId: selectedWabaId,
          channelNumber: channelNo,
          userId,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success || !data.catalog) {
        setErrorMessage(data?.error || "Could not create catalog on Meta.");
        return;
      }

      if (data?.metaBusinessId) {
        setDetectedBusinessId(String(data.metaBusinessId));
      }

      const added: ConnectedCatalog = {
        id: String(data.catalog.id),
        dbId: data.catalog.dbId,
        name: String(data.catalog.name),
        wabaId: selectedWabaId,
        phoneNumberId: data.catalog.phoneNumberId,
        channelNumber: data.catalog.channelNumber || channelNo,
        displayPhone:
          data.catalog.displayPhone || activeWabaAccount?.displayPhone,
        source: data.catalog.source || "META_LIVE",
        metaSynced: Boolean(data.metaSynced),
      };

      setCatalogs((prev) => [
        added,
        ...prev.filter(
          (c) => !(c.id === added.id && c.wabaId === added.wabaId)
        ),
      ]);
      setSelectedCatalogId(added.id);
      setNewCatalogName("");
      setStatusMessage(
        `Live catalog "${added.name}" (ID: ${added.id}) created in Meta Business Manager for Channel #${channelNo}.`
      );
      await loadCatalogs(userId, selectedWabaId);
      setWorkspaceTab("catalogs");
      setActiveView("workspace");
    } catch (err) {
      console.error("Create catalog error:", err);
      setErrorMessage("Network error while creating catalog.");
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleConnectExistingCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId || !selectedWabaId) {
      setErrorMessage("Please sign in and select a WhatsApp number.");
      return;
    }

    const cleanId = newCatalogId.trim();
    const cleanName = newCatalogName.trim();
    if (!cleanId) {
      setErrorMessage("Please enter an existing Meta Catalogue ID.");
      return;
    }

    setSavingCatalog(true);
    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const res = await fetch("/api/catalogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "connect_catalog",
          catalogId: cleanId,
          name: cleanName,
          wabaId: selectedWabaId,
          channelNumber: channelNo,
          userId,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success || !data.catalog) {
        setErrorMessage(data?.error || "Could not connect catalog.");
        return;
      }

      setNewCatalogId("");
      setNewCatalogName("");
      setSelectedCatalogId(String(data.catalog.id));
      setStatusMessage(
        `Catalog "${data.catalog.name}" (${data.catalog.id}) connected.`
      );
      await loadCatalogs(userId, selectedWabaId);
    } catch (err) {
      console.error("Connect catalog error:", err);
      setErrorMessage("Network error while connecting catalog.");
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleDraftChange = (
    tempId: string,
    field: keyof EssentialProductDraft,
    value: string
  ) => {
    setDraftRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, [field]: value } : r))
    );
  };

  const handleSaveProducts = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId || !selectedWabaId || !selectedCatalogId) {
      setErrorMessage("Please select a channel and catalog first.");
      return;
    }

    const validRows = draftRows.filter((r) => r.title.trim().length > 0);
    if (validRows.length === 0) {
      setErrorMessage("Please enter at least one Product Title.");
      return;
    }

    for (const row of validRows) {
      const p = Number(row.price);
      if (row.price.trim() === "" || Number.isNaN(p) || p < 0) {
        setErrorMessage(`Please enter a valid price for "${row.title}".`);
        return;
      }
    }

    setSavingItem(true);
    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const payloadItems = validRows.map((row, idx) => ({
        title: row.title.trim(),
        price: Number(row.price),
        salePrice:
          row.salePrice.trim() !== "" && !Number.isNaN(Number(row.salePrice))
            ? Number(row.salePrice)
            : null,
        retailerId: row.contentId.trim() || `SKU_${Date.now()}_${idx + 1}`,
        contentId: row.contentId.trim() || undefined,
        availability: row.availability || "in stock",
        imageUrl: row.imageUrl.trim(),
        link: row.link.trim(),
        description: row.description.trim(),
        condition: "new",
        status: "active",
        currency: "INR",
      }));

      const res = await fetch("/api/catalogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "add_items_batch",
          userId,
          wabaId: selectedWabaId,
          channelNumber: channelNo,
          catalogId: selectedCatalogId,
          catalogName: selectedCatalogObj?.name,
          items: payloadItems,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data?.error || "Failed to save product(s).");
        return;
      }

      setDraftRows([createEmptyDraft(1)]);
      setStatusMessage(
        data.syncedToMeta
          ? `${payloadItems.length} product(s) saved and synced live to Meta.`
          : `${payloadItems.length} product(s) saved.${
              data.metaWarning ? ` (${data.metaWarning})` : ""
            }`
      );
      await loadProducts(userId, selectedWabaId, selectedCatalogId);
      setWorkspaceTab("products");
      setActiveView("workspace");
    } catch (err) {
      console.error("Save product error:", err);
      setErrorMessage("Network error while saving product(s).");
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteProduct = async (itemId: string) => {
    if (!itemId || !userId) return;
    setErrorMessage("");
    setStatusMessage("");
    try {
      const params = new URLSearchParams({ id: itemId, userId });
      if (selectedCatalogId) params.set("catalogId", selectedCatalogId);

      const res = await fetch(`/api/catalogs/items?${params.toString()}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data?.error || "Failed to delete product.");
        return;
      }
      setStatusMessage("Product deleted.");
      await loadProducts(userId, selectedWabaId, selectedCatalogId);
    } catch (err) {
      console.error("Delete product error:", err);
      setErrorMessage("Network error while deleting product.");
    }
  };

  const handleRecordOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");

    if (!userId || !selectedWabaId || !selectedCatalogId) {
      setErrorMessage("Select channel and catalog before recording an order.");
      return;
    }
    if (!orderBuyerPhone.trim()) {
      setErrorMessage("Buyer phone number is required.");
      return;
    }

    setSavingOrder(true);
    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const res = await fetch("/api/catalogs/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId,
          wabaId: selectedWabaId,
          channelNumber: channelNo,
          catalogId: selectedCatalogId,
          buyerPhone: orderBuyerPhone.trim(),
          buyerName: orderBuyerName.trim() || undefined,
          itemsCount: Math.max(1, Number(orderItemsCount || 1)),
          totalAmount: Math.max(0, Number(orderAmount || 0)),
          currency: "INR",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data?.error || "Failed to record order.");
        return;
      }

      setOrderBuyerPhone("");
      setOrderBuyerName("");
      setOrderItemsCount("1");
      setOrderAmount("");
      setStatusMessage("Order recorded and live report updated.");
      await loadCatalogActivity(
        userId,
        selectedWabaId,
        selectedCatalogId,
        fromDate,
        toDate
      );
    } catch (err) {
      console.error("Record order error:", err);
      setErrorMessage("Network error while recording order.");
    } finally {
      setSavingOrder(false);
    }
  };

  const filteredCatalogs = catalogs.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
  });

  const filteredProducts = products.filter((p) => {
    const q = productSearchQuery.trim().toLowerCase();
    if (!q) return true;
    const title = String(p.title || p.name || "").toLowerCase();
    const sku = String(p.retailerId || p.retailer_id || p.id || "").toLowerCase();
    return title.includes(q) || sku.includes(q);
  });

  return (
    <div className="w-full min-h-full bg-[#f4f7f5] p-4 sm:p-6 text-xs font-sans text-slate-800">
      <div className="w-full space-y-5">
        {/* Top Bar */}
        <div className="w-full flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-xl px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-600 text-white font-bold text-[11px]">
              W
            </span>
            <button
              type="button"
              onClick={() => setActiveView("hub")}
              className="font-bold text-slate-900 hover:text-emerald-700 cursor-pointer"
            >
              Commerce Manager
            </button>
            {activeView !== "hub" && (
              <>
                <span className="text-slate-400">›</span>
                <span className="font-semibold text-slate-700">
                  {activeView === "create"
                    ? "New catalogue"
                    : activeView === "workspace"
                    ? workspaceTab === "products"
                      ? "Products"
                      : "Manage Catalog"
                    : activeView === "add-item"
                    ? "Add Product"
                    : "Catalog Activity"}
                </span>
              </>
            )}

            {!loadingWabas && (
              <span className="ml-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                Channel #{activeChannelNumber}
              </span>
            )}

            {effectiveBusinessId && (
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-mono font-semibold">
                BM ID: {effectiveBusinessId}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!loadingWabas && wabaAccounts.length > 0 && (
              <select
                value={selectedWabaId}
                onChange={(e) => setSelectedWabaId(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 hover:bg-white font-mono text-slate-800 font-semibold"
              >
                {wabaAccounts.map((acc, idx) => (
                  <option key={acc.id || acc.wabaId} value={acc.wabaId}>
                    Channel #{idx + 1} — {acc.displayPhone || "Number"} (
                    {acc.displayName || "WABA"})
                  </option>
                ))}
              </select>
            )}

            {catalogs.length > 0 && (
              <select
                value={selectedCatalogId}
                onChange={(e) => setSelectedCatalogId(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 hover:bg-white text-slate-800 font-semibold"
              >
                {catalogs.map((cat) => (
                  <option key={`${cat.wabaId}:${cat.id}`} value={cat.id}>
                    {cat.name} ({cat.id})
                  </option>
                ))}
              </select>
            )}

            {activeView !== "hub" && (
              <button
                type="button"
                onClick={() => {
                  setStatusMessage("");
                  setErrorMessage("");
                  setActiveView("hub");
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                ← Back
              </button>
            )}
          </div>
        </div>

        {/* Status & Error Banners */}
        {statusMessage && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2">
            <span>✅ {statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage("")}
              className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2">
            <span>❌ {errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage("")}
              className="text-rose-700 hover:text-rose-950 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {!loadingWabas && wabaAccounts.length === 0 && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-xl text-xs font-medium">
            No onboarded WhatsApp Business number found. Please onboard a number
            first.
          </div>
        )}

        {/* VIEW 1: SIMPLE 3-CARD HUB */}
        {activeView === "hub" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                setNewCatalogName("");
                setActiveView("create");
              }}
              className="group bg-white border border-slate-200/80 hover:border-blue-400 rounded-xl p-6 text-center shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[160px]"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                ➕
              </div>
              <div className="text-xs font-bold text-slate-900">
                Create Catalog
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Create live catalogue in Meta Business Manager
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setWorkspaceTab("catalogs");
                setActiveView("workspace");
              }}
              className="group bg-white border border-slate-200/80 hover:border-emerald-400 rounded-xl p-6 text-center shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[160px]"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                📦
              </div>
              <div className="text-xs font-bold text-slate-900">
                Manage Catalog & Products
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                View live catalogs, connect ID, or add/delete products
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("activity")}
              className="group bg-white border border-slate-200/80 hover:border-amber-400 rounded-xl p-6 text-center shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[160px]"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                📊
              </div>
              <div className="text-xs font-bold text-slate-900">
                Live Activity Report
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Real-time orders, buyers, and revenue insights
              </div>
            </button>
          </div>
        )}

        {/* VIEW 2: META BUSINESS MANAGER STYLE NEW CATALOGUE FLOW */}
        {activeView === "create" && (
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-2xs space-y-5">
            <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Catalogues › New catalogue
                </h2>
                <p className="text-[11px] text-slate-500 font-mono">
                  Channel #{activeChannelNumber} •{" "}
                  {activeWabaAccount?.displayPhone || selectedWabaId || "None"}{" "}
                  {effectiveBusinessId
                    ? `• Business Manager: ${effectiveBusinessId}`
                    : "• Auto-detecting Business Manager from number..."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWorkspaceTab("catalogs");
                  setActiveView("workspace");
                }}
                className="px-3 py-1.5 rounded-lg border bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
              >
                View Existing Catalogs →
              </button>
            </div>

            <form
              onSubmit={handleCreateNewCatalog}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Left Step Indicator (Meta Commerce Manager style) */}
              <div className="lg:col-span-3 border rounded-xl p-4 bg-slate-50/70 space-y-2.5">
                <div className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  ● Settings & Catalogue Type
                </div>
                <div className="text-xs text-slate-500 px-3 py-1.5">
                  ○ Business Portfolio ({effectiveBusinessId || "Auto"})
                </div>
                <div className="text-xs text-slate-500 px-3 py-1.5">
                  ○ Add Products & Activity
                </div>
              </div>

              {/* Right Setup Form */}
              <div className="lg:col-span-9 max-w-2xl space-y-4">
                <div>
                  <div className="font-bold text-slate-900 text-xs">
                    Set up your catalogue
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Store and manage information about the products or services
                    you want to promote on WhatsApp.
                  </p>
                </div>

                {!loadingWabas && wabaAccounts.length > 0 && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      WhatsApp Channel *
                    </label>
                    <select
                      value={selectedWabaId}
                      onChange={(e) => setSelectedWabaId(e.target.value)}
                      className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white font-semibold text-slate-800"
                    >
                      {wabaAccounts.map((acc, idx) => (
                        <option key={acc.id || acc.wabaId} value={acc.wabaId}>
                          Channel #{idx + 1} — {acc.displayPhone || "Number"} (
                          {acc.displayName || "WABA"})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Choose what best describes your products or services *
                  </label>
                  <select
                    value={catalogTypeLabel}
                    onChange={(e) => {
                      const picked = META_CATALOG_TYPES.find(
                        (item) => item.label === e.target.value
                      );
                      setCatalogTypeLabel(e.target.value);
                      setCatalogVertical(picked?.value || "commerce");
                    }}
                    className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white font-medium text-slate-800"
                  >
                    {META_CATALOG_TYPES.map((opt, idx) => (
                      <option key={`${opt.label}_${idx}`} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Catalogue name *
                  </label>
                  <input
                    type="text"
                    value={newCatalogName}
                    onChange={(e) => setNewCatalogName(e.target.value)}
                    placeholder="e.g. My Business Catalogue"
                    className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white"
                  />
                </div>

                <div className="flex items-center justify-between border rounded-xl p-3.5 bg-slate-50/70 gap-3">
                  <div>
                    <div className="font-bold text-slate-800">
                      Give people access
                    </div>
                    <div className="text-[11px] text-slate-500">
                      People in your business portfolio can manage this
                      catalogue.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={givePeopleAccess}
                    onChange={(e) => setGivePeopleAccess(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>

                <div className="border rounded-xl p-3.5 bg-slate-50/70 space-y-1">
                  <div className="font-bold text-slate-800">
                    Connect your data
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    WABA: {selectedWabaId || "None"} • Business Manager:{" "}
                    {effectiveBusinessId ||
                      "Will auto-detect from WABA token on create"}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={savingCatalog || wabaAccounts.length === 0}
                    className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {savingCatalog ? "Creating Live..." : "Create Catalogue"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView("hub")}
                    className="px-4 py-2.5 rounded-lg border bg-white hover:bg-slate-50 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 3: MANAGE CATALOGS & PRODUCTS */}
        {activeView === "workspace" && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-xl px-4 py-3 shadow-2xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("catalogs")}
                  className={`px-3.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                    workspaceTab === "catalogs"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Catalogs ({catalogs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("products")}
                  className={`px-3.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                    workspaceTab === "products"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Products ({products.length})
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setNewCatalogName("");
                    setActiveView("create");
                  }}
                  className="px-3.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold cursor-pointer"
                >
                  + Create Catalog
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("add-item")}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  + Add Product
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("activity")}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                >
                  Activity Report
                </button>
              </div>
            </div>

            {workspaceTab === "catalogs" && (
              <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                  <div className="font-bold text-slate-900">
                    Connect Existing Meta Catalog ID
                  </div>
                  <form
                    onSubmit={handleConnectExistingCatalog}
                    className="space-y-3"
                  >
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        CATALOGUE ID *
                      </label>
                      <input
                        type="text"
                        value={newCatalogId}
                        onChange={(e) => setNewCatalogId(e.target.value)}
                        placeholder="e.g. 123456789012345"
                        className="w-full border rounded-lg p-2.5 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        CATALOG NAME (OPTIONAL)
                      </label>
                      <input
                        type="text"
                        value={newCatalogName}
                        onChange={(e) => setNewCatalogName(e.target.value)}
                        placeholder="e.g. Main Catalog"
                        className="w-full border rounded-lg p-2.5 bg-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingCatalog || wabaAccounts.length === 0}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {savingCatalog ? "Connecting..." : "Connect Catalog"}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-bold text-slate-900">
                      Connected Catalogs ({filteredCatalogs.length})
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search name or ID..."
                        className="border rounded-lg px-3 py-1.5 bg-slate-50 focus:bg-white w-44"
                      />
                      <button
                        type="button"
                        onClick={() => loadCatalogs(userId, selectedWabaId)}
                        className="px-3 py-1.5 rounded-lg border bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
                      >
                        Sync
                      </button>
                    </div>
                  </div>

                  {loadingCatalogs ? (
                    <div className="p-10 text-center text-slate-500 border rounded-xl">
                      Loading catalogs...
                    </div>
                  ) : filteredCatalogs.length === 0 ? (
                    <div className="p-10 text-center text-slate-500 border rounded-xl bg-slate-50/50">
                      No catalog found for this channel yet. Create one or
                      connect an existing ID.
                    </div>
                  ) : (
                    <div className="divide-y border rounded-xl overflow-hidden">
                      {filteredCatalogs.map((cat) => {
                        const isSelected = cat.id === selectedCatalogId;
                        return (
                          <div
                            key={`${cat.wabaId}:${cat.id}`}
                            onClick={() => setSelectedCatalogId(cat.id)}
                            className={`p-3.5 flex items-center justify-between gap-3 cursor-pointer ${
                              isSelected
                                ? "bg-emerald-50/70"
                                : "bg-white hover:bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate">
                                🛍️ {cat.name}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                                ID: {cat.id}
                                {cat.source ? ` • ${cat.source}` : ""}
                              </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                              {isSelected ? "Active" : "Select"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {workspaceTab === "products" && (
              <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <input
                    type="text"
                    value={productSearchQuery}
                    onChange={(e) => setProductSearchQuery(e.target.value)}
                    placeholder="Search product or SKU..."
                    className="border rounded-lg px-3 py-1.5 bg-slate-50 focus:bg-white w-64"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      loadProducts(userId, selectedWabaId, selectedCatalogId)
                    }
                    className="px-3 py-1.5 rounded-lg border bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
                  >
                    {loadingProducts ? "Loading..." : "Refresh"}
                  </button>
                </div>

                {loadingProducts ? (
                  <div className="p-8 text-center text-slate-500 border rounded-xl">
                    Loading products...
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 border rounded-xl bg-slate-50/50">
                    No products in this catalog yet. Click{" "}
                    <span className="font-bold text-slate-800">
                      + Add Product
                    </span>{" "}
                    to add items.
                  </div>
                ) : (
                  <div className="overflow-x-auto border rounded-xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b text-slate-600">
                          <th className="p-2.5 font-bold">PRODUCT</th>
                          <th className="p-2.5 font-bold">SKU / ID</th>
                          <th className="p-2.5 font-bold">PRICE</th>
                          <th className="p-2.5 font-bold">AVAILABILITY</th>
                          <th className="p-2.5 font-bold text-right">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredProducts.map((prod, idx) => {
                          const pId = String(prod.id || `prod_${idx}`);
                          const pTitle = String(
                            prod.title || prod.name || "Untitled Product"
                          );
                          const pSku = String(
                            prod.retailerId || prod.retailer_id || prod.id || "-"
                          );
                          return (
                            <tr
                              key={`${pId}_${idx}`}
                              className="hover:bg-slate-50/60"
                            >
                              <td className="p-2.5 font-bold text-slate-900">
                                {pTitle}
                              </td>
                              <td className="p-2.5 font-mono text-slate-600">
                                {pSku}
                              </td>
                              <td className="p-2.5 font-mono font-semibold text-slate-800">
                                {prod.price ?? 0} {prod.currency || "INR"}
                              </td>
                              <td className="p-2.5 text-slate-700">
                                {prod.availability || "in stock"}
                              </td>
                              <td className="p-2.5 text-right">
                                {prod.id && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteProduct(String(prod.id))
                                    }
                                    className="px-2.5 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* VIEW 4: CLEAN ADD PRODUCT FORM + LIVE PREVIEW */}
        {activeView === "add-item" && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="font-bold text-slate-900">Add Product</div>
                <p className="text-[11px] text-slate-500 font-mono">
                  Catalog:{" "}
                  {selectedCatalogObj?.name || selectedCatalogId || "None"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView("workspace")}
                className="px-3 py-1.5 rounded-lg border bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
              >
                ← Back
              </button>
            </div>

            <form
              onSubmit={handleSaveProducts}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
            >
              <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs space-y-4">
                {draftRows.map((row, index) => (
                  <div
                    key={row.tempId}
                    className="border rounded-xl p-4 bg-slate-50/50 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        Product #{index + 1}
                      </span>
                      {draftRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftRows((prev) =>
                              prev.filter((r) => r.tempId !== row.tempId)
                            )
                          }
                          className="text-rose-600 hover:underline font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          TITLE *
                        </label>
                        <input
                          type="text"
                          value={row.title}
                          onChange={(e) =>
                            handleDraftChange(row.tempId, "title", e.target.value)
                          }
                          placeholder="Product name"
                          className="w-full border rounded-lg p-2 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          SKU / ID
                        </label>
                        <input
                          type="text"
                          value={row.contentId}
                          onChange={(e) =>
                            handleDraftChange(
                              row.tempId,
                              "contentId",
                              e.target.value
                            )
                          }
                          placeholder="e.g. SKU-001"
                          className="w-full border rounded-lg p-2 bg-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          PRICE (INR) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={row.price}
                          onChange={(e) =>
                            handleDraftChange(row.tempId, "price", e.target.value)
                          }
                          placeholder="0.00"
                          className="w-full border rounded-lg p-2 bg-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          SALE PRICE (OPTIONAL)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={row.salePrice}
                          onChange={(e) =>
                            handleDraftChange(
                              row.tempId,
                              "salePrice",
                              e.target.value
                            )
                          }
                          placeholder="0.00"
                          className="w-full border rounded-lg p-2 bg-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          AVAILABILITY
                        </label>
                        <select
                          value={row.availability}
                          onChange={(e) =>
                            handleDraftChange(
                              row.tempId,
                              "availability",
                              e.target.value
                            )
                          }
                          className="w-full border rounded-lg p-2 bg-white"
                        >
                          <option value="in stock">In stock</option>
                          <option value="out of stock">Out of stock</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          IMAGE URL
                        </label>
                        <input
                          type="url"
                          value={row.imageUrl}
                          onChange={(e) =>
                            handleDraftChange(
                              row.tempId,
                              "imageUrl",
                              e.target.value
                            )
                          }
                          placeholder="https://..."
                          className="w-full border rounded-lg p-2 bg-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-bold text-slate-700 mb-1">
                          PRODUCT LINK
                        </label>
                        <input
                          type="url"
                          value={row.link}
                          onChange={(e) =>
                            handleDraftChange(row.tempId, "link", e.target.value)
                          }
                          placeholder="https://..."
                          className="w-full border rounded-lg p-2 bg-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-bold text-slate-700 mb-1">
                          DESCRIPTION
                        </label>
                        <input
                          type="text"
                          value={row.description}
                          onChange={(e) =>
                            handleDraftChange(
                              row.tempId,
                              "description",
                              e.target.value
                            )
                          }
                          placeholder="Short description"
                          className="w-full border rounded-lg p-2 bg-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-1 flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftRows((prev) => [
                        ...prev,
                        createEmptyDraft(prev.length + 1),
                      ])
                    }
                    className="px-3.5 py-2 rounded-lg border bg-slate-50 hover:bg-slate-100 font-bold cursor-pointer"
                  >
                    + Add Another Product
                  </button>

                  <button
                    type="submit"
                    disabled={savingItem || !selectedCatalogId}
                    className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {savingItem ? "Saving..." : "Save Product(s)"}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-3">
                <div className="font-bold text-slate-900">Live Preview</div>
                <div className="border rounded-xl p-3 bg-slate-50 space-y-2.5">
                  <div className="aspect-square rounded-lg bg-white border flex items-center justify-center overflow-hidden text-slate-400">
                    {primaryDraft?.imageUrl ? (
                      <img
                        src={primaryDraft.imageUrl}
                        alt={primaryDraft.title || "Product preview"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px]">No image URL</span>
                    )}
                  </div>
                  <div className="font-bold text-slate-900 text-xs truncate">
                    {primaryDraft?.title || "Product Title"}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-2">
                    {primaryDraft?.description || "Product description"}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold font-mono text-emerald-700 text-xs">
                      ₹{primaryDraft?.salePrice || primaryDraft?.price || "0.00"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      {primaryDraft?.availability || "in stock"}
                    </span>
                  </div>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 5: REAL LIVE ACTIVITY & REVENUE REPORT */}
        {activeView === "activity" && (
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-2xs space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Live Catalog Activity Report
                </h2>
                <p className="text-[11px] text-slate-500 font-mono">
                  Channel #{activeChannelNumber} •{" "}
                  {activeWabaAccount?.displayPhone || selectedWabaId || "All"}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="date"
                  value={draftFromDate}
                  onChange={(e) => setDraftFromDate(e.target.value)}
                  className="border rounded-lg px-2.5 py-1.5 bg-slate-50 font-mono"
                />
                <span className="text-slate-400">-</span>
                <input
                  type="date"
                  value={draftToDate}
                  onChange={(e) => setDraftToDate(e.target.value)}
                  className="border rounded-lg px-2.5 py-1.5 bg-slate-50 font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    setFromDate(draftFromDate);
                    setToDate(draftToDate);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  Apply
                </button>
                <button
                  type="button"
                  onClick={() =>
                    loadCatalogActivity(
                      userId,
                      selectedWabaId,
                      selectedCatalogId,
                      fromDate,
                      toDate
                    )
                  }
                  className="px-3 py-1.5 rounded-lg border bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  {loadingActivity ? "Refreshing..." : "Refresh"}
                </button>
                <Link
                  href="/dashboard/templates/create"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  + Catalog Template
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="border rounded-xl p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">Total Orders</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                  {activityData.summary.totalOrders}
                </div>
              </div>
              <div className="border rounded-xl p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">Total Revenue</div>
                <div className="text-lg font-bold text-emerald-700 mt-0.5 font-mono">
                  ₹{Number(activityData.summary.totalRevenue || 0).toFixed(2)}
                </div>
              </div>
              <div className="border rounded-xl p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">Items Sold</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                  {activityData.summary.totalItemsSold}
                </div>
              </div>
              <div className="border rounded-xl p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">Unique Buyers</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                  {activityData.summary.uniqueBuyers}
                </div>
              </div>
              <div className="border rounded-xl p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">
                  Avg. Order Value
                </div>
                <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                  ₹{Number(activityData.summary.avgOrderValue || 0).toFixed(2)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border rounded-xl p-4 space-y-2">
                <div className="font-bold text-slate-900">Revenue Over Time</div>
                {activityData.revenueOverTime.length === 0 ? (
                  <div className="py-6 text-center text-slate-400 text-[11px]">
                    No orders in selected range.
                  </div>
                ) : (
                  <div className="divide-y max-h-44 overflow-y-auto">
                    {activityData.revenueOverTime.map((pt) => (
                      <div
                        key={pt.date}
                        className="py-1.5 flex items-center justify-between text-[11px] font-mono"
                      >
                        <span className="text-slate-600">{pt.date}</span>
                        <span className="font-bold text-emerald-700">
                          ₹{Number(pt.revenue || 0).toFixed(2)} ({pt.orders}{" "}
                          orders)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border rounded-xl p-4 space-y-2">
                <div className="font-bold text-slate-900">Revenue by Catalog</div>
                {activityData.revenueByCatalog.length === 0 ? (
                  <div className="py-6 text-center text-slate-400 text-[11px]">
                    No catalog revenue recorded yet.
                  </div>
                ) : (
                  <div className="divide-y max-h-44 overflow-y-auto">
                    {activityData.revenueByCatalog.map((row) => (
                      <div
                        key={`${row.catalogId}:${row.channelNumber}`}
                        className="py-1.5 flex items-center justify-between text-[11px]"
                      >
                        <span className="font-semibold text-slate-800 truncate">
                          {row.catalogName} (Ch #{row.channelNumber})
                        </span>
                        <span className="font-bold font-mono text-emerald-700 shrink-0 ml-2">
                          ₹{Number(row.revenue || 0).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <form
              onSubmit={handleRecordOrder}
              className="border rounded-xl p-3.5 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
            >
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  BUYER PHONE *
                </label>
                <input
                  type="text"
                  value={orderBuyerPhone}
                  onChange={(e) => setOrderBuyerPhone(e.target.value)}
                  placeholder="9198XXXXXXXX"
                  className="w-full border rounded-lg px-2.5 py-1.5 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  BUYER NAME
                </label>
                <input
                  type="text"
                  value={orderBuyerName}
                  onChange={(e) => setOrderBuyerName(e.target.value)}
                  placeholder="Optional"
                  className="w-full border rounded-lg px-2.5 py-1.5 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  ITEMS
                </label>
                <input
                  type="number"
                  min="1"
                  value={orderItemsCount}
                  onChange={(e) => setOrderItemsCount(e.target.value)}
                  className="w-full border rounded-lg px-2.5 py-1.5 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  AMOUNT (INR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={orderAmount}
                  onChange={(e) => setOrderAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full border rounded-lg px-2.5 py-1.5 bg-white font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={savingOrder || !selectedCatalogId}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {savingOrder ? "Saving..." : "+ Record Order"}
              </button>
            </form>

            <div className="border rounded-xl divide-y">
              {activityData.recentOrders.length === 0 ? (
                <div className="p-6 text-center text-slate-500">
                  No orders in the selected date range.
                </div>
              ) : (
                activityData.recentOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-slate-800">
                        {ord.buyerName || ord.buyerPhone} •{" "}
                        <span className="font-mono text-[11px] text-slate-500">
                          {ord.buyerPhone}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Channel #{ord.channelNumber} • Items: {ord.itemsCount} •{" "}
                        {new Date(ord.orderedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <span className="text-xs font-bold font-mono text-emerald-700">
                      ₹{Number(ord.totalAmount || 0).toFixed(2)} {ord.currency}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}