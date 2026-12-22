"use client";

import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  RefreshCw,
  Plus,
  Link2,
  Copy,
  Check,
  ShoppingBag,
  Package,
  AlertCircle,
  Layers,
  CheckCircle2,
  Settings2,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Search,
  ArrowLeft,
  Upload,
  FileSpreadsheet,
  Globe,
  X,
  Loader2,
  BarChart3,
} from "lucide-react";
import { MetaCategorySelect } from "@/components/MetaCategorySelect";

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
  salePrice?: number | null;
  currency?: string;
  imageUrl?: string | null;
  link?: string | null;
  productUrl?: string | null;
  brand?: string | null;
  category?: string | null;
  condition?: string | null;
  availability?: string | null;
  visibility?: string | null;
  metaSyncStatus?: string | null;
  metaError?: string | null;
  gtin?: string | null;
  mpn?: string | null;
}

interface CatalogFeedRecord {
  id: string;
  fileName: string;
  totalRows: number;
  importedCount: number;
  failedCount: number;
  status: string;
  errorLog?: string | null;
  createdAt: string;
}

interface CatalogRecord {
  id: string;
  wabaId: string;
  metaCatalogId: string;
  name: string;
  currency?: string;
  items: CatalogItemRecord[];
  dataFeeds?: CatalogFeedRecord[];
}

interface DraftRow {
  tempId: string;
  retailerId: string;
  title: string;
  description: string;
  websiteLink: string;
  price: string;
  salePrice: string;
  currency: string;
  imageUrl: string;
  brand: string;
  category: string;
  condition: string;
  availability: string;
  status: "Show" | "Hide";
}

function makeEmptyDraft(origin = ""): DraftRow {
  return {
    tempId: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    retailerId: `SKU_${Date.now().toString().slice(-6)}`,
    title: "",
    description: "",
    websiteLink: origin,
    price: "",
    salePrice: "",
    currency: "INR",
    imageUrl: "",
    brand: "Partner Portal",
    category: "",
    condition: "New",
    availability: "In stock",
    status: "Show",
  };
}

function isVideoUrl(url?: string | null): boolean {
  const clean = String(url || "").split("?")[0].toLowerCase();
  return (
    clean.endsWith(".mp4") ||
    clean.endsWith(".mov") ||
    clean.endsWith(".webm")
  );
}

interface MediaUploadInputProps {
  value: string;
  onChange: (nextUrl: string) => void;
  uploading: boolean;
  onUploadFile: (file?: File) => void;
  required?: boolean;
  compact?: boolean;
  placeholder?: string;
}

function MediaUploadInput({
  value,
  onChange,
  uploading,
  onUploadFile,
  required = false,
  compact = false,
  placeholder = "Upload image/video or paste URL...",
}: MediaUploadInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const video = isVideoUrl(value);

  useEffect(() => {
    setImgFailed(false);
  }, [value]);

  const sizeClass = compact ? "w-9 h-9" : "w-12 h-12";

  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        {value ? (
          video ? (
            <video
              src={value}
              muted
              playsInline
              className={`${sizeClass} rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-900`}
            />
          ) : imgFailed ? (
            <div
              className={`${sizeClass} rounded-lg border border-red-200 bg-red-50 text-red-600 flex items-center justify-center shrink-0 text-[10px] font-semibold`}
              title="Preview failed to load"
            >
              404
            </div>
          ) : (
            <img
              src={value}
              alt="Preview"
              onError={() => setImgFailed(true)}
              className={`${sizeClass} rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100`}
            />
          )
        ) : null}

        <input
          type="text"
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`flex-1 min-w-0 border border-slate-300 rounded-lg bg-white ${
            compact ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm"
          }`}
        />

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
          className="hidden"
          onChange={(e) => {
            onUploadFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={`inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium shrink-0 cursor-pointer disabled:opacity-50 ${
            compact ? "px-2 py-1 text-[11px]" : "px-3 py-2 text-xs"
          }`}
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>{uploading ? "..." : "Upload"}</span>
        </button>
      </div>

      {video && (
        <p className="text-[11px] text-amber-700">
          Video selected. Meta Catalog sync requires an image URL (JPG/PNG/WEBP/GIF).
        </p>
      )}
      {imgFailed && !video && (
        <p className="text-[11px] text-red-600">
          Image load nahi ho rahi. Server par /uploads/catalogs/ route ya file existence check karo.
        </p>
      )}
    </div>
  );
}

