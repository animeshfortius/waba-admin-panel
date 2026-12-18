"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { getAgentPermittedChannels } from "@/lib/agentChannelFilter";
import {
  META_CATEGORY_TREE,
  getChildrenAtPath,
  parseCategoryPath,
} from "@/lib/metaCategoryTree";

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
  sale_price?: number | null;
  currency?: string;
  condition?: string;
  availability?: string;
  status?: string;
  visibility?: string;
  link?: string;
  url?: string;
  imageUrl?: string;
  image_url?: string;
  category?: string;
  fb_product_category?: string;
  google_product_category?: string;
  brand?: string;
  color?: string;
  gender?: string;
  material?: string;
  pattern?: string;
  size?: string;
  variantsCount?: number;
  updatedAt?: string;
  updated_at?: string;
  metaSyncStatus?: string;
  source?: string;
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

interface GridProductRow {
  tempId: string;
  existingId?: string;
  selected: boolean;
  imageUrl: string;
  title: string;
  description: string;
  link: string;
  price: string;
  salePrice: string;
  category: string;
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

const CONDITION_OPTIONS = [
  "New",
  "Refurbished",
  "Used (like new)",
  "Used (good)",
  "Used (fair)",
] as const;

function createEmptyGridRow(
  index = 1,
  defaults?: Partial<GridProductRow>
): GridProductRow {
  return {
    tempId: `row_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    existingId: defaults?.existingId,
    selected: defaults?.selected ?? true,
    imageUrl: defaults?.imageUrl ?? "",
    title: defaults?.title ?? "",
    description: defaults?.description ?? "",
    link: defaults?.link ?? "",
    price: defaults?.price ?? "",
    salePrice: defaults?.salePrice ?? "",
    category: defaults?.category ?? "",
    condition: defaults?.condition ?? "New",
    availability: defaults?.availability ?? "In stock",
    status: defaults?.status ?? "Show",
    brand: defaults?.brand ?? "",
    contentId: defaults?.contentId ?? "",
    color: defaults?.color ?? "",
    gender: defaults?.gender ?? "",
    material: defaults?.material ?? "",
    pattern: defaults?.pattern ?? "",
    size: defaults?.size ?? "",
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

function mapConditionToMeta(cond: string): string {
  const normalized = cond.trim().toLowerCase();
  if (normalized === "refurbished") return "refurbished";
  if (normalized.startsWith("used")) return "used";
  return "new";
}

function formatConditionLabel(cond?: string): string {
  const raw = (cond || "").trim();
  if (!raw) return "New";
  const found = CONDITION_OPTIONS.find(
    (opt) => opt.toLowerCase() === raw.toLowerCase()
  );
  if (found) return found;
  if (raw.toLowerCase() === "refurbished") return "Refurbished";
  if (raw.toLowerCase() === "used") return "Used (good)";
  return "New";
}

function extractNumericPrice(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "";
  const cleaned = String(val).replace(/[^0-9.]/g, "");
  return cleaned;
}

function formatInrPrice(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatUpdatedDate(val?: string): string {
  if (!val) return "17 Dec at 15:44";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  const day = d.getDate();
  const month = d.toLocaleString("en-GB", { month: "short" });
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${month} at ${hh}:${mm}`;
}

export default function DashboardCatalogsPage() {
  const [activeView, setActiveView] = useState<
    "hub" | "connect" | "workspace" | "add-item" | "activity"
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
  const [filterAvailability, setFilterAvailability] = useState<
    "all" | "in_stock" | "out_of_stock"
  >("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "show" | "hide">(
    "all"
  );
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [brokenImageUrls, setBrokenImageUrls] = useState<
    Record<string, boolean>
  >({});
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Connect Catalogue State
  const [newCatalogId, setNewCatalogId] = useState("");
  const [newCatalogName, setNewCatalogName] = useState("");
  const [savingCatalog, setSavingCatalog] = useState(false);

  // Products State
  const [products, setProducts] = useState<CatalogProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Meta Grid Add/Edit Rows State
  const [gridMode, setGridMode] = useState<"add" | "edit">("add");
  const [gridRows, setGridRows] = useState<GridProductRow[]>([
    createEmptyGridRow(1),
  ]);
  const [showAllColumns, setShowAllColumns] = useState(true);
  const [savingItem, setSavingItem] = useState(false);
  const [uploadingRowId, setUploadingRowId] = useState<string | null>(null);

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

  const markImageBroken = (src?: string) => {
    const key = String(src || "").trim();
    if (!key) return;
    setBrokenImageUrls((prev) =>
      prev[key] ? prev : { ...prev, [key]: true }
    );
  };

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
          return;
        }

        setDetectedBusinessId(
          data?.metaBusinessId ? String(data.metaBusinessId) : null
        );

        const list: ConnectedCatalog[] = Array.isArray(data.catalogs)
          ? data.catalogs
          : [];
        const connectedForChannel = list.filter(
          (item) => item.wabaId === wabaId && Boolean(item.id)
        );
        setCatalogs(connectedForChannel);
        setSelectedCatalogId((prev) =>
          connectedForChannel.some((c) => c.id === prev)
            ? prev
            : connectedForChannel[0]?.id || ""
        );
      } catch (err) {
        console.error("Error loading catalogs:", err);
        setCatalogs([]);
        setSelectedCatalogId("");
        setDetectedBusinessId(null);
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

      const isConnected = catalogs.some((c) => c.id === catId);
      if (!isConnected) {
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
          const list = Array.isArray(json?.products) ? json.products : [];
          setProducts(list);
          setSelectedProductIds([]);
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
    [catalogs, getActiveChannelNumber]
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

      const connectedIds = catalogs.map((c) => c.id).filter(Boolean);
      if (connectedIds.length === 0) {
        setActivityData({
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
        return;
      }

      const targetIds =
        catId && connectedIds.includes(catId) ? [catId] : connectedIds;

      setLoadingActivity(true);
      try {
        const params = new URLSearchParams({
          userId: uid,
          connectedCatalogIds: targetIds.join(","),
        });
        if (wabaId) {
          params.set("wabaId", wabaId);
          params.set("channel", String(getActiveChannelNumber(wabaId)));
        }
        if (targetIds.length === 1) {
          params.set("catalogId", targetIds[0]);
        }
        if (from) params.set("from", from);
        if (to) params.set("to", to);

        const res = await fetch(`/api/catalogs/activity?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();
        if (res.ok && data?.success) {
          const allowedSet = new Set(connectedIds);
          const filteredByCat = Array.isArray(data.revenueByCatalog)
            ? data.revenueByCatalog.filter((r: any) =>
                allowedSet.has(String(r?.catalogId || ""))
              )
            : [];
          const filteredOrders = Array.isArray(data.recentOrders)
            ? data.recentOrders.filter((o: any) =>
                !o?.catalogId || allowedSet.has(String(o.catalogId))
              )
            : [];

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
            revenueByCatalog: filteredByCat,
            recentOrders: filteredOrders,
          });
        }
      } catch (err) {
        console.error("Error loading catalog activity:", err);
      } finally {
        setLoadingActivity(false);
      }
    },
    [catalogs, getActiveChannelNumber]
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
    catalogs,
    loadCatalogActivity,
  ]);

  const activeWabaAccount = wabaAccounts.find(
    (acc) => acc.wabaId === selectedWabaId
  );
  const activeChannelNumber = selectedWabaId
    ? getActiveChannelNumber(selectedWabaId)
    : 1;
  const selectedCatalogObj = catalogs.find((c) => c.id === selectedCatalogId);
  const effectiveBusinessId =
    detectedBusinessId || activeWabaAccount?.businessId || null;

  const openAddProductsGrid = () => {
    setErrorMessage("");
    setStatusMessage("");
    setGridMode("add");
    setGridRows([createEmptyGridRow(1)]);
    setActiveView("add-item");
  };

  const openEditProductsGrid = (itemsToEdit: CatalogProductItem[]) => {
    if (!itemsToEdit || itemsToEdit.length === 0) return;
    setErrorMessage("");
    setStatusMessage("");
    setGridMode("edit");
    const mappedRows = itemsToEdit.map((prod, idx) => {
      const availStr = String(prod.availability || "in stock").toLowerCase();
      const isOut = availStr.includes("out") || availStr === "out_of_stock";
      const statusStr = String(
        prod.status || prod.visibility || "active"
      ).toLowerCase();
      const isHidden =
        statusStr === "hidden" ||
        statusStr === "hide" ||
        statusStr === "archived";

      const catVal = String(
        prod.category ||
          prod.fb_product_category ||
          prod.google_product_category ||
          ""
      ).trim();

      return createEmptyGridRow(idx + 1, {
        existingId: prod.id ? String(prod.id) : undefined,
        selected: true,
        imageUrl: String(prod.imageUrl || prod.image_url || ""),
        title: String(prod.title || prod.name || ""),
        description: String(prod.description || ""),
        link: String(prod.link || prod.url || ""),
        price: extractNumericPrice(prod.price),
        salePrice: extractNumericPrice(prod.salePrice ?? prod.sale_price),
        category: catVal,
        condition: formatConditionLabel(prod.condition),
        availability: isOut ? "Out of stock" : "In stock",
        status: isHidden ? "Hide" : "Show",
        brand: String(prod.brand || ""),
        contentId: String(prod.retailerId || prod.retailer_id || prod.id || ""),
        color: String(prod.color || ""),
        gender: String(prod.gender || ""),
        material: String(prod.material || ""),
        pattern: String(prod.pattern || ""),
        size: String(prod.size || ""),
      });
    });
    setGridRows(mappedRows);
    setActiveView("add-item");
  };

  const handleConnectExistingCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId || !selectedWabaId) {
      setErrorMessage("Please sign in and select a WhatsApp channel first.");
      return;
    }

    const cleanId = newCatalogId.trim();
    const cleanName = newCatalogName.trim();
    if (!cleanId) {
      setErrorMessage("Please enter a valid Meta Catalogue ID.");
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

      if (data?.metaBusinessId) {
        setDetectedBusinessId(String(data.metaBusinessId));
      }

      const connectedId = String(data.catalog.id);
      setNewCatalogId("");
      setNewCatalogName("");
      setSelectedCatalogId(connectedId);
      setStatusMessage(
        `Catalog "${data.catalog.name}" (${connectedId}) connected to Channel #${channelNo}.`
      );
      await loadCatalogs(userId, selectedWabaId);
      setWorkspaceTab("catalogs");
      setActiveView("workspace");
    } catch (err) {
      console.error("Connect catalog error:", err);
      setErrorMessage("Network error while connecting catalog.");
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleGridRowChange = (
    tempId: string,
    field: keyof GridProductRow,
    value: string | boolean
  ) => {
    setGridRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, [field]: value } : r))
    );
  };

  const handleCloneVariantRow = (sourceRow: GridProductRow) => {
    setGridRows((prev) => {
      const idx = prev.findIndex((r) => r.tempId === sourceRow.tempId);
      const variantCopy = createEmptyGridRow(prev.length + 1, {
        ...sourceRow,
        existingId: undefined,
        title: sourceRow.title ? `${sourceRow.title} - Variant` : "",
        contentId: sourceRow.contentId ? `${sourceRow.contentId}-VAR` : "",
      });
      if (idx < 0) return [...prev, variantCopy];
      const copy = [...prev];
      copy.splice(idx + 1, 0, variantCopy);
      return copy;
    });
  };

  const handleRowImageUpload = async (
    tempId: string,
    file: File | undefined
  ) => {
    if (!file) return;
    setErrorMessage("");
    setStatusMessage("");

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid image file (JPG, PNG, WEBP).");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage("Please select an image smaller than 2 MB.");
      return;
    }

    setUploadingRowId(tempId);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (userId) formData.append("userId", userId);
      if (selectedCatalogId) formData.append("catalogId", selectedCatalogId);

      const upRes = await fetch("/api/catalogs/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const upJson = await upRes.json().catch(() => ({}));

      if (!upRes.ok || !upJson?.success || !upJson?.url) {
        setErrorMessage(upJson?.error || "Failed to upload image.");
        return;
      }

      const realUrl = String(upJson.url).trim();
      setBrokenImageUrls((prev) => {
        if (!prev[realUrl]) return prev;
        const copy = { ...prev };
        delete copy[realUrl];
        return copy;
      });
      handleGridRowChange(tempId, "imageUrl", realUrl);
      setStatusMessage(`Image uploaded: ${realUrl}`);
    } catch (err) {
      console.error("Image upload error:", err);
      setErrorMessage("Network error while uploading image.");
    } finally {
      setUploadingRowId(null);
    }
  };

