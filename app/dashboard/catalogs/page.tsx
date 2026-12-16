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
  brand?: string;
  color?: string;
  size?: string;
  metaSyncStatus?: string;
}

interface DataFeedRecord {
  id: string;
  name?: string;
  fileName?: string;
  totalRows?: number;
  importedCount?: number;
  failedCount?: number;
  status?: string;
  lastUpdate?: string;
  createdAt?: string;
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
    "hub" | "manage" | "add-item" | "activity"
  >("hub");

  const [userId, setUserId] = useState("");
  const [wabaAccounts, setWabaAccounts] = useState<any[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState("");
  const [loadingWabas, setLoadingWabas] = useState(true);

  const [catalogs, setCatalogs] = useState<ConnectedCatalog[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState("");
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Connect Catalog State
  const [newCatalogId, setNewCatalogId] = useState("");
  const [newCatalogName, setNewCatalogName] = useState("");
  const [savingCatalog, setSavingCatalog] = useState(false);

  // Catalog Items & Feeds State
  const [products, setProducts] = useState<CatalogProductItem[]>([]);
  const [feeds, setFeeds] = useState<DataFeedRecord[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Add Catalog Item - Tab State ("manual" | "file")
  const [addItemTab, setAddItemTab] = useState<"manual" | "file">("manual");
  const [itemTitle, setItemTitle] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemLink, setItemLink] = useState("");
  const [itemImageUrl, setItemImageUrl] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemSalePrice, setItemSalePrice] = useState("");
  const [itemCondition, setItemCondition] = useState("new");
  const [itemAvailability, setItemAvailability] = useState("in stock");
  const [itemStatus, setItemStatus] = useState("active");
  const [itemBrand, setItemBrand] = useState("");
  const [itemContentId, setItemContentId] = useState("");
  const [itemColor, setItemColor] = useState("");
  const [itemGender, setItemGender] = useState("");
  const [itemMaterial, setItemMaterial] = useState("");
  const [itemPattern, setItemPattern] = useState("");
  const [itemSize, setItemSize] = useState("");
  const [savingItem, setSavingItem] = useState(false);

  // Data File Upload State
  const [feedFileName, setFeedFileName] = useState("");
  const [feedCsvContent, setFeedCsvContent] = useState("");
  const [uploadingFeed, setUploadingFeed] = useState(false);

  // Catalog Activity State
  const defaultDates = getDefaultDateRange();
  const [fromDate, setFromDate] = useState(defaultDates.from);
  const [toDate, setToDate] = useState(defaultDates.to);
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

  // Optional live order entry inside Activity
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
      if (data && data.success && Array.isArray(data.wabaAccounts)) {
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
        return;
      }

      setLoadingCatalogs(true);
      setErrorMessage("");
      try {
        const channelNo = getActiveChannelNumber(wabaId);
        const params = new URLSearchParams();
        params.set("userId", uid);
        params.set("wabaId", wabaId);
        params.set("channel", String(channelNo));

        const res = await fetch(`/api/catalogs?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          setCatalogs([]);
          setSelectedCatalogId("");
          setErrorMessage(
            data && data.error ? data.error : "Failed to load catalogs"
          );
          return;
        }

        const list: ConnectedCatalog[] = Array.isArray(data.catalogs)
          ? data.catalogs
          : [];
        const onboardedOnly = list.filter((item) => item.wabaId === wabaId);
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
        setErrorMessage("Network error while fetching catalogs.");
      } finally {
        setLoadingCatalogs(false);
      }
    },
    [getActiveChannelNumber]
  );

  const loadCatalogProductsAndFeeds = useCallback(
    async (uid: string, wabaId: string, catId: string) => {
      if (!uid || !wabaId || !catId) {
        setProducts([]);
        setFeeds([]);
        return;
      }

      setLoadingDetails(true);
      try {
        const channelNo = getActiveChannelNumber(wabaId);
        const baseParams = new URLSearchParams({
          userId: uid,
          wabaId,
          channel: String(channelNo),
          catalogId: catId,
        });

        const [prodRes, feedRes] = await Promise.all([
          fetch(`/api/catalogs?${baseParams.toString()}&mode=products`, {
            cache: "no-store",
            credentials: "include",
          }),
          fetch(`/api/catalogs?${baseParams.toString()}&mode=feeds`, {
            cache: "no-store",
            credentials: "include",
          }),
        ]);

        if (prodRes.ok) {
          const pJson = await prodRes.json();
          setProducts(Array.isArray(pJson?.products) ? pJson.products : []);
        } else {
          setProducts([]);
        }

        if (feedRes.ok) {
          const fJson = await feedRes.json();
          setFeeds(Array.isArray(fJson?.feeds) ? fJson.feeds : []);
        } else {
          setFeeds([]);
        }
      } catch (err) {
        console.error("Error loading products/feeds:", err);
        setProducts([]);
        setFeeds([]);
      } finally {
        setLoadingDetails(false);
      }
    },
    [getActiveChannelNumber]
  );

  const loadCatalogActivity = useCallback(
    async (uid: string, wabaId: string, catId: string, from: string, to: string) => {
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
      loadCatalogProductsAndFeeds(userId, selectedWabaId, selectedCatalogId);
    } else {
      setProducts([]);
      setFeeds([]);
    }
  }, [userId, selectedWabaId, selectedCatalogId, loadCatalogProductsAndFeeds]);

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

  const handleConnectCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId) {
      setErrorMessage("Please sign in to link a catalog.");
      return;
    }

    if (!selectedWabaId) {
      setErrorMessage(
        "No onboarded WhatsApp number found under your logged-in account."
      );
      return;
    }

    const cleanId = newCatalogId.trim();
    const cleanName = newCatalogName.trim();

    if (!cleanId && !cleanName) {
      setErrorMessage("Please enter a Catalog ID or Catalog Name.");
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
        setErrorMessage(
          data && data.error ? data.error : "Could not connect catalog."
        );
        return;
      }

      const activeWabaObj = wabaAccounts.find(
        (acc) => acc.wabaId === selectedWabaId
      );

      const added: ConnectedCatalog = {
        id: String(data.catalog.id),
        dbId: data.catalog.dbId,
        name: String(data.catalog.name),
        wabaId: selectedWabaId,
        phoneNumberId: data.catalog.phoneNumberId,
        channelNumber: data.catalog.channelNumber || channelNo,
        displayPhone:
          data.catalog.displayPhone || activeWabaObj?.displayPhone,
        source: "database",
      };

      setCatalogs((prev) => {
        const filtered = prev.filter(
          (c) => !(c.id === added.id && c.wabaId === added.wabaId)
        );
        return [added, ...filtered];
      });
      setSelectedCatalogId(added.id);

      setNewCatalogId("");
      setNewCatalogName("");
      setStatusMessage(
        `Catalog "${added.name}" (ID: ${added.id}) linked to Channel #${channelNo} (${
          added.displayPhone || selectedWabaId
        }).`
      );
    } catch (err) {
      console.error("Connect catalog error:", err);
      setErrorMessage("Network error while saving catalog.");
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleSaveManualItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId || !selectedWabaId) {
      setErrorMessage("Please sign in and select a valid WhatsApp channel.");
      return;
    }
    if (!selectedCatalogId) {
      setErrorMessage("Please select a catalog first.");
      return;
    }
    if (!itemTitle.trim()) {
      setErrorMessage("Item Title is required.");
      return;
    }

    const numericPrice = Number(itemPrice);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      setErrorMessage("Please enter a valid price.");
      return;
    }

    setSavingItem(true);
    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const selectedCat = catalogs.find((c) => c.id === selectedCatalogId);
      const res = await fetch("/api/catalogs/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId,
          wabaId: selectedWabaId,
          channelNumber: channelNo,
          catalogId: selectedCatalogId,
          catalogName: selectedCat?.name,
          items: [
            {
              title: itemTitle.trim(),
              description: itemDescription.trim(),
              link: itemLink.trim(),
              imageUrl: itemImageUrl.trim(),
              price: numericPrice,
              salePrice:
                itemSalePrice.trim() !== "" ? Number(itemSalePrice) : null,
              condition: itemCondition,
              availability: itemAvailability,
              status: itemStatus,
              brand: itemBrand.trim(),
              retailerId:
                itemContentId.trim() || `SKU_${Date.now()}`,
              contentId: itemContentId.trim() || undefined,
              color: itemColor.trim(),
              gender: itemGender.trim(),
              material: itemMaterial.trim(),
              pattern: itemPattern.trim(),
              size: itemSize.trim(),
              currency: "INR",
            },
          ],
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data?.error || "Failed to save catalog item.");
        return;
      }

      setItemTitle("");
      setItemDescription("");
      setItemLink("");
      setItemImageUrl("");
      setItemPrice("");
      setItemSalePrice("");
      setItemBrand("");
      setItemContentId("");
      setItemColor("");
      setItemGender("");
      setItemMaterial("");
      setItemPattern("");
      setItemSize("");

      setStatusMessage(
        data.syncedToMeta
          ? "Catalog item saved to database and synced with Meta Commerce Manager."
          : "Catalog item saved to database."
      );
      await loadCatalogProductsAndFeeds(userId, selectedWabaId, selectedCatalogId);
    } catch (err) {
      console.error("Save manual item error:", err);
      setErrorMessage("Network error while saving catalog item.");
    } finally {
      setSavingItem(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setFeedCsvContent(String(ev.target?.result || ""));
    };
    reader.readAsText(file);
  };

  const handleUploadDataFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId || !selectedWabaId) {
      setErrorMessage("Please sign in and select a valid WhatsApp channel.");
      return;
    }
    if (!selectedCatalogId) {
      setErrorMessage("Please select a catalog for the data feed.");
      return;
    }
    if (!feedCsvContent.trim()) {
      setErrorMessage("Please select a CSV or TSV data file first.");
      return;
    }

    setUploadingFeed(true);
    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const selectedCat = catalogs.find((c) => c.id === selectedCatalogId);
      const res = await fetch("/api/catalogs/data-feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId,
          wabaId: selectedWabaId,
          channelNumber: channelNo,
          catalogId: selectedCatalogId,
          catalogName: selectedCat?.name,
          fileName: feedFileName || "catalog-feed.csv",
          csvContent: feedCsvContent,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data?.error || "Failed to import data feed.");
        return;
      }

      setFeedFileName("");
      setFeedCsvContent("");
      setStatusMessage(
        `Data feed imported: ${data.feed?.importedCount ?? 0} succeeded, ${
          data.feed?.failedCount ?? 0
        } failed.`
      );
      await loadCatalogProductsAndFeeds(userId, selectedWabaId, selectedCatalogId);
    } catch (err) {
      console.error("Upload data feed error:", err);
      setErrorMessage("Network error while uploading data feed.");
    } finally {
      setUploadingFeed(false);
    }
  };

  const handleDeleteProductItem = async (itemId: string) => {
    if (!itemId || !userId) return;
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch(
        `/api/catalogs/items?id=${encodeURIComponent(
          itemId
        )}&userId=${encodeURIComponent(userId)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data?.error || "Failed to delete item.");
        return;
      }
      setStatusMessage("Catalog item deleted.");
      await loadCatalogProductsAndFeeds(userId, selectedWabaId, selectedCatalogId);
    } catch (err) {
      console.error("Delete item error:", err);
      setErrorMessage("Network error while deleting item.");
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
      setStatusMessage("Order recorded and activity updated.");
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

  const filteredCatalogs = catalogs.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q)
    );
  });

  const activeWabaAccount = wabaAccounts.find(
    (acc) => acc.wabaId === selectedWabaId
  );
  const activeChannelNumber = selectedWabaId
    ? getActiveChannelNumber(selectedWabaId)
    : 1;

  return (
    <div className="w-full min-h-screen bg-[#f4f7f5] p-5 lg:p-7 text-xs font-sans">
      <div className="max-w-6xl space-y-5">
        {/* Top Bar: Commerce Title + Channel Switcher + Catalog Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-slate-800 flex-wrap">
            <span className="text-sm">📢</span>
            <h1 className="text-sm font-bold tracking-tight text-slate-900">
              Commerce
            </h1>
            {!loadingWabas && (
              <span className="ml-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                Channel #{activeChannelNumber} • {wabaAccounts.length} Onboarded{" "}
                {wabaAccounts.length === 1 ? "Number" : "Numbers"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {!loadingWabas && wabaAccounts.length > 0 && (
              <select
                value={selectedWabaId}
                onChange={(e) => setSelectedWabaId(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 bg-white font-mono text-slate-800 font-semibold shadow-2xs"
              >
                {wabaAccounts.map((acc, idx) => (
                  <option key={acc.id || acc.wabaId} value={acc.wabaId}>
                    Channel #{idx + 1} ({idx === 0 ? "Primary" : "Extra"}) —{" "}
                    {acc.displayPhone || "Onboarded Number"} (
                    {acc.displayName || "WABA"})
                  </option>
                ))}
              </select>
            )}

            {catalogs.length > 0 && (
              <select
                value={selectedCatalogId}
                onChange={(e) => setSelectedCatalogId(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-slate-800 font-semibold shadow-2xs"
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
                className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 shadow-2xs cursor-pointer"
              >
                ← Back to Commerce
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
            ✅ {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
            ❌ {errorMessage}
          </div>
        )}

        {!loadingWabas && wabaAccounts.length === 0 && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-xl text-xs font-medium">
            No onboarded WhatsApp Business numbers found under your logged-in
            account. Please onboard a number first to create or view catalogs.
          </div>
        )}

        {/* HUB VIEW */}
        {activeView === "hub" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setActiveView("manage")}
              className="group bg-white border border-slate-200/80 hover:border-emerald-400 rounded-xl p-5 text-center shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[155px]"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                📦
              </div>
              <div className="text-xs font-bold text-slate-900">
                Manage Catalog
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Connect Catalogs &amp; Manage Products
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("add-item")}
              className="group bg-white border border-slate-200/80 hover:border-emerald-400 rounded-xl p-5 text-center shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[155px]"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                ➕
              </div>
              <div className="text-xs font-bold text-slate-900">
                Add Catalog Items
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Data File (CSV/TSV) &amp; Manual Entry
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("activity")}
              className="group bg-white border border-slate-200/80 hover:border-emerald-400 rounded-xl p-5 text-center shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[155px]"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                📊
              </div>
              <div className="text-xs font-bold text-slate-900">
                Catalog Activity
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Live Orders, Revenue &amp; Buyer Metrics
              </div>
            </button>
          </div>
        )}

        {/* MANAGE CATALOG VIEW */}
        {activeView === "manage" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Connect / Link Catalog
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Linked under Channel #{activeChannelNumber} (
                    {activeWabaAccount?.displayPhone || selectedWabaId}).
                  </p>
                </div>

                <form onSubmit={handleConnectCatalog} className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      WHATSAPP CHANNEL ({wabaAccounts.length})
                    </label>
                    <select
                      value={selectedWabaId}
                      onChange={(e) => setSelectedWabaId(e.target.value)}
                      disabled={loadingWabas || wabaAccounts.length === 0}
                      className="w-full border rounded-lg p-2.5 bg-slate-50 font-mono text-slate-800 font-semibold disabled:opacity-60"
                    >
                      {loadingWabas ? (
                        <option value="">Loading onboarded numbers...</option>
                      ) : wabaAccounts.length === 0 ? (
                        <option value="">No onboarded numbers found</option>
                      ) : (
                        wabaAccounts.map((acc, idx) => (
                          <option key={acc.id || acc.wabaId} value={acc.wabaId}>
                            Channel #{idx + 1} ({idx === 0 ? "Primary" : "Extra"})
                            — {acc.displayPhone || "Onboarded Number"} ({acc.wabaId})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      META CATALOGUE ID
                    </label>
                    <input
                      type="text"
                      value={newCatalogId}
                      onChange={(e) => setNewCatalogId(e.target.value)}
                      placeholder="e.g. 123456789012345"
                      className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      CATALOGUE NAME
                    </label>
                    <input
                      type="text"
                      value={newCatalogName}
                      onChange={(e) => setNewCatalogName(e.target.value)}
                      placeholder="e.g. Main Store Product Catalog"
                      className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingCatalog || wabaAccounts.length === 0}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-lg shadow-2xs transition cursor-pointer disabled:opacity-50"
                  >
                    {savingCatalog ? "Saving..." : "+ Connect Catalog"}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Connected Catalogs ({filteredCatalogs.length})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Channel #{activeChannelNumber} •{" "}
                      <span className="font-mono font-semibold text-slate-700">
                        {activeWabaAccount?.displayPhone ||
                          selectedWabaId ||
                          "no number"}
                      </span>
                    </p>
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
                      Refresh
                    </button>
                  </div>
                </div>

                {loadingCatalogs ? (
                  <div className="p-8 text-center text-slate-500 border rounded-lg bg-slate-50/50">
                    Loading catalogs...
                  </div>
                ) : filteredCatalogs.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 border rounded-lg bg-slate-50/50 space-y-1">
                    <div className="font-bold text-slate-700">
                      No catalogs connected for this channel
                    </div>
                    <div className="text-[11px]">
                      Link a Meta Catalogue ID on the left for your selected
                      WhatsApp channel.
                    </div>
                  </div>
                ) : (
                  <div className="divide-y border rounded-lg overflow-hidden">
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
                            <div className="font-bold text-slate-900 text-xs truncate">
                              🛍️ {cat.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                              ID: {cat.id}
                              {cat.displayPhone
                                ? ` • Number: ${cat.displayPhone}`
                                : ""}
                              {typeof cat.productCount === "number"
                                ? ` • ${cat.productCount} products`
                                : ""}
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                            {isSelected ? "Selected" : cat.source || "Active"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Selected Catalog Products & Data Feeds */}
            {selectedCatalogId && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Catalog Products ({products.length}) &amp; Data Feeds (
                      {feeds.length})
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Catalog ID: {selectedCatalogId}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        loadCatalogProductsAndFeeds(
                          userId,
                          selectedWabaId,
                          selectedCatalogId
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
                    >
                      Refresh Items
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView("add-item")}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      + Add Catalog Items
                    </button>
                  </div>
                </div>

                {loadingDetails ? (
                  <div className="p-6 text-center text-slate-500">
                    Loading live items and feeds...
                  </div>
                ) : products.length === 0 ? (
                  <div className="p-6 text-center text-slate-500 border rounded-lg bg-slate-50/50">
                    No products found for this catalog yet. Use &quot;Add
                    Catalog Items&quot; to add via Manual Entry or Data File.
                  </div>
                ) : (
                  <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b text-slate-600">
                          <th className="p-2.5 font-bold">Product / SKU</th>
                          <th className="p-2.5 font-bold">Price</th>
                          <th className="p-2.5 font-bold">Availability</th>
                          <th className="p-2.5 font-bold">Status</th>
                          <th className="p-2.5 font-bold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {products.map((prod, index) => {
                          const pId = String(prod.id || `prod_${index}`);
                          const pName = String(
                            prod.title || prod.name || "Untitled Product"
                          );
                          const pSku = String(
                            prod.retailerId || prod.retailer_id || prod.id || "-"
                          );
                          return (
                            <tr key={`${pId}_${index}`} className="hover:bg-slate-50/60">
                              <td className="p-2.5">
                                <div className="font-bold text-slate-900">
                                  {pName}
                                </div>
                                <div className="text-[10px] font-mono text-slate-500">
                                  SKU: {pSku}
                                </div>
                              </td>
                              <td className="p-2.5 font-mono font-semibold text-slate-800">
                                {prod.price ?? 0} {prod.currency || "INR"}
                              </td>
                              <td className="p-2.5 text-slate-700">
                                {prod.availability || "in stock"}
                              </td>
                              <td className="p-2.5">
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  {prod.status || prod.visibility || "active"}
                                </span>
                              </td>
                              <td className="p-2.5 text-right">
                                {prod.id && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteProductItem(String(prod.id))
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

                {feeds.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="font-bold text-slate-800">
                      Data Feed History ({feeds.length})
                    </div>
                    <div className="divide-y border rounded-lg">
                      {feeds.map((feed, idx) => (
                        <div
                          key={`${feed.id || "feed"}_${idx}`}
                          className="p-2.5 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div>
                            <span className="font-bold text-slate-900">
                              {feed.fileName || feed.name || "Data Feed"}
                            </span>
                            {typeof feed.importedCount === "number" && (
                              <span className="text-slate-500 ml-2">
                                Imported: {feed.importedCount} /{" "}
                                {feed.totalRows ?? feed.importedCount}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-slate-600">
                            {feed.status || feed.lastUpdate || "Synced"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ADD CATALOG ITEMS VIEW (MANUAL ENTRY + DATA FILE) */}
        {activeView === "add-item" && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Add Catalog Items
                </h2>
                <p className="text-[11px] text-slate-500">
                  Channel #{activeChannelNumber} • Catalog:{" "}
                  <span className="font-mono font-semibold text-slate-700">
                    {selectedCatalogId || "None selected"}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddItemTab("manual")}
                  className={`px-3.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                    addItemTab === "manual"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Manual Entry
                </button>
                <button
                  type="button"
                  onClick={() => setAddItemTab("file")}
                  className={`px-3.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                    addItemTab === "file"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Data File (CSV / TSV)
                </button>
              </div>
            </div>

            {addItemTab === "manual" ? (
              <form onSubmit={handleSaveManualItem} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      TITLE *
                    </label>
                    <input
                      type="text"
                      value={itemTitle}
                      onChange={(e) => setItemTitle(e.target.value)}
                      placeholder="Product title"
                      className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      PRICE (INR) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="0.00"
                      className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      SALE PRICE (INR)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={itemSalePrice}
                      onChange={(e) => setItemSalePrice(e.target.value)}
                      placeholder="Optional"
                      className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      PRODUCT LINK
                    </label>
                    <input
                      type="url"
                      value={itemLink}
                      onChange={(e) => setItemLink(e.target.value)}
                      placeholder="https://example.com/product"
                      className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      MEDIA / IMAGE URL
                    </label>
                    <input
                      type="url"
                      value={itemImageUrl}
                      onChange={(e) => setItemImageUrl(e.target.value)}
                      placeholder="https://example.com/image.jpg"
                      className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">
                    DESCRIPTION
                  </label>
                  <textarea
                    rows={3}
                    value={itemDescription}
                    onChange={(e) => setItemDescription(e.target.value)}
                    placeholder="Product description..."
                    className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      CONDITION
                    </label>
                    <select
                      value={itemCondition}
                      onChange={(e) => setItemCondition(e.target.value)}
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    >
                      <option value="new">new</option>
                      <option value="refurbished">refurbished</option>
                      <option value="used">used</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      AVAILABILITY
                    </label>
                    <select
                      value={itemAvailability}
                      onChange={(e) => setItemAvailability(e.target.value)}
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    >
                      <option value="in stock">in stock</option>
                      <option value="out of stock">out of stock</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      STATUS
                    </label>
                    <select
                      value={itemStatus}
                      onChange={(e) => setItemStatus(e.target.value)}
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    >
                      <option value="active">active</option>
                      <option value="archived">archived</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      CONTENT ID / SKU
                    </label>
                    <input
                      type="text"
                      value={itemContentId}
                      onChange={(e) => setItemContentId(e.target.value)}
                      placeholder="SKU-001"
                      className="w-full border rounded-lg p-2.5 bg-slate-50 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      BRAND
                    </label>
                    <input
                      type="text"
                      value={itemBrand}
                      onChange={(e) => setItemBrand(e.target.value)}
                      placeholder="Brand name"
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      COLOR
                    </label>
                    <input
                      type="text"
                      value={itemColor}
                      onChange={(e) => setItemColor(e.target.value)}
                      placeholder="Color"
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      SIZE
                    </label>
                    <input
                      type="text"
                      value={itemSize}
                      onChange={(e) => setItemSize(e.target.value)}
                      placeholder="e.g. M, L, XL"
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      GENDER
                    </label>
                    <input
                      type="text"
                      value={itemGender}
                      onChange={(e) => setItemGender(e.target.value)}
                      placeholder="unisex / male / female"
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      MATERIAL
                    </label>
                    <input
                      type="text"
                      value={itemMaterial}
                      onChange={(e) => setItemMaterial(e.target.value)}
                      placeholder="Cotton, Steel, etc."
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      PATTERN
                    </label>
                    <input
                      type="text"
                      value={itemPattern}
                      onChange={(e) => setItemPattern(e.target.value)}
                      placeholder="Solid, Printed, etc."
                      className="w-full border rounded-lg p-2.5 bg-slate-50"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingItem || !selectedCatalogId}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingItem ? "Saving Item..." : "Save Catalog Item"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleUploadDataFeed} className="space-y-4">
                <div className="border rounded-lg p-4 bg-slate-50/70 space-y-3">
                  <div className="font-bold text-slate-800">
                    Upload CSV / TSV Product Feed File
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono">
                    Expected columns: id,title,description,price,sale_price,availability,condition,brand,image_link,link
                  </p>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-slate-700"
                  />
                  {feedFileName && (
                    <div className="text-[11px] font-mono text-emerald-800 font-semibold">
                      Selected File: {feedFileName}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={uploadingFeed || !selectedCatalogId || !feedCsvContent}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {uploadingFeed ? "Importing Feed..." : "Import Data File"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* CATALOG ACTIVITY VIEW */}
        {activeView === "activity" && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Catalog Activity
                </h2>
                <p className="text-[11px] text-slate-500">
                  Live metrics for Channel #{activeChannelNumber} (
                  {activeWabaAccount?.displayPhone || selectedWabaId || "All"}).
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="border rounded-lg px-2.5 py-1.5 bg-slate-50 font-mono"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="border rounded-lg px-2.5 py-1.5 bg-slate-50 font-mono"
                />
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
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                >
                  + Create Catalog Template
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="border rounded-lg p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">Total Orders</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {activityData.summary.totalOrders}
                </div>
              </div>
              <div className="border rounded-lg p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">Total Revenue</div>
                <div className="text-lg font-bold text-emerald-700 mt-0.5 font-mono">
                  ₹{activityData.summary.totalRevenue.toFixed(2)}
                </div>
              </div>
              <div className="border rounded-lg p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">Total Items</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {activityData.summary.totalItems}
                </div>
              </div>
              <div className="border rounded-lg p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">Unique Buyers</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {activityData.summary.uniqueBuyers}
                </div>
              </div>
              <div className="border rounded-lg p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">
                  Avg. Order Value
                </div>
                <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                  ₹{activityData.summary.avgOrderValue.toFixed(2)}
                </div>
              </div>
              <div className="border rounded-lg p-3.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">
                  Onboarded Channels
                </div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {wabaAccounts.length}
                </div>
              </div>
            </div>

            {/* Record Live Order Form */}
            <form
              onSubmit={handleRecordOrder}
              className="border rounded-lg p-3.5 bg-slate-50/60 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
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
                  ITEMS COUNT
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
                  ORDER AMOUNT (INR)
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

            {/* Recent Orders & Revenue Breakdown */}
            <div className="border rounded-lg divide-y">
              {activityData.recentOrders.length === 0 ? (
                <div className="p-6 text-center text-slate-500">
                  No catalog orders recorded in the selected date range for this
                  channel.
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