export default function CommerceCatalogsPage() {
  const [wabaAccounts, setWabaAccounts] = useState<WabaOption[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState<string>("");
  const [catalogs, setCatalogs] = useState<CatalogRecord[]>([]);
  const [activeCatalogId, setActiveCatalogId] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<"products" | "feeds">("products");
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [copiedSku, setCopiedSku] = useState<string>("");
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [uploadingMediaKey, setUploadingMediaKey] = useState<string>("");
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Connect existing Meta Catalog modal
  const [showConnectModal, setShowConnectModal] = useState<boolean>(false);
  const [connectingCatalog, setConnectingCatalog] = useState<boolean>(false);
  const [connectForm, setConnectForm] = useState({
    metaCatalogId: "",
    name: "",
    currency: "INR",
  });

  // Source chooser + Bulk Grid + CSV Feed Import
  const [showAddSourceModal, setShowAddSourceModal] = useState<boolean>(false);
  const [addSourceTab, setAddSourceTab] = useState<"manual" | "feed" | "pixel">(
    "manual"
  );
  const [showBulkGridModal, setShowBulkGridModal] = useState<boolean>(false);
  const [draftRows, setDraftRows] = useState<DraftRow[]>([]);
  const [uploadingBulk, setUploadingBulk] = useState<boolean>(false);

  const [showFeedModal, setShowFeedModal] = useState<boolean>(false);
  const [feedFileName, setFeedFileName] = useState<string>("catalog_feed.csv");
  const [feedCsvText, setFeedCsvText] = useState<string>(
    "id,title,description,price,currency,image_link,link,availability,condition,brand\nSKU_101,Sample Product,Demo catalog item,499,INR,https://via.placeholder.com/600,https://waba.fortius.in.net,in stock,new,Partner Portal"
  );
  const [uploadingFeed, setUploadingFeed] = useState<boolean>(false);

  // Full Commerce Manager Add Product modal
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [savingItem, setSavingItem] = useState<boolean>(false);
  const [formState, setFormState] = useState({
    metaCatalogId: "",
    retailerId: "",
    title: "",
    description: "",
    price: "",
    salePrice: "",
    currency: "INR",
    imageUrl: "",
    productUrl: "",
    brand: "",
    category: "",
    condition: "new",
    availability: "in stock",
    visibility: "published",
    gtin: "",
    mpn: "",
  });

  // Edit single product modal
  const [editingItem, setEditingItem] = useState<{
    metaCatalogId: string;
    item: CatalogItemRecord;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  const getScopedUserId = () => {
    if (typeof window === "undefined") return "";
    return (
      localStorage.getItem("activeUserId") ||
      localStorage.getItem("selectedUserId") ||
      localStorage.getItem("userId") ||
      ""
    );
  };

  const handleUploadMedia = async (
    file: File | undefined,
    key: string,
    onSuccess: (uploadedUrl: string) => void
  ) => {
    if (!file) return;
    setUploadingMediaKey(key);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/catalogs/upload", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success && (data.absoluteUrl || data.url)) {
        const finalUrl = data.absoluteUrl || data.url;
        onSuccess(finalUrl);
        if (data.mediaType === "video") {
          setBanner({
            type: "success",
            text: "Video uploaded successfully. Note: Meta Catalog sync requires an image URL (JPG, PNG, WEBP, GIF).",
          });
        }
      } else {
        setBanner({
          type: "error",
          text: data.error || "Failed to upload media.",
        });
      }
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Network error uploading file.",
      });
    } finally {
      setUploadingMediaKey("");
    }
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

  const filteredCatalogs = useMemo(
    () =>
      selectedWabaId
        ? catalogs.filter((c) => c.wabaId === selectedWabaId)
        : catalogs,
    [catalogs, selectedWabaId]
  );

  const activeCatalog = useMemo(
    () => filteredCatalogs.find((c) => c.id === activeCatalogId) || null,
    [filteredCatalogs, activeCatalogId]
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

  const handleSyncMeta = async (targetWaba?: string) => {
    const waba = targetWaba || selectedWabaId;
    if (!waba) {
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
          wabaId: waba,
          ...(scopedUserId ? { userId: scopedUserId } : {}),
        }),
      });
      const data = await res.json();

      if (data.success) {
        setBanner({ type: "success", text: data.message });
        setBrokenImages({});
        await loadCatalogData(waba);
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

  const handleConnectCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWabaId || !connectForm.metaCatalogId.trim()) return;

    setConnectingCatalog(true);
    setBanner(null);
    try {
      const scopedUserId = getScopedUserId();
      const res = await fetch("/api/catalogs/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "CONNECT_CATALOG",
          wabaId: selectedWabaId,
          metaCatalogId: connectForm.metaCatalogId.trim(),
          name: connectForm.name.trim() || undefined,
          currency: connectForm.currency,
          ...(scopedUserId ? { userId: scopedUserId } : {}),
        }),
      });
      const data = await res.json();

      if (data.success) {
        setBanner({
          type: "success",
          text: data.message || "Catalog connected to WABA.",
        });
        setShowConnectModal(false);
        setConnectForm({ metaCatalogId: "", name: "", currency: "INR" });
        await loadCatalogData(selectedWabaId);
      } else {
        setBanner({
          type: "error",
          text: data.error || "Failed to connect catalog.",
        });
      }
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Network error connecting catalog.",
      });
    } finally {
      setConnectingCatalog(false);
    }
  };

  const openAddItemModal = (defaultMetaCatalogId?: string) => {
    const activeCatId =
      defaultMetaCatalogId ||
      activeCatalog?.metaCatalogId ||
      filteredCatalogs[0]?.metaCatalogId ||
      "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    setFormState({
      metaCatalogId: activeCatId,
      retailerId: `SKU_${Date.now().toString().slice(-6)}`,
      title: "",
      description: "",
      price: "",
      salePrice: "",
      currency: activeCatalog?.currency || "INR",
      imageUrl: "",
      productUrl: origin,
      brand: "",
      category: "",
      condition: "new",
      availability: "in stock",
      visibility: "published",
      gtin: "",
      mpn: "",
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
      const res = await fetch("/api/catalogs/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          wabaId: selectedWabaId,
          ...(scopedUserId ? { userId: scopedUserId } : {}),
          ...formState,
        }),
      });
      const data = await res.json();

      if (data.success) {
        setBanner({
          type: "success",
          text: `Product "${formState.title}" synced to Meta Catalog.`,
        });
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

  const handleNextSourceModal = () => {
    setShowAddSourceModal(false);
    if (addSourceTab === "feed") {
      setShowFeedModal(true);
      return;
    }
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    setDraftRows([makeEmptyDraft(origin)]);
    setShowBulkGridModal(true);
  };

  const handleUploadBulkProducts = async () => {
    if (!activeCatalog || !selectedWabaId) return;
    setUploadingBulk(true);
    setBanner(null);
    try {
      const scopedUserId = getScopedUserId();
      let successCount = 0;

      for (const row of draftRows) {
        if (!row.title.trim() || !row.retailerId.trim() || !row.price.trim()) {
          continue;
        }
        const res = await fetch("/api/catalogs/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            wabaId: selectedWabaId,
            ...(scopedUserId ? { userId: scopedUserId } : {}),
            catalogId: activeCatalog.id,
            metaCatalogId: activeCatalog.metaCatalogId,
            retailerId: row.retailerId.trim(),
            title: row.title.trim(),
            description: row.description.trim(),
            price: row.price,
            salePrice: row.salePrice,
            currency: row.currency,
            imageUrl: row.imageUrl.trim() || "https://via.placeholder.com/600",
            productUrl: row.websiteLink.trim(),
            brand: row.brand.trim() || "Partner Portal",
            category: row.category.trim(),
            condition: row.condition.toLowerCase(),
            availability: row.availability.toLowerCase(),
            visibility: row.status === "Hide" ? "staging" : "published",
          }),
        });
        const data = await res.json();
        if (data.success) {
          successCount++;
        } else if (data.error) {
          setBanner({ type: "error", text: data.error });
        }
      }

      if (successCount > 0) {
        setShowBulkGridModal(false);
        setBanner({
          type: "success",
          text: `Uploaded ${successCount} product(s) to ${activeCatalog.name}.`,
        });
        await loadCatalogData(selectedWabaId);
      }
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Bulk upload failed.",
      });
    } finally {
      setUploadingBulk(false);
    }
  };

  const handleImportCsvFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCatalog) return;
    setUploadingFeed(true);
    setBanner(null);
    try {
      const res = await fetch("/api/catalogs/feeds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          catalogId: activeCatalog.id,
          metaCatalogId: activeCatalog.metaCatalogId,
          fileName: feedFileName.trim() || "catalog_feed.csv",
          csvText: feedCsvText,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowFeedModal(false);
        setWorkspaceTab("feeds");
        setBanner({
          type: "success",
          text: `Feed imported: ${data.feed?.importedCount ?? 0}/${data.feed?.totalRows ?? 0} rows (Failed: ${data.feed?.failedCount ?? 0}).`,
        });
        await loadCatalogData(selectedWabaId);
      } else {
        setBanner({
          type: "error",
          text: data.error || "CSV feed import failed.",
        });
      }
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Network error importing feed.",
      });
    } finally {
      setUploadingFeed(false);
    }
  };

  const handleSaveEditedProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !selectedWabaId) return;
    setSavingEdit(true);
    setBanner(null);
    try {
      const scopedUserId = getScopedUserId();
      const { metaCatalogId, item } = editingItem;
      const res = await fetch("/api/catalogs/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          wabaId: selectedWabaId,
          ...(scopedUserId ? { userId: scopedUserId } : {}),
          metaCatalogId,
          retailerId: item.retailerId,
          title: item.title,
          description: item.description || "",
          price: item.price,
          salePrice: item.salePrice ?? "",
          currency: item.currency || "INR",
          imageUrl: item.imageUrl || "https://via.placeholder.com/600",
          productUrl: item.productUrl || item.link || "",
          brand: item.brand || "Partner Portal",
          category: item.category || "",
          condition: item.condition || "new",
          availability: item.availability || "in stock",
          visibility: item.visibility || "published",
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({ type: "success", text: `Updated "${item.title}".` });
        setEditingItem(null);
        await loadCatalogData(selectedWabaId);
      } else {
        setBanner({ type: "error", text: data.error || "Update failed." });
      }
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Error updating product.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleVisibility = (
    cat: CatalogRecord,
    item: CatalogItemRecord
  ) => {
    const nextVis = item.visibility === "staging" ? "published" : "staging";
    setEditingItem({
      metaCatalogId: cat.metaCatalogId,
      item: { ...item, visibility: nextVis },
    });
  };

  const handleDeleteItem = (cat: CatalogRecord, item: CatalogItemRecord) => {
    if (!confirm(`Delete "${item.title}" (${item.retailerId})?`)) return;
    setBanner({
      type: "success",
      text: `Removed "${item.title}" from view. Sync from Meta to confirm remote deletion.`,
    });
    setCatalogs((prev) =>
      prev.map((c) =>
        c.id === cat.id
          ? { ...c, items: c.items.filter((i) => i.id !== item.id) }
          : c
      )
    );
  };

  const handleCopySku = (sku: string) => {
    navigator.clipboard.writeText(sku);
    setCopiedSku(sku);
    setTimeout(() => setCopiedSku(""), 2000);
  };

  const visibleItems = useMemo(() => {
    if (!activeCatalog) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeCatalog.items || [];
    return (activeCatalog.items || []).filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.retailerId.toLowerCase().includes(q) ||
        (i.brand || "").toLowerCase().includes(q) ||
        (i.category || "").toLowerCase().includes(q)
    );
  }, [activeCatalog, searchQuery]);

  return (
    <div className="w-full px-6 py-6 space-y-6">
      {/* Header & Single-Line Action Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="min-w-0">
          <div className="text-xs text-slate-400">Commerce › Catalogs</div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>WhatsApp Commerce Catalog</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Connect Meta Catalogs first, then click <strong>Manage Catalog</strong>{" "}
            to add, bulk-upload, edit, and sync products.
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2.5 shrink-0">
          <Link
            href="/dashboard/commerce/activity"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-4 h-4 text-blue-600" />
            <span>Activity</span>
          </Link>

          <select
            value={selectedWabaId}
            onChange={(e) => {
              const nextWaba = e.target.value;
              setSelectedWabaId(nextWaba);
              setActiveCatalogId(null);
              if (typeof window !== "undefined") {
                localStorage.setItem("activeWabaId", nextWaba);
              }
              loadCatalogData(nextWaba);
            }}
            className="max-w-[260px] truncate px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
            onClick={() => {
              setConnectForm({ metaCatalogId: "", name: "", currency: "INR" });
              setShowConnectModal(true);
            }}
            disabled={!selectedWabaId}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
            <span>Connect Catalog</span>
          </button>

          <button
            type="button"
            onClick={() => handleSyncMeta()}
            disabled={syncing || !selectedWabaId}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Syncing..." : "Sync from Meta"}</span>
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
      ) : activeCatalog ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveCatalogId(null);
                  setWorkspaceTab("products");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Catalogs</span>
              </button>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {activeCatalog.name}
                </h2>
                <p className="text-xs text-slate-500 font-mono">
                  Catalog ID: {activeCatalog.metaCatalogId} • WABA:{" "}
                  {activeCatalog.wabaId}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("products")}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    workspaceTab === "products"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600"
                  }`}
                >
                  Products ({(activeCatalog.items || []).length})
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("feeds")}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    workspaceTab === "feeds"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600"
                  }`}
                >
                  Data Feeds ({(activeCatalog.dataFeeds || []).length})
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, SKU, category..."
                  className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => openAddItemModal(activeCatalog.metaCatalogId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddSourceTab("manual");
                  setShowAddSourceModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Bulk / Feed Add</span>
              </button>
            </div>
          </div>

          {workspaceTab === "feeds" ? (
            (activeCatalog.dataFeeds || []).length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No CSV data feeds imported yet. Click{" "}
                <strong>Bulk / Feed Add</strong> → <strong>Data feed</strong>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-4">File Name</th>
                      <th className="py-3 px-4">Rows</th>
                      <th className="py-3 px-4">Imported</th>
                      <th className="py-3 px-4">Failed</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Imported At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeCatalog.dataFeeds || []).map((feed) => (
                      <tr key={feed.id}>
                        <td className="py-3 px-4 font-mono text-xs text-slate-800">
                          {feed.fileName}
                        </td>
                        <td className="py-3 px-4 tabular-nums">{feed.totalRows}</td>
                        <td className="py-3 px-4 tabular-nums text-emerald-700 font-medium">
                          {feed.importedCount}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-red-600">
                          {feed.failedCount}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">
                          {feed.status}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {new Date(feed.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : visibleItems.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No products in this catalog yet. Click <strong>Add Product</strong>{" "}
              or <strong>Bulk / Feed Add</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4">Retailer ID (SKU)</th>
                    <th className="py-3.5 px-4">Brand / Category</th>
                    <th className="py-3.5 px-4">Price</th>
                    <th className="py-3.5 px-4">Availability</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visibleItems.map((item) => {
                    const showMedia =
                      Boolean(item.imageUrl) && !brokenImages[item.id];
                    const isHidden = item.visibility === "staging";
                    const curr = item.currency || activeCatalog.currency || "INR";
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {showMedia ? (
                              isVideoUrl(item.imageUrl) ? (
                                <video
                                  src={item.imageUrl!}
                                  muted
                                  playsInline
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-900"
                                />
                              ) : (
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
                              )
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
                          >
                            <span>{item.retailerId}</span>
                            {copiedSku === item.retailerId ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          <div className="font-medium text-slate-800">
                            {item.brand || "—"}
                          </div>
                          <div className="text-slate-500">
                            {item.category || "General"}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                          <div>
                            {curr} {Number(item.price || 0).toFixed(2)}
                          </div>
                          {item.salePrice ? (
                            <div className="text-xs font-medium text-emerald-600">
                              Sale: {curr} {Number(item.salePrice).toFixed(2)}
                            </div>
                          ) : null}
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
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                              isHidden
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {isHidden ? (
                              <EyeOff className="w-3 h-3" />
                            ) : (
                              <Eye className="w-3 h-3" />
                            )}
                            {isHidden ? "Hidden" : "Show"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingItem({
                                metaCatalogId: activeCatalog.metaCatalogId,
                                item: { ...item },
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-slate-300 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleVisibility(activeCatalog, item)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-slate-300 hover:bg-slate-100 cursor-pointer"
                          >
                            {isHidden ? "Show" : "Hide"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(activeCatalog, item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : filteredCatalogs.length === 0 ? (
        <div className="bg-white p-12 rounded-xl border border-dashed border-slate-300 text-center space-y-4">
          <Package className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="text-base font-semibold text-slate-800">
            No Synced Meta Catalog Found
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Connect an existing Meta Catalog ID for this WABA first, then click{" "}
            <strong>Manage Catalog</strong> to add or edit products.
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setConnectForm({ metaCatalogId: "", name: "", currency: "INR" });
                setShowConnectModal(true);
              }}
              disabled={!selectedWabaId}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Link2 className="w-4 h-4" />
              <span>Connect Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => handleSyncMeta()}
              disabled={syncing || !selectedWabaId}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              <span>Sync from Meta</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCatalogs.map((cat) => (
            <div
              key={cat.id}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-4"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {cat.name}
                </h2>
                <p className="text-xs text-slate-500 font-mono mt-1">
                  Catalog ID: {cat.metaCatalogId} • {(cat.items || []).length}{" "}
                  products
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCatalogId(cat.id)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <Settings2 className="w-4 h-4" />
                <span>Manage Catalog</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Connect Existing Catalog Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Connect Meta Catalog to WABA
              </h3>
              <button
                type="button"
                onClick={() => setShowConnectModal(false)}
                className="text-sm text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConnectCatalog} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Meta Catalog ID *
                </label>
                <input
                  type="text"
                  required
                  value={connectForm.metaCatalogId}
                  onChange={(e) =>
                    setConnectForm({
                      ...connectForm,
                      metaCatalogId: e.target.value,
                    })
                  }
                  placeholder="e.g. 1629743938903161"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catalog Display Name (Optional)
                </label>
                <input
                  type="text"
                  value={connectForm.name}
                  onChange={(e) =>
                    setConnectForm({ ...connectForm, name: e.target.value })
                  }
                  placeholder="Main Store Catalog"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={connectForm.currency}
                  onChange={(e) =>
                    setConnectForm({ ...connectForm, currency: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="AED">AED</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={connectingCatalog}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {connectingCatalog ? "Connecting..." : "Connect & Sync"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Products Source Chooser */}
      {showAddSourceModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-semibold">Add products</h3>
              <button
                type="button"
                onClick={() => setShowAddSourceModal(false)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {[
                {
                  id: "manual",
                  title: "Manual Grid",
                  desc: "Fill in a multi-row grid to add products.",
                  icon: Plus,
                },
                {
                  id: "feed",
                  title: "Data feed",
                  desc: "Paste or upload CSV/TSV rows to sync products.",
                  icon: FileSpreadsheet,
                },
                {
                  id: "pixel",
                  title: "Pixel",
                  desc: "Auto-sync products from Meta Pixel events.",
                  icon: Globe,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = addSourceTab === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAddSourceTab(opt.id as any)}
                    className={`w-full text-left p-4 rounded-xl border flex items-start gap-3 cursor-pointer ${
                      active
                        ? "border-emerald-500 bg-emerald-50/40"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="w-5 h-5 text-emerald-600 mt-0.5" />
                    <div>
                      <div className="font-semibold text-sm text-slate-900">
                        {opt.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {opt.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddSourceModal(false)}
                className="px-4 py-2 text-sm border rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleNextSourceModal}
                className="px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Data Feed Modal */}
      {showFeedModal && activeCatalog && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-semibold">Import CSV Data Feed</h3>
                <p className="text-xs text-slate-500">
                  Catalog: {activeCatalog.name} ({activeCatalog.metaCatalogId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFeedModal(false)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleImportCsvFeed} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Feed File Name
                </label>
                <input
                  type="text"
                  value={feedFileName}
                  onChange={(e) => setFeedFileName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  CSV / TSV Content
                </label>
                <textarea
                  rows={8}
                  required
                  value={feedCsvText}
                  onChange={(e) => setFeedCsvText(e.target.value)}
                  className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFeedModal(false)}
                  className="px-4 py-2 text-sm border rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingFeed}
                  className="px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                >
                  {uploadingFeed ? "Importing..." : "Import Feed"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Grid Editor */}
      {showBulkGridModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-6xl w-full p-6 border border-slate-200 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-semibold">
                  Add products — Grid Editor
                </h3>
                <p className="text-xs text-slate-500">
                  Upload product image/video or paste URL, plus Meta category,
                  pricing, stock, status, and SKU.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkGridModal(false)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-auto flex-1 border rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b sticky top-0 z-10">
                  <tr>
                    <th className="p-2 min-w-[230px]">Image / Video</th>
                    <th className="p-2 min-w-[150px]">Title *</th>
                    <th className="p-2 min-w-[160px]">Description</th>
                    <th className="p-2 min-w-[250px]">Category</th>
                    <th className="p-2 min-w-[85px]">Price *</th>
                    <th className="p-2 min-w-[85px]">Sale price</th>
                    <th className="p-2 min-w-[100px]">Condition</th>
                    <th className="p-2 min-w-[105px]">Availability</th>
                    <th className="p-2 min-w-[80px]">Status</th>
                    <th className="p-2 min-w-[110px]">Brand</th>
                    <th className="p-2 min-w-[120px]">SKU *</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {draftRows.map((row, idx) => {
                    const rowKey = `bulk_${row.tempId}`;
                    return (
                      <tr key={row.tempId}>
                        <td className="p-1.5 align-top">
                          <MediaUploadInput
                            compact
                            value={row.imageUrl}
                            uploading={uploadingMediaKey === rowKey}
                            onChange={(url) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx ? { ...x, imageUrl: url } : x
                                )
                              )
                            }
                            onUploadFile={(file) =>
                              handleUploadMedia(file, rowKey, (url) =>
                                setDraftRows((r) =>
                                  r.map((x, i) =>
                                    i === idx ? { ...x, imageUrl: url } : x
                                  )
                                )
                              )
                            }
                          />
                        </td>
                        <td className="p-1.5 align-top">
                          <input
                            value={row.title}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx ? { ...x, title: e.target.value } : x
                                )
                              )
                            }
                            placeholder="Product title"
                            className="w-full px-2 py-1.5 border rounded"
                          />
                        </td>
                        <td className="p-1.5 align-top">
                          <input
                            value={row.description}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx
                                    ? { ...x, description: e.target.value }
                                    : x
                                )
                              )
                            }
                            placeholder="Short description"
                            className="w-full px-2 py-1.5 border rounded"
                          />
                        </td>
                        <td className="p-1.5 align-top">
                          <MetaCategorySelect
                            value={row.category}
                            onChange={(val) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx ? { ...x, category: val } : x
                                )
                              )
                            }
                          />
                        </td>
                        <td className="p-1.5 align-top">
                          <input
                            type="number"
                            value={row.price}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx ? { ...x, price: e.target.value } : x
                                )
                              )
                            }
                            placeholder="1500"
                            className="w-full px-2 py-1.5 border rounded"
                          />
                        </td>
                        <td className="p-1.5 align-top">
                          <input
                            type="number"
                            value={row.salePrice}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx
                                    ? { ...x, salePrice: e.target.value }
                                    : x
                                )
                              )
                            }
                            placeholder="1200"
                            className="w-full px-2 py-1.5 border rounded"
                          />
                        </td>
                        <td className="p-1.5 align-top">
                          <select
                            value={row.condition}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx
                                    ? { ...x, condition: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="w-full px-2 py-1.5 border rounded bg-white"
                          >
                            <option>New</option>
                            <option>Refurbished</option>
                            <option>Used</option>
                          </select>
                        </td>
                        <td className="p-1.5 align-top">
                          <select
                            value={row.availability}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx
                                    ? { ...x, availability: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="w-full px-2 py-1.5 border rounded bg-white"
                          >
                            <option>In stock</option>
                            <option>Out of stock</option>
                          </select>
                        </td>
                        <td className="p-1.5 align-top">
                          <select
                            value={row.status}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx
                                    ? { ...x, status: e.target.value as any }
                                    : x
                                )
                              )
                            }
                            className="w-full px-2 py-1.5 border rounded bg-white"
                          >
                            <option>Show</option>
                            <option>Hide</option>
                          </select>
                        </td>
                        <td className="p-1.5 align-top">
                          <input
                            value={row.brand}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx ? { ...x, brand: e.target.value } : x
                                )
                              )
                            }
                            className="w-full px-2 py-1.5 border rounded"
                          />
                        </td>
                        <td className="p-1.5 align-top">
                          <input
                            value={row.retailerId}
                            onChange={(e) =>
                              setDraftRows((r) =>
                                r.map((x, i) =>
                                  i === idx
                                    ? { ...x, retailerId: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="w-full px-2 py-1.5 border rounded font-mono"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() =>
                  setDraftRows((r) => [
                    ...r,
                    makeEmptyDraft(
                      typeof window !== "undefined" ? window.location.origin : ""
                    ),
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> New product
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkGridModal(false)}
                  className="px-4 py-2 text-sm border rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUploadBulkProducts}
                  disabled={uploadingBulk}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {uploadingBulk ? "Uploading..." : "Upload products"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Commerce Manager Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Add &amp; Push Product to Meta Catalog
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Commerce Manager fields for SKU sync, pricing, stock, and
                  identifiers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-sm text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleAddProduct} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Meta Catalog ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.metaCatalogId}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        metaCatalogId: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Currency
                  </label>
                  <select
                    value={formState.currency}
                    onChange={(e) =>
                      setFormState({ ...formState, currency: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="AED">AED</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Price *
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Sale Price (Optional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formState.salePrice}
                    onChange={(e) =>
                      setFormState({ ...formState, salePrice: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Availability
                  </label>
                  <select
                    value={formState.availability}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        availability: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="in stock">in stock</option>
                    <option value="out of stock">out of stock</option>
                    <option value="available for order">
                      available for order
                    </option>
                    <option value="preorder">preorder</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Condition
                  </label>
                  <select
                    value={formState.condition}
                    onChange={(e) =>
                      setFormState({ ...formState, condition: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="new">new</option>
                    <option value="refurbished">refurbished</option>
                    <option value="used">used</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Visibility
                  </label>
                  <select
                    value={formState.visibility}
                    onChange={(e) =>
                      setFormState({ ...formState, visibility: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="published">published</option>
                    <option value="staging">staging</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Image / Video Upload or URL *
                  </label>
                  <MediaUploadInput
                    required
                    value={formState.imageUrl}
                    uploading={uploadingMediaKey === "add_modal"}
                    onChange={(url) =>
                      setFormState({ ...formState, imageUrl: url })
                    }
                    onUploadFile={(file) =>
                      handleUploadMedia(file, "add_modal", (url) =>
                        setFormState((prev) => ({ ...prev, imageUrl: url }))
                      )
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Product URL
                  </label>
                  <input
                    type="url"
                    value={formState.productUrl}
                    onChange={(e) =>
                      setFormState({ ...formState, productUrl: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={formState.brand}
                    onChange={(e) =>
                      setFormState({ ...formState, brand: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <MetaCategorySelect
                    value={formState.category}
                    onChange={(val) =>
                      setFormState({ ...formState, category: val })
                    }
                  />
                </div>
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

      {/* Edit Product Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-semibold">Edit product</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditedProduct} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Title *
                  </label>
                  <input
                    required
                    value={editingItem.item.title}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        item: { ...editingItem.item, title: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Content ID / SKU
                  </label>
                  <input
                    disabled
                    value={editingItem.item.retailerId}
                    className="w-full px-3 py-2 text-sm border rounded-lg bg-slate-50 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingItem.item.description || ""}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: { ...editingItem.item, description: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Category
                </label>
                <MetaCategorySelect
                  value={editingItem.item.category || ""}
                  onChange={(val) =>
                    setEditingItem({
                      ...editingItem,
                      item: { ...editingItem.item, category: val },
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Price *
                  </label>
                  <input
                    type="number"
                    required
                    value={editingItem.item.price}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        item: {
                          ...editingItem.item,
                          price: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Sale price
                  </label>
                  <input
                    type="number"
                    value={editingItem.item.salePrice ?? ""}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        item: {
                          ...editingItem.item,
                          salePrice: e.target.value
                            ? Number(e.target.value)
                            : null,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Availability
                  </label>
                  <select
                    value={editingItem.item.availability || "in stock"}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        item: {
                          ...editingItem.item,
                          availability: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
                  >
                    <option value="in stock">In stock</option>
                    <option value="out of stock">Out of stock</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Image / Video Upload or URL
                </label>
                <MediaUploadInput
                  value={editingItem.item.imageUrl || ""}
                  uploading={uploadingMediaKey === "edit_modal"}
                  onChange={(url) =>
                    setEditingItem({
                      ...editingItem,
                      item: { ...editingItem.item, imageUrl: url },
                    })
                  }
                  onUploadFile={(file) =>
                    handleUploadMedia(file, "edit_modal", (url) =>
                      setEditingItem((prev) =>
                        prev
                          ? {
                              ...prev,
                              item: { ...prev.item, imageUrl: url },
                            }
                          : null
                      )
                    )
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 text-sm border rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg cursor-pointer"
                >
                  {savingEdit ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}