  const handleSaveGridProducts = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (!userId || !selectedWabaId || !selectedCatalogId) {
      setErrorMessage("Please select a channel and a connected catalog first.");
      return;
    }

    const activeRows = gridRows.filter(
      (r) => r.selected && r.title.trim().length > 0
    );
    if (activeRows.length === 0) {
      setErrorMessage(
        "Please check at least one row and enter a valid Title."
      );
      return;
    }

    for (const row of activeRows) {
      const p = Number(row.price);
      if (row.price.trim() === "" || Number.isNaN(p) || p < 0) {
        setErrorMessage(`Please enter a valid price for "${row.title}".`);
        return;
      }
    }

    setSavingItem(true);
    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const payloadItems = activeRows.map((row, idx) => {
        const cleanCat =
          row.category === "None" ? "" : row.category.trim() || undefined;
        const isInStock = row.availability === "In stock";
        const isShown = row.status === "Show";

        return {
          id: row.existingId,
          title: row.title.trim(),
          description: row.description.trim(),
          link: row.link.trim(),
          imageUrl: row.imageUrl.trim(),
          price: Number(row.price),
          salePrice:
            row.salePrice.trim() !== "" && !Number.isNaN(Number(row.salePrice))
              ? Number(row.salePrice)
              : null,
          category: cleanCat,
          fbProductCategory: cleanCat,
          condition: mapConditionToMeta(row.condition),
          conditionLabel: row.condition,
          availability: isInStock ? "in stock" : "out_of_stock",
          status: isShown ? "active" : "hidden",
          visibility: isShown ? "published" : "hidden",
          brand: row.brand.trim() || undefined,
          retailerId: row.contentId.trim() || `SKU_${Date.now()}_${idx + 1}`,
          contentId: row.contentId.trim() || undefined,
          color: row.color.trim() || undefined,
          gender: row.gender.trim() || undefined,
          material: row.material.trim() || undefined,
          pattern: row.pattern.trim() || undefined,
          size: row.size.trim() || undefined,
          currency: "INR",
        };
      });

