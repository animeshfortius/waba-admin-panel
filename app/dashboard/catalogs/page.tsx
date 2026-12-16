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
  brand?: string;
  color?: string;
  gender?: string;
  material?: string;
  pattern?: string;
  size?: string;
  updatedAt?: string;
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

interface ManualDraftRow {
  tempId: string;
  title: string;
  description: string;
  link: string;
  imageUrl: string;
  price: string;
  salePrice: string;
  condition: string;
  availability: string;
  status: string;
  brand: string;
  contentId: string;
  color: string;
  gender: string;
  material: string;
  pattern: string;
  size: string;
}

function createEmptyDraftRow(index = 1): ManualDraftRow {
  return {
    tempId: `draft_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    title: "",
    description: "",
    link: "",
    imageUrl: "",
    price: "",
    salePrice: "",
    condition: "new",
    availability: "in stock",
    status: "active",
    brand: "",
    contentId: "",
    color: "",
    gender: "",
    material: "",
    pattern: "",
    size: "",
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
    "hub" | "workspace" | "data-file" | "add-item" | "activity"
  >("hub");

  const [workspaceTab, setWorkspaceTab] = useState<
    "catalogs" | "products" | "feeds"
  >("catalogs");

  const [addDropdownOpen, setAddDropdownOpen] = useState(false);

  const [userId, setUserId] = useState("");
  const [wabaAccounts, setWabaAccounts] = useState<any[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState("");
  const [loadingWabas, setLoadingWabas] = useState(true);

  const [catalogs, setCatalogs] = useState<ConnectedCatalog[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState("");
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Connect / Create Catalog State
  const [catalogMode, setCatalogMode] = useState<"connect" | "create_meta">(
    "connect"
  );
  const [newCatalogId, setNewCatalogId] = useState("");
  const [newCatalogName, setNewCatalogName] = useState("");
  const [catalogVertical, setCatalogVertical] = useState("commerce");
  const [savingCatalog, setSavingCatalog] = useState(false);

  // Catalog Items & Feeds State
  const [products, setProducts] = useState<CatalogProductItem[]>([]);
  const [feeds, setFeeds] = useState<DataFeedRecord[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Manual Add Catalog Item Multi-Row State
  const [draftRows, setDraftRows] = useState<ManualDraftRow[]>([
    createEmptyDraftRow(1),
  ]);
  const [savingItem, setSavingItem] = useState(false);

  // Data File Upload State
  const [feedFileName, setFeedFileName] = useState("");
  const [feedCsvContent, setFeedCsvContent] = useState("");
  const [uploadingFeed, setUploadingFeed] = useState(false);

  // Catalog Activity State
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

  // Live Order Recording State inside Activity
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

  const handleConnectOrCreateCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId) {
      setErrorMessage("Please sign in to manage a catalog.");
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

    if (catalogMode === "connect" && !cleanId && !cleanName) {
      setErrorMessage("Please enter a Meta Catalogue ID or Catalog Name.");
      return;
    }

    if (catalogMode === "create_meta" && !cleanName) {
      setErrorMessage("Please enter a Catalog Name to create on Meta.");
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
          action:
            catalogMode === "create_meta"
              ? "create_meta_catalog"
              : "connect_catalog",
          catalogId: cleanId,
          name: cleanName,
          vertical: catalogVertical,
          wabaId: selectedWabaId,
          channelNumber: channelNo,
          userId,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success || !data.catalog) {
        setErrorMessage(
          data && data.error
            ? data.error
            : catalogMode === "create_meta"
            ? "Could not create catalog in Meta Business Manager."
            : "Could not connect catalog."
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
        source: data.catalog.source || "database",
        metaSynced: Boolean(data.metaSynced),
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
        catalogMode === "create_meta"
          ? `Catalog "${added.name}" (ID: ${added.id}) created & synced for Channel #${channelNo} (${
              added.displayPhone || selectedWabaId
            }).`
          : `Catalog "${added.name}" (ID: ${added.id}) linked to Channel #${channelNo} (${
              added.displayPhone || selectedWabaId
            }).`
      );
      await loadCatalogs(userId, selectedWabaId);
    } catch (err) {
      console.error("Connect/create catalog error:", err);
      setErrorMessage("Network error while saving catalog.");
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleDraftFieldChange = (
    tempId: string,
    field: keyof ManualDraftRow,
    value: string
  ) => {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.tempId === tempId ? { ...row, [field]: value } : row
      )
    );
  };

  const handleAddDraftRow = () => {
    setDraftRows((prev) => [...prev, createEmptyDraftRow(prev.length + 1)]);
  };

  const handleRemoveDraftRow = (tempId: string) => {
    setDraftRows((prev) =>
      prev.length <= 1 ? prev : prev.filter((row) => row.tempId !== tempId)
    );
  };

  const handleSaveManualItems = async (e: React.FormEvent) => {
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

    const validRows = draftRows.filter((r) => r.title.trim().length > 0);
    if (validRows.length === 0) {
      setErrorMessage("Please enter at least one item Title.");
      return;
    }

    for (const row of validRows) {
      const priceNum = Number(row.price);
      if (row.price.trim() === "" || Number.isNaN(priceNum) || priceNum < 0) {
        setErrorMessage(`Please enter a valid price for "${row.title}".`);
        return;
      }
    }

    setSavingItem(true);
    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const selectedCat = catalogs.find((c) => c.id === selectedCatalogId);

      const payloadItems = validRows.map((row, idx) => ({
        title: row.title.trim(),
        description: row.description.trim(),
        link: row.link.trim(),
        imageUrl: row.imageUrl.trim(),
        price: Number(row.price),
        salePrice:
          row.salePrice.trim() !== "" && !Number.isNaN(Number(row.salePrice))
            ? Number(row.salePrice)
            : null,
        condition: row.condition || "new",
        availability: row.availability || "in stock",
        status: row.status || "active",
        brand: row.brand.trim(),
        retailerId:
          row.contentId.trim() || `SKU_${Date.now()}_${idx + 1}`,
        contentId: row.contentId.trim() || undefined,
        color: row.color.trim(),
        gender: row.gender.trim(),
        material: row.material.trim(),
        pattern: row.pattern.trim(),
        size: row.size.trim(),
        currency: "INR",
      }));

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
          items: payloadItems,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data?.error || "Failed to save catalog item(s).");
        return;
      }

      setDraftRows([createEmptyDraftRow(1)]);
      setStatusMessage(
        data.syncedToMeta
          ? `${payloadItems.length} item(s) saved to database and synced with Meta Commerce Manager.`
          : `${payloadItems.length} item(s) saved to database.`
      );
      await loadCatalogProductsAndFeeds(userId, selectedWabaId, selectedCatalogId);
      setWorkspaceTab("products");
      setActiveView("workspace");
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
    if (file.size > 100 * 1024 * 1024) {
      setErrorMessage("File size must be 100 MB or smaller.");
      return;
    }
    setErrorMessage("");
    setFeedFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setFeedCsvContent(String(ev.target?.result || ""));
    };
    reader.readAsText(file);
  };

  const handleDownloadSampleFile = () => {
    const sample = [
      "id,title,description,price,sale_price,availability,condition,brand,image_link,link",
      "SKU-101,Sample Cotton T-Shirt,Breathable everyday wear,599,499,in stock,new,Fortius Store,https://example.com/tshirt.jpg,https://example.com/product/sku-101",
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample-catalog-feed.csv";
    a.click();
    URL.revokeObjectURL(url);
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
      setErrorMessage("Please select a catalog.");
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
      setWorkspaceTab("feeds");
      setActiveView("workspace");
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
      setStatusMessage("Order recorded and Catalog Activity updated.");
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

  const filteredProducts = products.filter((prod) => {
    const q = productSearchQuery.trim().toLowerCase();
    if (!q) return true;
    const title = String(prod.title || prod.name || "").toLowerCase();
    const sku = String(
      prod.retailerId || prod.retailer_id || prod.id || ""
    ).toLowerCase();
    return title.includes(q) || sku.includes(q);
  });

  const activeWabaAccount = wabaAccounts.find(
    (acc) => acc.wabaId === selectedWabaId
  );
  const activeChannelNumber = selectedWabaId
    ? getActiveChannelNumber(selectedWabaId)
    : 1;
  const activeCatalogObj = catalogs.find((c) => c.id === selectedCatalogId);
  const primaryDraftRow = draftRows[0];

  return (
    <div className="w-full min-h-screen bg-[#f4f7f5] p-4 sm:p-6 lg:p-7 text-xs font-sans text-slate-800">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top Header Bar: Breadcrumb / Context + Channel Switcher + Catalog Selector */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white/90 backdrop-blur-xs border border-slate-200/80 rounded-xl px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-600 text-white font-bold text-[11px]">
              W
            </span>
            <button
              type="button"
              onClick={() => {
                setAddDropdownOpen(false);
                setActiveView("hub");
              }}
              className="font-bold text-slate-900 hover:text-emerald-700 cursor-pointer"
            >
              Commerce
            </button>
            {activeView !== "hub" && (
              <>
                <span className="text-slate-400">›</span>
                <span className="font-semibold text-slate-700 capitalize">
                  {activeView === "workspace"
                    ? `WA Catalog (${workspaceTab})`
                    : activeView === "data-file"
                    ? "Add Products via Data File"
                    : activeView === "add-item"
                    ? "Add Catalog Item"
                    : "WA Catalog Activity"}
                </span>
              </>
            )}

            {!loadingWabas && (
              <span className="ml-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                Channel #{activeChannelNumber} • {wabaAccounts.length}{" "}
                {wabaAccounts.length === 1 ? "Number" : "Numbers"}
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
                className="border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 hover:bg-white text-slate-800 font-semibold max-w-[260px]"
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
                  setAddDropdownOpen(false);
                  setStatusMessage("");
                  setErrorMessage("");
                  setActiveView("hub");
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                ← Commerce Hub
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
            No onboarded WhatsApp Business numbers found under your logged-in
            account. Please onboard a number first to create or view catalogs.
          </div>
        )}

        {/* VIEW 1: COMMERCE HUB CARDS (Matches Video Start Screen) */}
        {activeView === "hub" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => {
                setWorkspaceTab("catalogs");
                setActiveView("workspace");
              }}
              className="group bg-white border border-slate-200/80 hover:border-emerald-400 rounded-xl p-6 text-center shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[160px]"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                📦
              </div>
              <div className="text-xs font-bold text-slate-900">
                Manage Catalog
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                View and Manage Catalog
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("activity")}
              className="group bg-white border border-slate-200/80 hover:border-emerald-400 rounded-xl p-6 text-center shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[160px]"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                📊
              </div>
              <div className="text-xs font-bold text-slate-900">
                Catalog Activity
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                View and Manage Catalog Activity
              </div>
            </button>
          </div>
        )}

        {/* VIEW 2: WA CATALOG WORKSPACE (Catalogs / Products / Data Feeds + Add New Items Dropdown) */}
        {activeView === "workspace" && (
          <div className="space-y-4">
            {/* Sub-header & Action Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-xl px-4 py-3 shadow-2xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">WA Catalog</span>
                  <span className="text-slate-400">›</span>
                  <span className="text-slate-600">Configuration</span>
                  <span className="text-slate-400">›</span>
                  <span className="font-semibold text-emerald-700">
                    Manage &amp; Sync Catalog
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                  Channel #{activeChannelNumber}:{" "}
                  {activeWabaAccount?.displayPhone || selectedWabaId || "None"}{" "}
                  • WABA: {selectedWabaId || "-"}
                </p>
              </div>

              <div className="flex items-center gap-2 relative">
                <button
                  type="button"
                  onClick={() => setActiveView("activity")}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                >
                  Catalog Activity
                </button>

                <button
                  type="button"
                  onClick={() => setAddDropdownOpen((prev) => !prev)}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-2xs cursor-pointer"
                >
                  + Add New Items ▾
                </button>

                {addDropdownOpen && (
                  <div className="absolute right-0 top-11 z-30 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAddDropdownOpen(false);
                        setActiveView("data-file");
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-50 flex items-start gap-2.5 cursor-pointer"
                    >
                      <span className="text-base">📄</span>
                      <div>
                        <div className="font-bold text-slate-900 text-xs">
                          Data File
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Upload multiple products using a CSV/TSV file
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAddDropdownOpen(false);
                        setActiveView("add-item");
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-50 flex items-start gap-2.5 cursor-pointer"
                    >
                      <span className="text-base">✏️</span>
                      <div>
                        <div className="font-bold text-slate-900 text-xs">
                          Manual entry
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Add or edit product details one by one
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Setup Banner + Right Info Callout (Matches Video Layout) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-base shrink-0">
                    f
                  </div>
                  <div className="space-y-1">
                    <div className="font-bold text-slate-900 text-xs">
                      Facebook Catalog Sync
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Create or connect a Meta catalog, sync products &amp; data
                      feeds, and map items to WhatsApp templates.
                    </p>
                    <div className="flex items-center gap-3 pt-1 text-[10px] font-semibold text-slate-600">
                      <span>1. Connect / Create Catalog</span>
                      <span>•</span>
                      <span>2. Map Products &amp; Feeds</span>
                      <span>•</span>
                      <span>3. Start Selling</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogMode("create_meta");
                      setWorkspaceTab("catalogs");
                    }}
                    className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                  >
                    + Create on Meta
                  </button>
                  <button
                    type="button"
                    onClick={() => loadCatalogs(userId, selectedWabaId)}
                    className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                  >
                    Sync Live
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4 bg-amber-50/80 border border-amber-200 rounded-xl p-4 shadow-2xs space-y-1.5">
                <div className="font-bold text-amber-950 text-xs">
                  Important Note
                </div>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  Catalogs link at the WABA level and sync with Commerce
                  Manager. Ensure your selected channel has valid WABA /
                  catalog access.
                </p>
                <a
                  href="https://developers.facebook.com/docs/whatsapp/cloud-api/guides/sell-products-and-services"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-[11px] font-bold text-blue-700 hover:underline pt-0.5"
                >
                  View Meta Documentation ↗
                </a>
              </div>
            </div>

            {/* Navigation Tabs: Catalogs | Products | Data Feeds */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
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
                  <button
                    type="button"
                    onClick={() => setWorkspaceTab("feeds")}
                    className={`px-3.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                      workspaceTab === "feeds"
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    Data Feeds ({feeds.length})
                  </button>
                </div>

                {selectedCatalogObj && (
                  <div className="text-[11px] font-mono text-slate-600">
                    Active Catalog:{" "}
                    <span className="font-bold text-slate-900">
                      {selectedCatalogObj.name}
                    </span>{" "}
                    ({selectedCatalogObj.id})
                  </div>
                )}
              </div>

              {/* TAB 1: CATALOGS (Connect Existing or Create on Meta + List) */}
              {workspaceTab === "catalogs" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-5 border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCatalogMode("connect")}
                        className={`flex-1 py-2 rounded-lg font-bold cursor-pointer ${
                          catalogMode === "connect"
                            ? "bg-slate-900 text-white"
                            : "bg-white border text-slate-700"
                        }`}
                      >
                        Link Existing ID
                      </button>
                      <button
                        type="button"
                        onClick={() => setCatalogMode("create_meta")}
                        className={`flex-1 py-2 rounded-lg font-bold cursor-pointer ${
                          catalogMode === "create_meta"
                            ? "bg-emerald-600 text-white"
                            : "bg-white border text-slate-700"
                        }`}
                      >
                        Create on Meta
                      </button>
                    </div>

                    <form
                      onSubmit={handleConnectOrCreateCatalog}
                      className="space-y-3"
                    >
                      {catalogMode === "connect" ? (
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            META CATALOGUE ID
                          </label>
                          <input
                            type="text"
                            value={newCatalogId}
                            onChange={(e) => setNewCatalogId(e.target.value)}
                            placeholder="e.g. 123456789012345"
                            className="w-full border rounded-lg p-2.5 bg-white font-mono"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            CATALOG VERTICAL
                          </label>
                          <select
                            value={catalogVertical}
                            onChange={(e) => setCatalogVertical(e.target.value)}
                            className="w-full border rounded-lg p-2.5 bg-white"
                          >
                            <option value="commerce">commerce</option>
                            <option value="vehicles">vehicles</option>
                            <option value="destinations">destinations</option>
                            <option value="home_listings">home_listings</option>
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block font-bold text-slate-600 mb-1">
                          CATALOGUE NAME{" "}
                          {catalogMode === "create_meta" ? "*" : ""}
                        </label>
                        <input
                          type="text"
                          value={newCatalogName}
                          onChange={(e) => setNewCatalogName(e.target.value)}
                          placeholder="e.g. Fortius Official Store Catalog"
                          className="w-full border rounded-lg p-2.5 bg-white"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={savingCatalog || wabaAccounts.length === 0}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-lg cursor-pointer disabled:opacity-50"
                      >
                        {savingCatalog
                          ? "Processing..."
                          : catalogMode === "create_meta"
                          ? "+ Create Catalog & Sync"
                          : "+ Connect Catalog"}
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-slate-900">
                        Connected Catalogs ({filteredCatalogs.length})
                      </div>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search name or ID..."
                        className="border rounded-lg px-3 py-1.5 bg-slate-50 focus:bg-white w-48"
                      />
                    </div>

                    {loadingCatalogs ? (
                      <div className="p-10 text-center text-slate-500 border rounded-xl bg-slate-50/50">
                        Loading catalogs...
                      </div>
                    ) : filteredCatalogs.length === 0 ? (
                      <div className="p-10 text-center text-slate-500 border rounded-xl bg-slate-50/50 space-y-1.5">
                        <div className="text-2xl">🛍️</div>
                        <div className="font-bold text-slate-800">
                          No Catalogues Available
                        </div>
                        <div className="text-[11px]">
                          Currently there are no catalogs linked to this
                          WhatsApp channel. Create one on Meta or link a Catalog
                          ID.
                        </div>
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
                                  {cat.displayPhone
                                    ? ` • ${cat.displayPhone}`
                                    : ""}
                                  {typeof cat.productCount === "number"
                                    ? ` • ${cat.productCount} items`
                                    : ""}
                                </div>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                                {isSelected
                                  ? "Active Catalog"
                                  : cat.source || "Synced"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: PRODUCTS */}
              {workspaceTab === "products" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <input
                      type="text"
                      value={productSearchQuery}
                      onChange={(e) => setProductSearchQuery(e.target.value)}
                      placeholder="Filter Records (title or SKU)..."
                      className="border rounded-lg px-3 py-1.5 bg-slate-50 focus:bg-white w-64"
                    />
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
                      {loadingDetails ? "Loading..." : "Refresh Products"}
                    </button>
                  </div>

                  {loadingDetails ? (
                    <div className="p-8 text-center text-slate-500 border rounded-xl">
                      Loading catalog products...
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 border rounded-xl bg-slate-50/50">
                      No products found. Use{" "}
                      <span className="font-bold text-slate-800">
                        + Add New Items
                      </span>{" "}
                      to add products via Data File or Manual entry.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border rounded-xl">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b text-slate-600">
                            <th className="p-2.5 font-bold">PRODUCT</th>
                            <th className="p-2.5 font-bold">RETAILER PRODUCT ID</th>
                            <th className="p-2.5 font-bold">PRICE</th>
                            <th className="p-2.5 font-bold">AVAILABILITY</th>
                            <th className="p-2.5 font-bold">VISIBILITY</th>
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
                              prod.retailerId ||
                                prod.retailer_id ||
                                prod.id ||
                                "-"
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
                                <td className="p-2.5">
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                    {prod.visibility ||
                                      prod.status ||
                                      "published"}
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
                </div>
              )}

              {/* TAB 3: DATA FEEDS */}
              {workspaceTab === "feeds" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-slate-800">Data sources</div>
                    <button
                      type="button"
                      onClick={() => setActiveView("data-file")}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      + Upload Data File
                    </button>
                  </div>

                  {feeds.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 border rounded-xl bg-slate-50/50">
                      No data sources configured yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border rounded-xl">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b text-slate-600">
                            <th className="p-2.5 font-bold">FEED NAME</th>
                            <th className="p-2.5 font-bold">CATALOG</th>
                            <th className="p-2.5 font-bold">IMPORTED</th>
                            <th className="p-2.5 font-bold">STATUS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {feeds.map((feed, idx) => (
                            <tr key={`${feed.id || "feed"}_${idx}`}>
                              <td className="p-2.5 font-bold text-slate-900">
                                {feed.fileName || feed.name || "Data Feed"}
                              </td>
                              <td className="p-2.5 font-mono text-slate-600">
                                {selectedCatalogId || "-"}
                              </td>
                              <td className="p-2.5 font-mono text-slate-700">
                                {feed.importedCount ?? 0} /{" "}
                                {feed.totalRows ?? feed.importedCount ?? 0}
                              </td>
                              <td className="p-2.5">
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  {feed.status || "Completed"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 3: ADD PRODUCTS VIA DATA FILE (Matches Video DataFile/Upload Screen) */}
        {activeView === "data-file" && (
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs space-y-5">
            <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Add products via Data file
                </h2>
                <p className="text-[11px] text-slate-500">
                  Currently only Commerce Manager format is supported for data
                  file uploads.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView("workspace")}
                className="px-3 py-1.5 rounded-lg border bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
              >
                ← Back to Catalog
              </button>
            </div>

            <form onSubmit={handleUploadDataFeed} className="space-y-5">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Select A Catalog
                </label>
                <select
                  value={selectedCatalogId}
                  onChange={(e) => setSelectedCatalogId(e.target.value)}
                  className="w-full max-w-md border rounded-lg p-2.5 bg-slate-50 font-semibold text-slate-800"
                >
                  {catalogs.length === 0 ? (
                    <option value="">No Catalogues Found</option>
                  ) : (
                    catalogs.map((cat) => (
                      <option key={`${cat.wabaId}:${cat.id}`} value={cat.id}>
                        {cat.name} ({cat.id})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">
                    Choose how to upload your file
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadSampleFile}
                    className="text-blue-600 hover:underline font-semibold cursor-pointer"
                  >
                    Download Sample File
                  </button>
                </div>

                <label className="block border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-8 text-center bg-slate-50/60 cursor-pointer transition">
                  <div className="text-2xl mb-2">☁️</div>
                  <div className="font-bold text-slate-800">
                    Drop your file or choose file from your device.
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    You can upload a CSV or TSV file up to 100 MB.
                  </div>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                {feedFileName && (
                  <div className="text-xs font-mono text-emerald-800 font-semibold">
                    Selected: {feedFileName}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setActiveView("workspace")}
                  className="px-4 py-2 rounded-lg border bg-white hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingFeed || !selectedCatalogId || !feedCsvContent}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {uploadingFeed ? "Uploading..." : "Next / Import"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 4: ADD CATALOG ITEM MANUAL ENTRY + LIVE PREVIEW (Matches Video Add/EditCatalogItem Screen) */}
        {activeView === "add-item" && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="font-bold text-slate-900">
                  WA Catalog › Add Catalog Item
                </div>
                <p className="text-[11px] text-slate-500 font-mono">
                  Channel #{activeChannelNumber} • Catalog:{" "}
                  {activeCatalogObj?.name || selectedCatalogId || "None"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView("workspace")}
                className="px-3 py-1.5 rounded-lg border bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
              >
                ← Back to Catalog
              </button>
            </div>

            <form
              onSubmit={handleSaveManualItems}
              className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start"
            >
              {/* Left / Main Spreadsheet-Style Editor */}
              <div className="xl:col-span-9 bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-4">
                <div className="overflow-x-auto border rounded-xl">
                  <table className="w-full text-left border-collapse min-w-[1450px]">
                    <thead>
                      <tr className="bg-slate-50 border-b text-[10px] font-bold text-slate-600 uppercase">
                        <th className="p-2 w-12">Action</th>
                        <th className="p-2 w-24">Media +</th>
                        <th className="p-2 w-40">Title *</th>
                        <th className="p-2 w-44">Description</th>
                        <th className="p-2 w-44">Link</th>
                        <th className="p-2 w-28">Price *</th>
                        <th className="p-2 w-28">Sale price</th>
                        <th className="p-2 w-28">Condition</th>
                        <th className="p-2 w-28">Availability</th>
                        <th className="p-2 w-24">Status</th>
                        <th className="p-2 w-28">Brand</th>
                        <th className="p-2 w-28">Content ID</th>
                        <th className="p-2 w-24">Color</th>
                        <th className="p-2 w-28">Gender</th>
                        <th className="p-2 w-28">Material</th>
                        <th className="p-2 w-24">Pattern</th>
                        <th className="p-2 w-24">Size</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {draftRows.map((row, index) => (
                        <tr key={row.tempId} className="align-top">
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftRow(row.tempId)}
                              disabled={draftRows.length === 1}
                              className="px-2 py-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                              title="Remove row"
                            >
                              🗑
                            </button>
                          </td>
                          <td className="p-2">
                            <input
                              type="url"
                              value={row.imageUrl}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "imageUrl",
                                  e.target.value
                                )
                              }
                              placeholder="Image URL"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.title}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "title",
                                  e.target.value
                                )
                              }
                              placeholder={`Item ${index + 1} title`}
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.description}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "description",
                                  e.target.value
                                )
                              }
                              placeholder="Enter product description"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="url"
                              value={row.link}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "link",
                                  e.target.value
                                )
                              }
                              placeholder="https://..."
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              step="0.01"
                              value={row.price}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "price",
                                  e.target.value
                                )
                              }
                              placeholder="0.00"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 font-mono text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              step="0.01"
                              value={row.salePrice}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "salePrice",
                                  e.target.value
                                )
                              }
                              placeholder="0.00"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 font-mono text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={row.condition}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "condition",
                                  e.target.value
                                )
                              }
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            >
                              <option value="new">New</option>
                              <option value="refurbished">Refurbished</option>
                              <option value="used">Used</option>
                            </select>
                          </td>
                          <td className="p-2">
                            <select
                              value={row.availability}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "availability",
                                  e.target.value
                                )
                              }
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            >
                              <option value="in stock">In stock</option>
                              <option value="out of stock">Out of stock</option>
                            </select>
                          </td>
                          <td className="p-2">
                            <select
                              value={row.status}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "status",
                                  e.target.value
                                )
                              }
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            >
                              <option value="active">Active</option>
                              <option value="archived">Archived</option>
                            </select>
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.brand}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "brand",
                                  e.target.value
                                )
                              }
                              placeholder="Brand"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.contentId}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "contentId",
                                  e.target.value
                                )
                              }
                              placeholder="SKU-001"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 font-mono text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.color}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "color",
                                  e.target.value
                                )
                              }
                              placeholder="Color"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={row.gender}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "gender",
                                  e.target.value
                                )
                              }
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            >
                              <option value="">Select Gender</option>
                              <option value="unisex">Unisex</option>
                              <option value="male">Male</option>
                              <option value="female">Female</option>
                            </select>
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.material}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "material",
                                  e.target.value
                                )
                              }
                              placeholder="Material"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.pattern}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "pattern",
                                  e.target.value
                                )
                              }
                              placeholder="Pattern"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.size}
                              onChange={(e) =>
                                handleDraftFieldChange(
                                  row.tempId,
                                  "size",
                                  e.target.value
                                )
                              }
                              placeholder="Size"
                              className="w-full border rounded px-2 py-1.5 bg-slate-50 text-[11px]"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between pt-1 flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleAddDraftRow}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    + New Item
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveView("workspace")}
                      className="px-4 py-2 rounded-lg border bg-white hover:bg-slate-50 font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingItem || !selectedCatalogId}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                    >
                      {savingItem ? "Uploading..." : "Upload Item"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Live WhatsApp Catalog Card Preview */}
              <div className="xl:col-span-3 bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-3">
                <div className="font-bold text-slate-900">
                  Live Catalog Card Preview
                </div>
                <div className="border rounded-xl p-3 bg-slate-50 space-y-2.5">
                  <div className="aspect-square rounded-lg bg-white border flex items-center justify-center overflow-hidden text-slate-400">
                    {primaryDraftRow?.imageUrl ? (
                      <img
                        src={primaryDraftRow.imageUrl}
                        alt={primaryDraftRow.title || "Catalog preview"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px]">No image URL entered</span>
                    )}
                  </div>
                  <div className="font-bold text-slate-900 text-xs truncate">
                    {primaryDraftRow?.title || "Product Title"}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-2">
                    {primaryDraftRow?.description ||
                      "Product description will appear here live as you type."}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold font-mono text-emerald-700 text-xs">
                      ₹
                      {primaryDraftRow?.salePrice ||
                        primaryDraftRow?.price ||
                        "0.00"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      {primaryDraftRow?.availability || "in stock"}
                    </span>
                  </div>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 5: WA CATALOG ACTIVITY & REVENUE REPORT (Matches Video Activity Screen) */}
        {activeView === "activity" && (
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-bold text-slate-900">
                    WA Catalog Activity
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Channel #{activeChannelNumber}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  View Catalog Activity for{" "}
                  <span className="font-mono font-semibold text-slate-700">
                    {activeWabaAccount?.displayPhone || selectedWabaId || "All"}
                  </span>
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
                  + Create Catalog Template
                </Link>
              </div>
            </div>

            {/* Top 5 KPI Cards (Matches Video Top Row) */}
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
                <div className="text-[11px] text-slate-500">Total Items</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                  {activityData.summary.totalItems}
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

            {/* Revenue Report Section (Matches Video Revenue Report) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 border rounded-xl p-4 space-y-2.5">
                <div className="font-bold text-slate-900">Revenue Report</div>
                <div className="flex items-center justify-between text-xs py-1 border-b">
                  <span className="text-slate-600">Total Revenue</span>
                  <span className="font-bold font-mono text-slate-900">
                    ₹
                    {Number(activityData.summary.totalRevenue || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-1 border-b">
                  <span className="text-slate-600">Total Orders</span>
                  <span className="font-bold font-mono text-slate-900">
                    {activityData.summary.totalOrders}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-1 border-b">
                  <span className="text-slate-600">Total Items Sold</span>
                  <span className="font-bold font-mono text-slate-900">
                    {activityData.summary.totalItemsSold}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-1">
                  <span className="text-slate-600">Avg. Order Value</span>
                  <span className="font-bold font-mono text-slate-900">
                    ₹
                    {Number(activityData.summary.avgOrderValue || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-4 border rounded-xl p-4 space-y-2">
                <div className="font-bold text-slate-900">
                  Revenue Over Time
                </div>
                {activityData.revenueOverTime.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-[11px]">
                    No revenue points in selected range.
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
                          ₹{Number(pt.revenue || 0).toFixed(2)} ({pt.orders})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-4 border rounded-xl p-4 space-y-2">
                <div className="font-bold text-slate-900">
                  Revenue by Catalog
                </div>
                {activityData.revenueByCatalog.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-[11px]">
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

            {/* Record Live Order Form */}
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

            {/* Recent Orders List */}
            <div className="border rounded-xl divide-y">
              {activityData.recentOrders.length === 0 ? (
                <div className="p-6 text-center text-slate-500">
                  No catalog orders recorded in the selected date range.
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