      const res = await fetch("/api/catalogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: gridMode === "edit" ? "update_items_batch" : "add_items_batch",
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

      setGridRows([createEmptyGridRow(1)]);
      setStatusMessage(
        data.syncedToMeta
          ? `${payloadItems.length} product(s) ${
              gridMode === "edit" ? "updated" : "saved"
            } and synced live to Meta.`
          : `${payloadItems.length} product(s) ${
              gridMode === "edit" ? "updated" : "saved"
            }.${data.metaWarning ? ` (${data.metaWarning})` : ""}`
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

  const handleQuickToggleRowVisibility = async (prod: CatalogProductItem) => {
    if (!userId || !selectedWabaId || !selectedCatalogId) return;
    setErrorMessage("");
    setStatusMessage("");

    const currentStatus = String(
      prod.status || prod.visibility || "active"
    ).toLowerCase();
    const currentlyHidden =
      currentStatus === "hidden" ||
      currentStatus === "hide" ||
      currentStatus === "archived";
    const nextShown = currentlyHidden;

    try {
      const channelNo = getActiveChannelNumber(selectedWabaId);
      const res = await fetch("/api/catalogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "update_items_batch",
          userId,
          wabaId: selectedWabaId,
          channelNumber: channelNo,
          catalogId: selectedCatalogId,
          catalogName: selectedCatalogObj?.name,
          items: [
            {
              id: prod.id,
              retailerId: prod.retailerId || prod.retailer_id || prod.id,
              title: prod.title || prod.name || "",
              status: nextShown ? "active" : "hidden",
              visibility: nextShown ? "published" : "hidden",
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data?.error || "Failed to update product visibility.");
        return;
      }
      setStatusMessage(
        `Product "${prod.title || prod.name}" set to ${
          nextShown ? "Show (Eligible)" : "Hide"
        }.`
      );
      await loadProducts(userId, selectedWabaId, selectedCatalogId);
    } catch (err) {
      console.error("Toggle visibility error:", err);
      setErrorMessage("Network error while updating visibility.");
    }
  };

  const handleDeleteProduct = async (itemId: string) => {
    if (!itemId || !userId || !selectedCatalogId) return;
    setErrorMessage("");
    setStatusMessage("");
    try {
      const params = new URLSearchParams({
        id: itemId,
        userId,
        catalogId: selectedCatalogId,
      });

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
      setErrorMessage(
        "Select channel and connected catalog before recording an order."
      );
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
      setStatusMessage(
        "Order recorded for connected catalog and live report updated."
      );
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
    const title = String(p.title || p.name || "").toLowerCase();
    const sku = String(
      p.retailerId || p.retailer_id || p.id || ""
    ).toLowerCase();
    const cat = String(
      p.category || p.fb_product_category || p.google_product_category || ""
    ).toLowerCase();

    const matchesQuery =
      !q || title.includes(q) || sku.includes(q) || cat.includes(q);

    const avail = String(p.availability || "in stock").toLowerCase();
    const isOut = avail.includes("out") || avail === "out_of_stock";
    const matchesAvail =
      filterAvailability === "all"
        ? true
        : filterAvailability === "in_stock"
        ? !isOut
        : isOut;

    const st = String(p.status || p.visibility || "active").toLowerCase();
    const isHidden = st === "hidden" || st === "hide" || st === "archived";
    const matchesStatus =
      filterStatus === "all"
        ? true
        : filterStatus === "show"
        ? !isHidden
        : isHidden;

    return matchesQuery && matchesAvail && matchesStatus;
  });

  const toggleProductSelection = (keyId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(keyId) ? prev.filter((id) => id !== keyId) : [...prev, keyId]
    );
  };

  const selectedProductsForBulkEdit = filteredProducts.filter((p, idx) => {
    const keyId = String(
      p.id || p.retailerId || p.retailer_id || `prod_${idx}`
    );
    return selectedProductIds.includes(keyId);
  });

  const selectedGridCount = gridRows.filter((r) => r.selected).length;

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
                  {activeView === "connect"
                    ? "Connect Your Catalogue"
                    : activeView === "workspace"
                    ? workspaceTab === "products"
                      ? "Manage Products"
                      : "Manage Connected Catalogs"
                    : activeView === "add-item"
                    ? `${gridMode === "edit" ? "Edit" : "Add"} ${
                        selectedGridCount
                      } product${selectedGridCount === 1 ? "" : "s"}`
                    : "Connected Catalogs Report"}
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
                Business ID: {effectiveBusinessId}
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
            No onboarded WhatsApp channel found. Please onboard a channel first.
          </div>
        )}

        {/* VIEW 1: SIMPLE 3-CARD HUB */}
        {activeView === "hub" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                setNewCatalogId("");
                setNewCatalogName("");
                setActiveView("connect");
              }}
              className="group bg-white border border-slate-200/80 hover:border-blue-400 rounded-xl p-6 text-center shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center min-h-[160px]"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-xl mb-3 group-hover:scale-105 transition-transform">
                🔗
              </div>
              <div className="text-xs font-bold text-slate-900">
                Connect Your Catalogue
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Select channel & link Catalogue ID in one step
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
                Manage Connected Catalogs
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                View connected catalogs, add/edit products & send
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
                Live orders & revenue for connected catalogs
              </div>
            </button>
          </div>
        )}

        {/* VIEW 2: CONNECT YOUR CATALOGUE */}
        {activeView === "connect" && (
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-2xs max-w-2xl space-y-5">
            <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Connect Your Catalogue
                </h2>
                <p className="text-[11px] text-slate-500 font-mono">
                  Channel #{activeChannelNumber}
                  {effectiveBusinessId
                    ? ` • Business ID: ${effectiveBusinessId}`
                    : ""}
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
                Connected Catalogs ({catalogs.length}) →
              </button>
            </div>

            <form onSubmit={handleConnectExistingCatalog} className="space-y-4">
              {!loadingWabas && wabaAccounts.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Select Channel Number *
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
                  Meta Catalogue ID *
                </label>
                <input
                  type="text"
                  value={newCatalogId}
                  onChange={(e) => setNewCatalogId(e.target.value)}
                  placeholder="e.g. 1629743938903161"
                  className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Catalogue Name (Optional)
                </label>
                <input
                  type="text"
                  value={newCatalogName}
                  onChange={(e) => setNewCatalogName(e.target.value)}
                  placeholder="e.g. Main Store Catalogue"
                  className="w-full border rounded-lg p-2.5 bg-slate-50 focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={savingCatalog || wabaAccounts.length === 0}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingCatalog ? "Connecting..." : "Connect Catalogue"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("hub")}
                  className="px-4 py-2.5 rounded-lg border bg-white hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 3: MANAGE CONNECTED CATALOGS & PRODUCTS */}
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
                  Connected Catalogs ({catalogs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("products")}
                  disabled={catalogs.length === 0}
                  className={`px-3.5 py-1.5 rounded-lg font-bold cursor-pointer disabled:opacity-40 ${
                    workspaceTab === "products"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  All products ({products.length})
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setNewCatalogId("");
                    setNewCatalogName("");
                    setActiveView("connect");
                  }}
                  className="px-3.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold cursor-pointer"
                >
                  + Connect Your Catalogue
                </button>
                <button
                  type="button"
                  onClick={openAddProductsGrid}
                  disabled={!selectedCatalogId}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-40"
                >
                  + Add Product
                </button>
                <Link
                  href="/dashboard/templates/create"
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  + Send Catalog
                </Link>
              </div>
            </div>

            {workspaceTab === "catalogs" && (
              <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="font-bold text-slate-900">
                    Connected Catalogs for Channel #{activeChannelNumber} (
                    {filteredCatalogs.length})
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name or ID..."
                      className="border rounded-lg px-3 py-1.5 bg-slate-50 focus:bg-white w-48"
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
                    Loading connected catalogs...
                  </div>
                ) : filteredCatalogs.length === 0 ? (
                  <div className="p-10 text-center text-slate-500 border rounded-xl bg-slate-50/50 space-y-3">
                    <div>
                      No connected catalog found for Channel #{activeChannelNumber}{" "}
                      yet. Connect your catalogue first to manage products.
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveView("connect")}
                      className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                    >
                      + Connect Your Catalogue
                    </button>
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
                              ID: {cat.id} • Channel #
                              {cat.channelNumber || activeChannelNumber}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCatalogId(cat.id);
                                setWorkspaceTab("products");
                              }}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 font-semibold cursor-pointer"
                            >
                              Manage Products
                            </button>
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              {isSelected ? "Active" : "Select"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {workspaceTab === "products" && (
              <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-3">
                {!selectedCatalogObj ? (
                  <div className="p-8 text-center text-slate-500 border rounded-xl bg-slate-50/50">
                    Please connect and select a catalog first to manage products.
                  </div>
                ) : (
                  <>
                    {/* Filter & Action Toolbar (Commerce Manager style) */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b pb-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900">
                          All products ({filteredProducts.length})
                        </span>
                        <select
                          value={filterAvailability}
                          onChange={(e) =>
                            setFilterAvailability(
                              e.target.value as
                                | "all"
                                | "in_stock"
                                | "out_of_stock"
                            )
                          }
                          className="border rounded-lg px-2.5 py-1 bg-slate-50 text-[11px] font-semibold"
                        >
                          <option value="all">+ Filter: All Stock</option>
                          <option value="in_stock">In stock</option>
                          <option value="out_of_stock">Out of stock</option>
                        </select>

                        <select
                          value={filterStatus}
                          onChange={(e) =>
                            setFilterStatus(
                              e.target.value as "all" | "show" | "hide"
                            )
                          }
                          className="border rounded-lg px-2.5 py-1 bg-slate-50 text-[11px] font-semibold"
                        >
                          <option value="all">Status: All</option>
                          <option value="show">Eligible (Show)</option>
                          <option value="hide">Hidden (Hide)</option>
                        </select>

                        <button
                          type="button"
                          disabled={selectedProductsForBulkEdit.length === 0}
                          onClick={() =>
                            openEditProductsGrid(selectedProductsForBulkEdit)
                          }
                          className="px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-semibold cursor-pointer disabled:opacity-40"
                        >
                          ✎ Edit (
                          {selectedProductsForBulkEdit.length > 0
                            ? selectedProductsForBulkEdit.length
                            : ""}
                          )
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={productSearchQuery}
                          onChange={(e) => setProductSearchQuery(e.target.value)}
                          placeholder="Describe what you're looking for..."
                          className="border rounded-lg px-3 py-1.5 bg-slate-50 focus:bg-white w-60"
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
                    </div>

                    {loadingProducts ? (
                      <div className="p-8 text-center text-slate-500 border rounded-xl">
                        Loading products...
                      </div>
                    ) : filteredProducts.length === 0 ? (
                      <div className="p-8 text-center text-slate-500 border rounded-xl bg-slate-50/50 space-y-3">
                        <div>
                          No products found in this connected catalog. Click{" "}
                          <span className="font-bold text-slate-800">
                            + Add Product
                          </span>{" "}
                          to add items.
                        </div>
                        <button
                          type="button"
                          onClick={openAddProductsGrid}
                          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          + Add Product
                        </button>
                      </div>
                    ) : (
                      <div className="overflow-x-auto border rounded-xl">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b text-slate-600 text-[11px]">
                              <th className="p-2.5 w-10 text-center">
                                <input
                                  type="checkbox"
                                  checked={
                                    filteredProducts.length > 0 &&
                                    filteredProducts.every((p, idx) =>
                                      selectedProductIds.includes(
                                        String(
                                          p.id ||
                                            p.retailerId ||
                                            p.retailer_id ||
                                            `prod_${idx}`
                                        )
                                      )
                                    )
                                  }
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedProductIds(
                                        filteredProducts.map((p, idx) =>
                                          String(
                                            p.id ||
                                              p.retailerId ||
                                              p.retailer_id ||
                                              `prod_${idx}`
                                          )
                                        )
                                      );
                                    } else {
                                      setSelectedProductIds([]);
                                    }
                                  }}
                                  className="cursor-pointer"
                                />
                              </th>
                              <th className="p-2.5 font-bold">Name</th>
                              <th className="p-2.5 font-bold">Category</th>
                              <th className="p-2.5 font-bold">Status</th>
                              <th className="p-2.5 font-bold">Variants</th>
                              <th className="p-2.5 font-bold">Availability</th>
                              <th className="p-2.5 font-bold">Price</th>
                              <th className="p-2.5 font-bold">
                                Last updated
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y bg-white text-[11px]">
                            {filteredProducts.map((prod, idx) => {
                              const rowKey = String(
                                prod.id ||
                                  prod.retailerId ||
                                  prod.retailer_id ||
                                  `prod_${idx}`
                              );
                              const isChecked =
                                selectedProductIds.includes(rowKey);
                              const pTitle = String(
                                prod.title || prod.name || "Untitled Product"
                              );
                              const pSku = String(
                                prod.retailerId ||
                                  prod.retailer_id ||
                                  prod.id ||
                                  "-"
                              );
                              const pCategory = String(
                                prod.category ||
                                  prod.fb_product_category ||
                                  prod.google_product_category ||
                                  "-"
                              );
                              const pImg = String(
                                prod.imageUrl || prod.image_url || ""
                              );

                              const availRaw = String(
                                prod.availability || "in stock"
                              ).toLowerCase();
                              const isOutOfStock =
                                availRaw.includes("out") ||
                                availRaw === "out_of_stock";

                              const stRaw = String(
                                prod.status || prod.visibility || "active"
                              ).toLowerCase();
                              const isHidden =
                                stRaw === "hidden" ||
                                stRaw === "hide" ||
                                stRaw === "archived";

                              const basePriceNum = Number(
                                extractNumericPrice(prod.price) || 0
                              );
                              const salePriceNum = Number(
                                extractNumericPrice(
                                  prod.salePrice ?? prod.sale_price
                                ) || 0
                              );
                              const hasSale =
                                salePriceNum > 0 &&
                                basePriceNum > salePriceNum;

                              return (
                                <tr
                                  key={`${rowKey}_${idx}`}
                                  className="group hover:bg-slate-50/90 align-top"
                                >
                                  <td className="p-2.5 text-center pt-3">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() =>
                                        toggleProductSelection(rowKey)
                                      }
                                      className="cursor-pointer"
                                    />
                                  </td>

                                  {/* Name + Content ID + Quick Action Pills (Edit / Hide / Delete) */}
                                  <td className="p-2.5">
                                    <div className="flex items-start gap-2.5">
                                      <div className="w-10 h-10 rounded border bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                                        {pImg && !brokenImageUrls[pImg] ? (
                                          <img
                                            src={pImg}
                                            alt={pTitle}
                                            onError={() => markImageBroken(pImg)}
                                            className="w-full h-full object-cover"
                                          />
                                        ) : (
                                          <span className="text-[10px] font-bold text-slate-400">
                                            IMG
                                          </span>
                                        )}
                                      </div>

                                      <div className="min-w-0 space-y-1">
                                        <div className="font-semibold text-slate-900">
                                          {pTitle}
                                        </div>
                                        <div className="text-[10px] font-mono text-slate-500">
                                          Content ID: {pSku}
                                        </div>

                                        <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openEditProductsGrid([prod])
                                            }
                                            className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-700 hover:text-blue-700 font-semibold text-[10px] cursor-pointer"
                                          >
                                            ✎ Edit
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleQuickToggleRowVisibility(
                                                prod
                                              )
                                            }
                                            className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-700 hover:text-amber-800 font-semibold text-[10px] cursor-pointer"
                                          >
                                            {isHidden ? "👁 Show" : "⊘ Hide"}
                                          </button>
                                          {prod.id && prod.source === "db" && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleDeleteProduct(
                                                  String(prod.id)
                                                )
                                              }
                                              className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-700 hover:text-rose-700 font-semibold text-[10px] cursor-pointer"
                                            >
                                              🗑 Delete
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </td>

                                  <td className="p-2.5 text-slate-600 max-w-[200px]">
                                    <div className="line-clamp-2">
                                      {pCategory}
                                    </div>
                                  </td>

                                  <td className="p-2.5 whitespace-nowrap">
                                    {isHidden ? (
                                      <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                                        <span className="w-2 h-2 rounded-full bg-slate-400" />
                                        Hidden
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1.5 text-slate-800 font-medium">
                                        <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                        Eligible
                                      </span>
                                    )}
                                  </td>

                                  <td className="p-2.5 font-mono text-slate-500">
                                    {prod.variantsCount && prod.variantsCount > 0
                                      ? prod.variantsCount
                                      : "—"}
                                  </td>

                                  <td className="p-2.5 whitespace-nowrap text-slate-800">
                                    {isOutOfStock
                                      ? "Out of stock"
                                      : "In stock"}
                                  </td>

                                  <td className="p-2.5 whitespace-nowrap font-mono">
                                    {hasSale ? (
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-slate-900">
                                          {formatInrPrice(salePriceNum)}
                                        </span>
                                        <span className="line-through text-slate-400 text-[10px]">
                                          {formatInrPrice(basePriceNum)}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="font-semibold text-slate-900">
                                        {formatInrPrice(basePriceNum)}
                                      </span>
                                    )}
                                  </td>

                                  <td className="p-2.5 whitespace-nowrap text-slate-600">
                                    {formatUpdatedDate(
                                      prod.updatedAt || prod.updated_at
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* VIEW 4: META COMMERCE MANAGER SPREADSHEET / TABLE GRID (STICKY SR. NO. + IMAGE/VIDEO + TITLE) */}
        {activeView === "add-item" && (
          <div className="bg-white border border-slate-200/90 rounded-xl shadow-2xs overflow-hidden">
            {/* Grid Top Action Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b bg-slate-50/70">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900">
                  {gridMode === "edit" ? "Edit" : "Add"} {selectedGridCount}{" "}
                  product{selectedGridCount === 1 ? "" : "s"}
                </h2>
                <span className="text-[11px] text-slate-500">
                  • Unsaved changes
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  ({selectedCatalogObj?.name || selectedCatalogId})
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    setGridRows((prev) => [
                      ...prev,
                      createEmptyGridRow(prev.length + 1),
                    ])
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-semibold cursor-pointer"
                >
                  + Add Row
                </button>

                <button
                  type="button"
                  onClick={() => setShowAllColumns((prev) => !prev)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                >
                  {showAllColumns
                    ? "Columns: Show all ✓"
                    : "Columns: Essential"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGridRows([createEmptyGridRow(1)]);
                    setActiveView("workspace");
                  }}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-semibold cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveGridProducts()}
                  disabled={
                    savingItem ||
                    uploadingRowId !== null ||
                    !selectedCatalogId
                  }
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingItem ? "Saving..." : "Save changes"}
                </button>
              </div>
            </div>

            {/* Horizontally Scrollable Meta-Style Grid with Sticky Sr. No. + Image/Video + Title */}
            <div className="w-full overflow-x-auto">
              <table className="min-w-[2420px] w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-white border-b text-slate-700 font-semibold">
                    {/* Sticky #1: Checkbox + Sr. No. */}
                    <th className="p-2.5 border-r w-16 text-center sticky left-0 bg-white z-20 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]">
                      <div className="flex items-center justify-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={
                            gridRows.length > 0 &&
                            gridRows.every((r) => r.selected)
                          }
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setGridRows((prev) =>
                              prev.map((r) => ({ ...r, selected: checked }))
                            );
                          }}
                          className="cursor-pointer"
                        />
                        <span className="text-slate-400">#</span>
                      </div>
                    </th>

                    {/* Sticky #2: Images and videos */}
                    <th className="p-2.5 border-r w-44 sticky left-16 bg-white z-20 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]">
                      Images and videos •
                    </th>

                    {/* Sticky #3: Title */}
                    <th className="p-2.5 border-r w-64 sticky left-60 bg-white z-20 shadow-[3px_0_6px_-2px_rgba(15,23,42,0.18)]">
                      Title •
                    </th>

                    {/* Scrollable Columns */}
                    <th className="p-2.5 border-r w-64">Description •</th>
                    <th className="p-2.5 border-r w-56">Website link •</th>
                    <th className="p-2.5 border-r w-40">Price •</th>
                    <th className="p-2.5 border-r w-44">
                      Sale price · Optional
                    </th>
                    <th className="p-2.5 border-r w-72">
                      Facebook product category · Optional •
                    </th>
                    <th className="p-2.5 border-r w-44">Condition •</th>
                    <th className="p-2.5 border-r w-36">Availability •</th>
                    <th className="p-2.5 border-r w-32">Status •</th>
                    {showAllColumns && (
                      <>
                        <th className="p-2.5 border-r w-48">
                          Brand · Optional
                        </th>
                        <th className="p-2.5 border-r w-48">
                          Content ID · Optional
                        </th>
                        <th className="p-2.5 border-r w-40">
                          Colour · Optional
                        </th>
                        <th className="p-2.5 border-r w-36">
                          Gender · Optional
                        </th>
                        <th className="p-2.5 border-r w-40">
                          Material · Optional
                        </th>
                        <th className="p-2.5 border-r w-40">
                          Pattern · Optional
                        </th>
                        <th className="p-2.5 border-r w-36">
                          Size · Optional
                        </th>
                      </>
                    )}
                    <th className="p-2.5 w-24 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y bg-white">
                  {gridRows.map((row, rowIndex) => {
                    const isNoneSelected = row.category === "None";
                    const hasOtherSelected =
                      !isNoneSelected &&
                      row.category
                        .split(">")
                        .some((part) => part.trim() === "Other");

                    const rawParts = isNoneSelected
                      ? []
                      : parseCategoryPath(row.category);
                    const nonOtherParts = rawParts.filter((p) => p !== "Other");

                    const categoryLevels: Array<{
                      levelIndex: number;
                      options: string[];
                      selectedValue: string;
                    }> = [
                      {
                        levelIndex: 0,
                        options: [
                          ...META_CATEGORY_TREE.map((n) => n.name),
                          "Other",
                          "None",
                        ],
                        selectedValue: isNoneSelected
                          ? "None"
                          : rawParts[0] || "",
                      },
                    ];

                    if (!isNoneSelected && rawParts.length > 0) {
                      for (let i = 0; i < nonOtherParts.length; i++) {
                        const prefix = nonOtherParts.slice(0, i + 1);
                        const children = getChildrenAtPath(prefix).map(
                          (c) => c.name
                        );
                        if (children.length > 0) {
                          const nextPart = rawParts[i + 1] || "";
                          categoryLevels.push({
                            levelIndex: i + 1,
                            options: [...children, "Other", "None"],
                            selectedValue: nextPart,
                          });
                        } else if (!hasOtherSelected) {
                          categoryLevels.push({
                            levelIndex: i + 1,
                            options: ["Other", "None"],
                            selectedValue: "",
                          });
                          break;
                        }
                      }
                    }

                    const handleCategoryLevelChange = (
                      lvlIdx: number,
                      chosenName: string
                    ) => {
                      if (!chosenName) {
                        const trimmed = rawParts.slice(0, lvlIdx);
                        handleGridRowChange(
                          row.tempId,
                          "category",
                          trimmed.join(" > ")
                        );
                        return;
                      }

                      if (chosenName === "None") {
                        handleGridRowChange(row.tempId, "category", "None");
                        return;
                      }

                      const baseParts = rawParts
                        .slice(0, lvlIdx)
                        .filter((p) => p !== "None");
                      const nextParts = [...baseParts, chosenName];
                      handleGridRowChange(
                        row.tempId,
                        "category",
                        nextParts.join(" > ")
                      );
                    };

                    const isInStock = row.availability !== "Out of stock";
                    const isShown = row.status !== "Hide";

                    return (
                      <tr
                        key={row.tempId}
                        className={`align-top ${
                          row.selected
                            ? "hover:bg-slate-50/70"
                            : "bg-slate-50/40 opacity-70"
                        }`}
                      >
                        {/* Sticky #1: Checkbox + Sr. No. */}
                        <td className="p-2.5 border-r text-center sticky left-0 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]">
                          <div className="flex items-center justify-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) =>
                                handleGridRowChange(
                                  row.tempId,
                                  "selected",
                                  e.target.checked
                                )
                              }
                              className="cursor-pointer"
                            />
                            <span className="font-mono text-slate-500">
                              {rowIndex + 1}
                            </span>
                          </div>
                        </td>

                        {/* Sticky #2: Images and videos + Add variant */}
                        <td className="p-2.5 border-r space-y-1.5 sticky left-16 bg-white z-10 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]">
                          <div className="flex items-center gap-2">
                            <div className="w-11 h-11 rounded border bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                              {row.imageUrl &&
                              !brokenImageUrls[row.imageUrl] ? (
                                <img
                                  src={row.imageUrl}
                                  alt={row.title || `Item ${rowIndex + 1}`}
                                  onError={() => markImageBroken(row.imageUrl)}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-[10px] text-slate-400">
                                  Img
                                </span>
                              )}
                            </div>
                            <label className="px-2 py-1 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold cursor-pointer">
                              {uploadingRowId === row.tempId
                                ? "..."
                                : "Upload"}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingRowId === row.tempId}
                                onChange={(e) => {
                                  handleRowImageUpload(
                                    row.tempId,
                                    e.target.files?.[0]
                                  );
                                  e.currentTarget.value = "";
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>

                          <input
                            type="text"
                            value={row.imageUrl}
                            onChange={(e) =>
                              handleGridRowChange(
                                row.tempId,
                                "imageUrl",
                                e.target.value
                              )
                            }
                            placeholder="https://image-url..."
                            className="w-full border rounded px-2 py-1 bg-white text-[10px]"
                          />

                          <button
                            type="button"
                            onClick={() => handleCloneVariantRow(row)}
                            className="w-full py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                          >
                            + Add variant
                          </button>
                        </td>

                        {/* Sticky #3: Title */}
                        <td className="p-2.5 border-r space-y-1 sticky left-60 bg-white z-10 shadow-[3px_0_6px_-2px_rgba(15,23,42,0.18)]">
                          <input
                            type="text"
                            maxLength={200}
                            value={row.title}
                            onChange={(e) =>
                              handleGridRowChange(
                                row.tempId,
                                "title",
                                e.target.value
                              )
                            }
                            placeholder="Product title"
                            className="w-full border rounded px-2 py-1.5 bg-white font-semibold text-slate-900"
                          />
                          <div className="text-right text-[10px] text-slate-400 font-mono">
                            {row.title.length}/200
                          </div>
                        </td>

                        {/* Description */}
                        <td className="p-2.5 border-r space-y-1">
                          <textarea
                            rows={2}
                            maxLength={9999}
                            value={row.description}
                            onChange={(e) =>
                              handleGridRowChange(
                                row.tempId,
                                "description",
                                e.target.value
                              )
                            }
                            placeholder="Product description"
                            className="w-full border rounded px-2 py-1 bg-white resize-y"
                          />
                          <div className="text-right text-[10px] text-slate-400 font-mono">
                            {row.description.length}/9999
                          </div>
                        </td>

                        {/* Website link */}
                        <td className="p-2.5 border-r">
                          <input
                            type="url"
                            value={row.link}
                            onChange={(e) =>
                              handleGridRowChange(
                                row.tempId,
                                "link",
                                e.target.value
                              )
                            }
                            placeholder="https://fortius.in.net"
                            className="w-full border rounded px-2 py-1.5 bg-white"
                          />
                        </td>

                        {/* Price */}
                        <td className="p-2.5 border-r">
                          <div className="flex items-center border rounded overflow-hidden bg-white">
                            <span className="px-2 py-1.5 bg-slate-100 border-r font-mono text-[10px] font-bold text-slate-600">
                              INR
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              value={row.price}
                              onChange={(e) =>
                                handleGridRowChange(
                                  row.tempId,
                                  "price",
                                  e.target.value
                                )
                              }
                              placeholder="0.00"
                              className="w-full px-2 py-1.5 font-mono focus:outline-none"
                            />
                          </div>
                        </td>

                        {/* Sale price · Optional */}
                        <td className="p-2.5 border-r">
                          <div className="flex items-center border rounded overflow-hidden bg-white">
                            <span className="px-2 py-1.5 bg-slate-100 border-r font-mono text-[10px] font-bold text-slate-600">
                              INR
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              value={row.salePrice}
                              onChange={(e) =>
                                handleGridRowChange(
                                  row.tempId,
                                  "salePrice",
                                  e.target.value
                                )
                              }
                              placeholder="Optional"
                              className="w-full px-2 py-1.5 font-mono focus:outline-none"
                            />
                          </div>
                        </td>

                        {/* Facebook product category · Optional (Cascading + Other + None) */}
                        <td className="p-2.5 border-r space-y-1.5">
                          {categoryLevels.map((lvl) => (
                            <select
                              key={lvl.levelIndex}
                              value={lvl.selectedValue}
                              onChange={(e) =>
                                handleCategoryLevelChange(
                                  lvl.levelIndex,
                                  e.target.value
                                )
                              }
                              className="w-full border rounded px-2 py-1 bg-white text-[11px]"
                            >
                              <option value="">
                                {lvl.levelIndex === 0
                                  ? "Select a category"
                                  : `Sub-category L${lvl.levelIndex + 1}`}
                              </option>
                              {lvl.options.map((optName) => (
                                <option key={optName} value={optName}>
                                  {optName}
                                </option>
                              ))}
                            </select>
                          ))}
                          {row.category && (
                            <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">
                              <span className="truncate">{row.category}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleGridRowChange(
                                    row.tempId,
                                    "category",
                                    ""
                                  )
                                }
                                className="text-rose-600 font-bold cursor-pointer shrink-0"
                              >
                                ✕
                              </button>
                            </div>
                          )}
                        </td>

                        {/* Condition (5 Meta options) */}
                        <td className="p-2.5 border-r">
                          <select
                            value={row.condition}
                            onChange={(e) =>
                              handleGridRowChange(
                                row.tempId,
                                "condition",
                                e.target.value
                              )
                            }
                            className="w-full border rounded px-2 py-1.5 bg-white"
                          >
                            {CONDITION_OPTIONS.map((cond) => (
                              <option key={cond} value={cond}>
                                {cond}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Availability (ON/OFF Toggle -> In stock / Out of stock) */}
                        <td className="p-2.5 border-r">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isInStock}
                            onClick={() =>
                              handleGridRowChange(
                                row.tempId,
                                "availability",
                                isInStock ? "Out of stock" : "In stock"
                              )
                            }
                            className="inline-flex items-center gap-2 cursor-pointer select-none py-1"
                          >
                            <span
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                isInStock ? "bg-blue-600" : "bg-slate-300"
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                  isInStock ? "translate-x-4.5" : "translate-x-1"
                                }`}
                              />
                            </span>
                            <span className="text-[11px] font-medium text-slate-800">
                              {isInStock ? "In stock" : "Out of stock"}
                            </span>
                          </button>
                        </td>

                        {/* Status (ON/OFF Toggle -> Show / Hide) */}
                        <td className="p-2.5 border-r">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isShown}
                            onClick={() =>
                              handleGridRowChange(
                                row.tempId,
                                "status",
                                isShown ? "Hide" : "Show"
                              )
                            }
                            className="inline-flex items-center gap-2 cursor-pointer select-none py-1"
                          >
                            <span
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                isShown ? "bg-blue-600" : "bg-slate-300"
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                  isShown ? "translate-x-4.5" : "translate-x-1"
                                }`}
                              />
                            </span>
                            <span className="text-[11px] font-medium text-slate-800">
                              {isShown ? "Show" : "Hide"}
                            </span>
                          </button>
                        </td>

                        {showAllColumns && (
                          <>
                            {/* Brand */}
                            <td className="p-2.5 border-r space-y-1">
                              <input
                                type="text"
                                maxLength={150}
                                value={row.brand}
                                onChange={(e) =>
                                  handleGridRowChange(
                                    row.tempId,
                                    "brand",
                                    e.target.value
                                  )
                                }
                                placeholder="Brand"
                                className="w-full border rounded px-2 py-1 bg-white"
                              />
                              <div className="text-right text-[10px] text-slate-400 font-mono">
                                {row.brand.length}/150
                              </div>
                            </td>

                            {/* Content ID */}
                            <td className="p-2.5 border-r space-y-1">
                              <input
                                type="text"
                                maxLength={100}
                                value={row.contentId}
                                onChange={(e) =>
                                  handleGridRowChange(
                                    row.tempId,
                                    "contentId",
                                    e.target.value
                                  )
                                }
                                placeholder="PROD-001"
                                className="w-full border rounded px-2 py-1 bg-white font-mono"
                              />
                              <div className="text-right text-[10px] text-slate-400 font-mono">
                                {row.contentId.length}/100
                              </div>
                            </td>

                            {/* Colour */}
                            <td className="p-2.5 border-r space-y-1">
                              <input
                                type="text"
                                maxLength={200}
                                value={row.color}
                                onChange={(e) =>
                                  handleGridRowChange(
                                    row.tempId,
                                    "color",
                                    e.target.value
                                  )
                                }
                                placeholder="Colour"
                                className="w-full border rounded px-2 py-1 bg-white"
                              />
                              <div className="text-right text-[10px] text-slate-400 font-mono">
                                {row.color.length}/200
                              </div>
                            </td>

                            {/* Gender */}
                            <td className="p-2.5 border-r">
                              <select
                                value={row.gender}
                                onChange={(e) =>
                                  handleGridRowChange(
                                    row.tempId,
                                    "gender",
                                    e.target.value
                                  )
                                }
                                className="w-full border rounded px-2 py-1.5 bg-white"
                              >
                                <option value="">Select</option>
                                <option value="Unisex">Unisex</option>
                                <option value="Female">Female</option>
                                <option value="Male">Male</option>
                              </select>
                            </td>

                            {/* Material */}
                            <td className="p-2.5 border-r space-y-1">
                              <input
                                type="text"
                                maxLength={200}
                                value={row.material}
                                onChange={(e) =>
                                  handleGridRowChange(
                                    row.tempId,
                                    "material",
                                    e.target.value
                                  )
                                }
                                placeholder="Material"
                                className="w-full border rounded px-2 py-1 bg-white"
                              />
                              <div className="text-right text-[10px] text-slate-400 font-mono">
                                {row.material.length}/200
                              </div>
                            </td>

                            {/* Pattern */}
                            <td className="p-2.5 border-r space-y-1">
                              <input
                                type="text"
                                maxLength={100}
                                value={row.pattern}
                                onChange={(e) =>
                                  handleGridRowChange(
                                    row.tempId,
                                    "pattern",
                                    e.target.value
                                  )
                                }
                                placeholder="Pattern"
                                className="w-full border rounded px-2 py-1 bg-white"
                              />
                              <div className="text-right text-[10px] text-slate-400 font-mono">
                                {row.pattern.length}/100
                              </div>
                            </td>

                            {/* Size */}
                            <td className="p-2.5 border-r space-y-1">
                              <input
                                type="text"
                                maxLength={200}
                                value={row.size}
                                onChange={(e) =>
                                  handleGridRowChange(
                                    row.tempId,
                                    "size",
                                    e.target.value
                                  )
                                }
                                placeholder="Size"
                                className="w-full border rounded px-2 py-1 bg-white"
                              />
                              <div className="text-right text-[10px] text-slate-400 font-mono">
                                {row.size.length}/200
                              </div>
                            </td>
                          </>
                        )}

                        {/* Row Remove */}
                        <td className="p-2.5 text-center">
                          {gridRows.length > 1 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setGridRows((prev) =>
                                  prev.filter((r) => r.tempId !== row.tempId)
                                )
                              }
                              className="px-2 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold cursor-pointer"
                            >
                              Remove
                            </button>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW 5: LIVE ACTIVITY REPORT FOR CONNECTED CATALOGS ONLY */}
        {activeView === "activity" && (
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-2xs space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Live Activity Report (Connected Catalogs Only)
                </h2>
                <p className="text-[11px] text-slate-500 font-mono">
                  Channel #{activeChannelNumber} • Connected Catalogs:{" "}
                  {catalogs.length}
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

            {catalogs.length === 0 ? (
              <div className="p-8 text-center text-slate-500 border rounded-xl bg-slate-50/50 space-y-3">
                <div>
                  No catalog is connected to this channel in the panel yet.
                  Connect a catalogue first to see live activity and revenue.
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView("connect")}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                >
                  + Connect Your Catalogue
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="border rounded-xl p-3.5 bg-slate-50/70">
                    <div className="text-[11px] text-slate-500">
                      Total Orders
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                      {activityData.summary.totalOrders}
                    </div>
                  </div>
                  <div className="border rounded-xl p-3.5 bg-slate-50/70">
                    <div className="text-[11px] text-slate-500">
                      Total Revenue
                    </div>
                    <div className="text-lg font-bold text-emerald-700 mt-0.5 font-mono">
                      ₹
                      {Number(activityData.summary.totalRevenue || 0).toFixed(
                        2
                      )}
                    </div>
                  </div>
                  <div className="border rounded-xl p-3.5 bg-slate-50/70">
                    <div className="text-[11px] text-slate-500">
                      Items Sold
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                      {activityData.summary.totalItemsSold}
                    </div>
                  </div>
                  <div className="border rounded-xl p-3.5 bg-slate-50/70">
                    <div className="text-[11px] text-slate-500">
                      Unique Buyers
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                      {activityData.summary.uniqueBuyers}
                    </div>
                  </div>
                  <div className="border rounded-xl p-3.5 bg-slate-50/70">
                    <div className="text-[11px] text-slate-500">
                      Avg. Order Value
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                      ₹
                      {Number(activityData.summary.avgOrderValue || 0).toFixed(
                        2
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="border rounded-xl p-4 space-y-2">
                    <div className="font-bold text-slate-900">
                      Revenue Over Time
                    </div>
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
                    <div className="font-bold text-slate-900">
                      Revenue by Connected Catalog
                    </div>
                    {activityData.revenueByCatalog.length === 0 ? (
                      <div className="py-6 text-center text-slate-400 text-[11px]">
                        No revenue recorded for connected catalogs yet.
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
                      No orders in the selected date range for connected
                      catalogs.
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
                            Channel #{ord.channelNumber} • Items:{" "}
                            {ord.itemsCount} •{" "}
                            {new Date(ord.orderedAt).toLocaleDateString()}
                          </div>
                        </div>
                        <span className="text-xs font-bold font-mono text-emerald-700">
                          ₹{Number(ord.totalAmount || 0).toFixed(2)}{" "}
                          {ord.currency}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}