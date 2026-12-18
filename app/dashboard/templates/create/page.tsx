"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { getAgentPermittedChannels } from "@/lib/agentChannelFilter";

const META_LANGUAGES = [
  { code: "en_US", label: "English (US) - en_US" },
  { code: "en_GB", label: "English (UK) - en_GB" },
  { code: "hi", label: "Hindi - हिंदी (hi)" },
  { code: "bn", label: "Bengali - বাংলা (bn)" },
  { code: "mr", label: "Marathi - मराठी (mr)" },
  { code: "ta", label: "Tamil - தமிழ் (ta)" },
  { code: "te", label: "Telugu - తెలుగు (te)" },
  { code: "gu", label: "Gujarati - ગુજરાતી (gu)" },
  { code: "kn", label: "Kannada - ಕನ್ನಡ (kn)" },
  { code: "ml", label: "Malayalam - മലയാളം (ml)" },
  { code: "pa", label: "Punjabi - ਪੰਜਾਬੀ (pa)" },
  { code: "or", label: "Odia - ଓଡ଼ିଆ (or)" },
  { code: "as", label: "Assamese - অসমীয়া (as)" },
  { code: "ur", label: "Urdu - اردو (ur)" },
  { code: "ar", label: "Arabic - العربية (ar)" },
  { code: "es", label: "Spanish - Español (es)" },
  { code: "fr", label: "French - Français (fr)" },
  { code: "de", label: "German - Deutsch (de)" },
  { code: "it", label: "Italian - Italiano (it)" },
  { code: "pt_BR", label: "Portuguese (BR) - pt_BR" },
  { code: "ru", label: "Russian - Русский (ru)" },
  { code: "id", label: "Indonesian - Bahasa Indonesia (id)" },
  { code: "ms", label: "Malay - Bahasa Melayu (ms)" },
  { code: "th", label: "Thai - ไทย (th)" },
  { code: "vi", label: "Vietnamese - Tiếng Việt (vi)" },
  { code: "zh_CN", label: "Chinese (Simplified) - zh_CN" },
  { code: "ja", label: "Japanese - 日本語 (ja)" },
  { code: "ko", label: "Korean - 한국어 (ko)" },
  { code: "tr", label: "Turkish - Türkçe (tr)" },
  { code: "nl", label: "Dutch - Nederlands (nl)" },
  { code: "pl", label: "Polish - Polski (pl)" },
  { code: "uk", label: "Ukrainian - Українська (uk)" },
];

interface ConnectedCatalog {
  id: string;
  name: string;
  productCount?: number;
  wabaId?: string;
}

interface CatalogProductItem {
  id: string;
  retailerId: string;
  name: string;
  price?: string | number;
  imageUrl?: string;
}

interface ConnectedFlow {
  id: string;
  name: string;
  status?: string;
  wabaId?: string;
}

function GroceryProduceArtwork() {
  return (
    <svg
      viewBox="0 0 360 170"
      className="w-full h-36 object-cover bg-[#f6f3ec]"
      role="img"
      aria-label="Fresh groceries and produce"
    >
      <rect width="360" height="170" fill="#f6f3ec" />
      <ellipse cx="180" cy="146" rx="145" ry="14" fill="#e5dec9" />
      <path
        d="M35 128 C22 86, 56 44, 96 62 C112 70, 114 105, 96 130 Z"
        fill="#2e7d32"
      />
      <path
        d="M68 130 C64 78, 102 42, 138 64 C156 76, 148 112, 124 132 Z"
        fill="#43a047"
      />
      <circle cx="115" cy="124" r="22" fill="#e53935" />
      <path
        d="M115 102 L112 96 M115 102 L119 97"
        stroke="#2e7d32"
        strokeWidth="2.5"
      />
      <circle cx="152" cy="130" r="19" fill="#d32f2f" />
      <path
        d="M185 134 C178 104, 196 84, 214 94 C228 102, 224 126, 212 136 Z"
        fill="#fb8c00"
      />
      <path
        d="M225 135 C224 102, 246 82, 268 96 C282 106, 276 128, 258 136 Z"
        fill="#fdd835"
      />
      <circle cx="294" cy="112" r="10" fill="#6a1b9a" />
      <circle cx="310" cy="116" r="10" fill="#7b1fa2" />
      <circle cx="302" cy="128" r="10" fill="#4a148c" />
    </svg>
  );
}

function CookingFlowArtwork() {
  return (
    <svg
      viewBox="0 0 360 150"
      className="w-full h-32 object-cover bg-[#1f2924]"
      role="img"
      aria-label="Cooking ingredients and recipe preview"
    >
      <rect width="360" height="150" fill="#232f29" />
      <rect x="24" y="20" width="312" height="110" rx="14" fill="#2e3d35" />
      <circle cx="110" cy="75" r="34" fill="#f4f1ea" />
      <circle cx="110" cy="75" r="24" fill="#e65100" />
      <circle cx="102" cy="68" r="5" fill="#fbc02d" />
      <circle cx="118" cy="70" r="5" fill="#66bb6a" />
      <circle cx="110" cy="84" r="5" fill="#ef5350" />
      <rect x="166" y="44" width="136" height="10" rx="5" fill="#a7f3d0" />
      <rect
        x="166"
        y="64"
        width="112"
        height="8"
        rx="4"
        fill="#d1fae5"
        opacity="0.7"
      />
      <rect
        x="166"
        y="80"
        width="126"
        height="8"
        rx="4"
        fill="#d1fae5"
        opacity="0.5"
      />
      <rect x="166" y="98" width="76" height="18" rx="9" fill="#10b981" />
    </svg>
  );
}

function CarouselSlideArtwork({ slideIndex }: { slideIndex: number }) {
  if (slideIndex % 2 === 1) {
    return (
      <svg
        viewBox="0 0 240 120"
        className="w-full h-24 object-cover bg-[#1b4332]"
        role="img"
        aria-label={`Carousel slide ${slideIndex + 1}`}
      >
        <rect width="240" height="120" fill="#1b4332" />
        <rect x="24" y="20" width="192" height="80" rx="12" fill="#2d6a4f" />
        <circle cx="72" cy="60" r="22" fill="#95d5b2" />
        <rect x="108" y="42" width="90" height="10" rx="5" fill="#ffffff" />
        <rect x="108" y="60" width="68" height="8" rx="4" fill="#d8f3dc" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 240 120"
      className="w-full h-24 object-cover bg-[#fef9c3]"
      role="img"
      aria-label={`Citrus slide ${slideIndex + 1}`} > <rect width="240" height="120" fill="#fef9c3" /> <ellipse cx="120" cy="96" rx="88" ry="12" fill="#fde047" /> <circle cx="96" cy="62" r="24" fill="#facc15" /> <circle cx="144" cy="66" r="21" fill="#eab308" /> <circle cx="122" cy="48" r="18" fill="#fef08a" /> <path d="M122 30 Q134 22 142 32 Q130 38 122 30 Z" fill="#16a34a" /> </svg> ); }  function CatalogStorefrontMockup({ storeName, catalogTitle, }: { storeName: string; catalogTitle: string; }) { return ( <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800"> <div className="p-2.5 bg-[#f8fafc] border-b flex items-center justify-between gap-2"> <div className="min-w-0"> <div className="text-[11px] font-bold text-slate-900 truncate"> {catalogTitle ? catalogTitle : `${storeName}'s Catalog`}
          </div>
          <div className="text-[9px] text-slate-500 truncate">
            {storeName} • WhatsApp Commerce Storefront
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-bold shrink-0">
          Catalog
        </span>
      </div>

      <div className="p-2.5 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {["All Items", "Best Sellers", "New Arrivals"].map((cat, idx) => (
            <span
              key={cat}
              className={`px-2 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${
                idx === 0
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {cat}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="border rounded-lg p-1.5 bg-slate-50/70 space-y-1">
            <div className="h-14 rounded overflow-hidden border">
              <GroceryProduceArtwork />
            </div>
            <div className="text-[10px] font-bold text-slate-900 truncate">
              Fresh Daily Combo
            </div>
            <div className="flex items-center justify-between text-[9px]">
              <span className="font-bold text-emerald-700">₹299</span>
              <span className="text-slate-400">In Stock</span>
            </div>
          </div>

          <div className="border rounded-lg p-1.5 bg-slate-50/70 space-y-1">
            <div className="h-14 rounded overflow-hidden border">
              <CookingFlowArtwork />
            </div>
            <div className="text-[10px] font-bold text-slate-900 truncate">
              Chef Starter Pack
            </div>
            <div className="flex items-center justify-between text-[9px]">
              <span className="font-bold text-emerald-700">₹549</span>
              <span className="text-slate-400">In Stock</span>
            </div>
          </div>
        </div>

        <div className="text-[10px] text-slate-400 text-right">1:48 PM</div>
      </div>

      <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
        View catalog
      </div>
    </div>
  );
}

export default function CreateWhatsAppTemplateModule() {
  const [step, setStep] = useState(1);
  const [userId, setUserId] = useState("");
  const [wabaAccounts, setWabaAccounts] = useState<any[]>([]);
  const [loadingWabas, setLoadingWabas] = useState(true);

  const [category, setCategory] = useState<
    "Marketing" | "Utility" | "Authentication"
  >("Marketing");
  const [subType, setSubType] = useState("Default");

  const isCatalogSubType = subType === "Catalogue";
  const isMpmSubType = subType === "Multi-Product (MPM)";
  const usesCatalogProducts = isCatalogSubType || isMpmSubType;

  const [previewSheetOpen, setPreviewSheetOpen] = useState(true);

  const [catalogsList, setCatalogsList] = useState<ConnectedCatalog[]>([]);
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [selectedCatalogId, setSelectedCatalogId] = useState("");
  const [selectedCatalogName, setSelectedCatalogName] = useState("");
  const [catalogProducts, setCatalogProducts] = useState<CatalogProductItem[]>(
    []
  );
  const [loadingCatalogProducts, setLoadingCatalogProducts] = useState(false);
  const [selectedRetailerIds, setSelectedRetailerIds] = useState<string[]>([]);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState("");
  const [manualCatalogId, setManualCatalogId] = useState("");
  const [manualCatalogName, setManualCatalogName] = useState("");
  const [connectCatalogModalOpen, setConnectCatalogModalOpen] = useState(false);

  const [flowsList, setFlowsList] = useState<ConnectedFlow[]>([]);
  const [loadingFlows, setLoadingFlows] = useState(false);
  const [selectedFlowId, setSelectedFlowId] = useState("");
  const [selectedFlowName, setSelectedFlowName] = useState("");
  const [flowCtaText, setFlowCtaText] = useState("Open Flow");
  const [manualFlowId, setManualFlowId] = useState("");

  const [validityPeriodEnabled, setValidityPeriodEnabled] = useState(false);
  const [validityHours, setValidityHours] = useState(72);

  const [templateName, setTemplateName] = useState("");
  const [language, setLanguage] = useState("en_US");
  const [wabaAccount, setWabaAccount] = useState("");
  const [allowCategoryChange, setAllowCategoryChange] = useState(false);

  const [mediaType, setMediaType] = useState("None");
  const [headerText, setHeaderText] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState("");
  const [bodyText, setBodyText] = useState(
    "Hello {{1}}, thank you for connecting with us!"
  );
  const [footerText, setFooterText] = useState("");

  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [variableSamples, setVariableSamples] = useState<{
    [key: string]: string;
  }>({ "1": "Customer" });

  const [buttons, setButtons] = useState<
    { id: string; type: string; text: string; value?: string }[]
  >([]);
  const [showButtonMenu, setShowButtonMenu] = useState(false);

  const [codeDeliveryOption, setCodeDeliveryOption] = useState("zero_tap");
  const [apps, setApps] = useState<
    { packageName: string; signatureHash: string }[]
  >([{ packageName: "com.example.myapp", signatureHash: "12345678901" }]);
  const [otpExpiryMinutes, setOtpExpiryMinutes] = useState(10);
  const [addSecurityRecommendation, setAddSecurityRecommendation] =
    useState(true);

  const [carouselCards, setCarouselCards] = useState([
    {
      id: 1,
      mediaType: "Image",
      mediaUrl: "",
      text: "Fresh seasonal picks for quick refreshments and offers.",
      buttonText: "Buy now",
    },
    {
      id: 2,
      mediaType: "Image",
      mediaUrl: "",
      text: "Handpicked bundles and daily combos available now.",
      buttonText: "Explore",
    },
  ]);
  const [activeCarouselIndex, setActiveCarouselIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const matches = bodyText.match(/\{\{(\d+)\}\}/g);
    setVariableSamples((prev) => {
      if (!matches) {
        return {};
      }
      const vars: { [key: string]: string } = {};
      matches.forEach((m) => {
        const num = m.replace(/[{}]/g, "");
        vars[num] = prev[num] ? prev[num] : `Sample ${num}`; }); return vars; }); }, [bodyText]);  useEffect(() => { return () => { if (mediaPreviewUrl) { URL.revokeObjectURL(mediaPreviewUrl); } }; }, [mediaPreviewUrl]);  const fetchWabaAccounts = async (uid: string) => { try { const url = uid ? `/api/templates?userId=${encodeURIComponent(uid)}`
        : `/api/templates`;
      const res = await fetch(url, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.wabaAccounts)) {
        const permitted = getAgentPermittedChannels(data.wabaAccounts);
        setWabaAccounts(permitted);
        if (permitted.length > 0) {
          setWabaAccount((prev) =>
            permitted.some((p: any) => p.wabaId === prev)
              ? prev
              : permitted[0].wabaId
          );
        } else {
          setWabaAccount("");
        }
      }
    } catch (err) {
      console.error("Error fetching WABA accounts:", err);
    }
  };

  const fetchCatalogProducts = async (
    catId: string,
    activeWabaId: string,
    activeUserId: string
  ) => {
    if (!catId) {
      setCatalogProducts([]);
      setSelectedRetailerIds([]);
      return;
    }
    setLoadingCatalogProducts(true);
    try {
      const query = new URLSearchParams();
      query.set("catalogId", catId);
      if (activeUserId) query.set("userId", activeUserId);
      if (activeWabaId) query.set("wabaId", activeWabaId);

      let res = await fetch(`/api/catalogs/products?${query.toString()}`, { cache: "no-store", credentials: "include", }); if (!res.ok && res.status === 404) { res = await fetch( `/api/catalogs/${encodeURIComponent(catId)}/products?${query.toString()}`, { cache: "no-store", credentials: "include" } ); } if (!res.ok) { setCatalogProducts([]); return; }  const data = await res.json(); const rawItems: any[] = Array.isArray(data?.products) ? data.products : Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];  const mapped: CatalogProductItem[] = rawItems.map((p: any, idx: number) => ({ id: String(p.id  ||  p._id  ||  idx + 1), retailerId: String( p.retailerId  ||  p.retailer_id  ||  p.sku  ||  p.contentId  ||  p.id  ||  `SKU_${idx + 1}`
        ),
        name: String(p.name || p.title || p.productName || `Item #${idx + 1}`), price: p.price ?? p.salePrice ?? undefined, imageUrl: p.imageUrl  ||  p.image_url  ||  p.image  ||  undefined, }));  setCatalogProducts(mapped); setSelectedRetailerIds(mapped.slice(0, 30).map((item) => item.retailerId)); } catch (err) { console.error("Error fetching catalog products:", err); setCatalogProducts([]); } finally { setLoadingCatalogProducts(false); } };  const fetchConnectedCatalogs = async ( activeWabaId: string, activeUserId: string ) => { setLoadingCatalogs(true); try { const query = new URLSearchParams(); if (activeUserId) query.set("userId", activeUserId); if (activeWabaId) query.set("wabaId", activeWabaId);  const res = await fetch(`/api/catalogs?${query.toString()}`, {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) {
        setCatalogsList([]);
        return;
      }
      const data = await res.json();
      let rawCatalogs: any[] = [];
      if (Array.isArray(data?.catalogs)) {
        rawCatalogs = data.catalogs;
      } else if (Array.isArray(data?.data)) {
        rawCatalogs = data.data;
      } else if (Array.isArray(data)) {
        rawCatalogs = data;
      }

      const normalized: ConnectedCatalog[] = rawCatalogs.map(
        (c: any, idx: number) => {
          const resolvedId =
            c.id ||
            c.catalogId ||
            c.catalog_id ||
            c.metaCatalogId ||
            `${idx + 1}`; const resolvedName = c.name  ||  c.title  ||  c.catalogName  ||  `Catalog #${idx + 1}`;
          const resolvedCount =
            typeof c.productCount === "number"
              ? c.productCount
              : typeof c.product_count === "number"
              ? c.product_count
              : undefined;
          const resolvedWaba = c.wabaId || c.waba_id || activeWabaId;

          return {
            id: String(resolvedId),
            name: String(resolvedName),
            productCount: resolvedCount,
            wabaId: resolvedWaba ? String(resolvedWaba) : undefined,
          };
        }
      );

      setCatalogsList(normalized);
      if (normalized.length > 0) {
        const activeCat =
          normalized.find((item) => item.id === selectedCatalogId) ||
          normalized[0];
        setSelectedCatalogId(activeCat.id);
        setSelectedCatalogName(activeCat.name);
        fetchCatalogProducts(activeCat.id, activeWabaId, activeUserId);
      } else {
        setSelectedCatalogId("");
        setSelectedCatalogName("");
        setCatalogProducts([]);
        setSelectedRetailerIds([]);
      }
    } catch (err) {
      console.error("Error fetching connected catalogs:", err);
      setCatalogsList([]);
    } finally {
      setLoadingCatalogs(false);
    }
  };

  const fetchConnectedFlows = async (
    activeWabaId: string,
    activeUserId: string
  ) => {
    setLoadingFlows(true);
    try {
      const query = new URLSearchParams();
      if (activeUserId) query.set("userId", activeUserId);
      if (activeWabaId) query.set("wabaId", activeWabaId);

      let res = await fetch(`/api/flows?${query.toString()}`, { cache: "no-store", credentials: "include", }); if (!res.ok && res.status === 404) { res = await fetch(`/api/whatsapp/flows?${query.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
      }

      if (!res.ok) {
        setFlowsList([]);
        return;
      }

      const data = await res.json();
      let rawFlows: any[] = [];
      if (Array.isArray(data?.flows)) {
        rawFlows = data.flows;
      } else if (Array.isArray(data?.data)) {
        rawFlows = data.data;
      } else if (Array.isArray(data)) {
        rawFlows = data;
      }

      const normalized: ConnectedFlow[] = rawFlows.map((f: any, idx: number) => {
        const resolvedId =
          f.metaFlowId || f.flowId || f.flow_id || f.id || `flow_${idx + 1}`; const resolvedName = f.name  ||  f.title  ||  f.flowName  ||  `Flow #${idx + 1}`;
        const resolvedStatus = f.status || f.flowStatus || undefined;
        const resolvedWaba = f.wabaId || f.waba_id || activeWabaId;

        return {
          id: String(resolvedId),
          name: String(resolvedName),
          status: resolvedStatus ? String(resolvedStatus) : undefined,
          wabaId: resolvedWaba ? String(resolvedWaba) : undefined,
        };
      });

      setFlowsList(normalized);
      if (normalized.length > 0) {
        const nextFlow =
          normalized.find((item) => item.id === selectedFlowId) || normalized[0];
        setSelectedFlowId(nextFlow.id);
        setSelectedFlowName(nextFlow.name);
      } else {
        setSelectedFlowId("");
        setSelectedFlowName("");
      }
    } catch (err) {
      console.error("Error fetching connected flows:", err);
      setFlowsList([]);
    } finally {
      setLoadingFlows(false);
    }
  };

  useEffect(() => {
    const initUserAndWabas = async () => {
      setLoadingWabas(true);
      const storedUserId = localStorage.getItem("userId");
      let activeUserId = storedUserId ? storedUserId : "";

      if (!activeUserId) {
        try {
          const meRes = await fetch("/api/admin/me", {
            cache: "no-store",
            credentials: "include",
          });
          const meData = await meRes.json();
          if (meData && meData.user && meData.user.id) {
            activeUserId = meData.user.id;
            localStorage.setItem("userId", activeUserId);
          }
        } catch (err) {
          console.error("Session fetch fallback:", err);
        }
      }

      setUserId(activeUserId);
      await fetchWabaAccounts(activeUserId);
      setLoadingWabas(false);
    };

    initUserAndWabas();
  }, []);

  useEffect(() => {
    if (usesCatalogProducts) {
      fetchConnectedCatalogs(wabaAccount, userId);
    }
    if (
      subType === "Flows" ||
      buttons.some((b) => b.type === "Complete flow")
    ) {
      fetchConnectedFlows(wabaAccount, userId);
    }
  }, [category, subType, wabaAccount, userId, usesCatalogProducts, buttons]);

  const addVariableToHeader = () => {
    const matches = headerText.match(/\{\{\d+\}\}/g);
    const nextVar = matches ? matches.length + 1 : 1;
    setHeaderText((prev) => prev + ` {{${nextVar}}}`); };  const addVariableToBody = () => { const matches = bodyText.match(/\{\{(\d+)\}\}/g); const nextVar = matches ? matches.length + 1 : 1; setBodyText((prev) => prev + ` {{${nextVar}}}`);
  };

  const applyFormatting = (wrapper: string) => {
    const textarea = bodyTextareaRef.current;
    if (!textarea) {
      setBodyText((prev) => prev + `${wrapper}text${wrapper}`);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = bodyText.substring(start, end);

    if (selectedText.length > 0) {
      const updatedText =
        bodyText.substring(0, start) +
        wrapper +
        selectedText +
        wrapper +
        bodyText.substring(end);
      setBodyText(updatedText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(
          start + wrapper.length,
          end + wrapper.length
        );
      }, 0);
    } else {
      const updatedText =
        bodyText.substring(0, start) +
        wrapper +
        "text" +
        wrapper +
        bodyText.substring(end);
      setBodyText(updatedText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(
          start + wrapper.length,
          start + wrapper.length + 4
        );
      }, 0);
    }
  };

  const renderInlineWhatsAppText = (line: string): React.ReactNode[] => {
    const tokenRegex = /(```[^`\n]+```|\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~)/g;
    const parts = line.split(tokenRegex);

    return parts.filter(Boolean).map((part, idx) => {
      if (part.startsWith("```") && part.endsWith("```") && part.length > 6) {
        return (
          <code
            key={idx}
            className="font-mono bg-emerald-950/5 px-1.5 py-0.5 rounded text-emerald-900 text-[11px]"
          >
            {part.slice(3, -3)}
          </code>
        );
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        return (
          <strong key={idx} className="font-bold text-slate-900">
            {part.slice(1, -1)}
          </strong>
        );
      }
      if (part.startsWith("_") && part.endsWith("_") && part.length > 2) {
        return (
          <em key={idx} className="italic text-slate-800">
            {part.slice(1, -1)}
          </em>
        );
      }
      if (part.startsWith("~") && part.endsWith("~") && part.length > 2) {
        return (
          <span key={idx} className="line-through text-slate-400">
            {part.slice(1, -1)}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const renderFormattedPreview = (text: string) => {
    if (!text) return "Your message body content will appear here...";

    let previewText = text;
    Object.keys(variableSamples).forEach((key) => {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, "g");
      previewText = previewText.replace(
        regex,
        variableSamples[key] ? variableSamples[key] : `[${key}]`
      );
    });

    return previewText.split("\n").map((line, lineIdx) => (
      <div key={lineIdx} className="min-h-[16px]">
        {renderInlineWhatsAppText(line)}
      </div>
    ));
  };

  const handleAddButton = (type: string) => {
    if (buttons.length >= 10) {
      alert("Maximum 10 buttons allowed");
      return;
    }
    let btnLabel = type;
    if (type === "Custom") btnLabel = "Quick Reply";
    else if (type === "Visit website") btnLabel = "Visit Website";
    else if (type === "Complete flow") btnLabel = flowCtaText || "Open Flow";

    const newBtn = {
      id: Date.now().toString(),
      type,
      text: btnLabel,
      value: type === "Complete flow" ? selectedFlowId || "" : "",
    };
    setButtons([...buttons, newBtn]);
    setShowButtonMenu(false);
    if (type === "Complete flow") {
      fetchConnectedFlows(wabaAccount, userId);
    }
  };

  const removeButton = (id: string) => {
    setButtons(buttons.filter((b) => b.id !== id));
  };

  const handleAddApp = () => {
    setApps([...apps, { packageName: "", signatureHash: "" }]);
  };

  const handleRemoveApp = (idx: number) => {
    setApps(apps.filter((_, i) => i !== idx));
  };

  const handleAddCarouselCard = () => {
    if (carouselCards.length >= 10)
      return alert("Maximum 10 Carousel cards allowed");
    const newCard = {
      id: Date.now(),
      mediaType: "Image",
      mediaUrl: "",
      text: `Highlight #${carouselCards.length + 1} with offer details.`,
      buttonText: "View offer",
    };
    setCarouselCards([...carouselCards, newCard]);
  };

  const handleMediaFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file =
      e.target.files && e.target.files[0] ? e.target.files[0] : null;
    if (!file) return;

    const sizeMB = file.size / (1024 * 1024);
    if (mediaType === "Image" && sizeMB > 5) {
      alert("❌ Image size exceeds 5MB limit!");
      e.target.value = "";
      return;
    }
    if (mediaType === "Video" && sizeMB > 16) {
      alert("❌ Video size exceeds 16MB limit!");
      e.target.value = "";
      return;
    }
    if (mediaType === "Document" && sizeMB > 100) {
      alert("❌ Document size exceeds 100MB limit!");
      e.target.value = "";
      return;
    }

    setMediaFile(file);
    setMediaPreviewUrl(URL.createObjectURL(file));
  };

  const handleConfirmCatalogConnection = () => {
    const typedId = manualCatalogId.trim();
    const typedName = manualCatalogName.trim();

    if (typedId || typedName) {
      const finalId = typedId
        ? typedId
        : typedName.toLowerCase().replace(/\s+/g, "_");
      const finalName = typedName ? typedName : `Catalog (${finalId})`;
      setSelectedCatalogId(finalId);
      setSelectedCatalogName(finalName);
      fetchCatalogProducts(finalId, wabaAccount, userId);
      setConnectCatalogModalOpen(false);
      return;
    }

    if (selectedCatalogId) {
      const found = catalogsList.find((c) => c.id === selectedCatalogId);
      const resolvedName =
        found && found.name ? found.name : `Catalog (${selectedCatalogId})`;
      setSelectedCatalogName(resolvedName);
      fetchCatalogProducts(selectedCatalogId, wabaAccount, userId);
      setConnectCatalogModalOpen(false);
      return;
    }

    alert("Please select an available catalog or enter a Catalog ID / Name.");
  };

  const resolvedActiveFlowId = (
    manualFlowId.trim() ||
    selectedFlowId ||
    ""
  ).trim();

  const handleSubmitForReview = async () => {
    if (!templateName.trim()) {
      alert("Please enter template name");
      return;
    }
    if (!wabaAccount) {
      alert("Please select an onboarded WABA account");
      return;
    }
    if (usesCatalogProducts && !selectedCatalogId) {
      alert("Please connect or select a catalogue before submitting to Meta.");
      return;
    }
    if (isMpmSubType && selectedRetailerIds.length === 0) {
      alert(
        "Please select at least 1 product (up to 30) for Multi-Product Message (MPM)."
      );
      return;
    }
    if (subType === "Flows" && !resolvedActiveFlowId) {
      alert(
        "Please select a panel flow or enter a Flow ID before submitting to Meta."
      );
      return;
    }

    if (
      !isCatalogSubType &&
      mediaType !== "None" &&
      mediaType !== "Location" &&
      mediaType !== "" &&
      !mediaFile
    ) {
      if (
        mediaType === "Image" ||
        mediaType === "Video" ||
        mediaType === "Document"
      ) {
        alert(
          `❌ Please upload a sample ${mediaType} file for Meta template approval!`
        );
        return;
      }
    }

    const selectedAccountObj = wabaAccounts.find(
      (acc) => acc.wabaId === wabaAccount
    );

    let resolvedUserId = "default_user";
    if (userId) resolvedUserId = userId;
    else if (selectedAccountObj && selectedAccountObj.userId) {
      resolvedUserId = selectedAccountObj.userId;
    }

    const resolvedWabaNumber =
      selectedAccountObj && selectedAccountObj.displayPhone
        ? selectedAccountObj.displayPhone
        : "";

    setSubmitting(true);
    const formData = new FormData();
    formData.append("userId", resolvedUserId);
    formData.append("wabaId", wabaAccount);
    formData.append("wabaNumber", resolvedWabaNumber);
    formData.append(
      "name",
      templateName.toLowerCase().trim().replace(/[^a-z0-9_]/g, "_")
    );
    formData.append("language", language);
    formData.append("category", category.toUpperCase());
    formData.append("subType", subType);
    formData.append("allowCategoryChange", String(allowCategoryChange));

    let finalHeaderType = "NONE";
    if (isCatalogSubType) {
      finalHeaderType = "NONE";
    } else if (
      mediaType === "Image" ||
      mediaType === "Video" ||
      mediaType === "Document"
    ) {
      finalHeaderType = mediaType.toUpperCase();
    } else if (headerText && headerText.trim() !== "") {
      finalHeaderType = "TEXT";
    } else {
      finalHeaderType = "NONE";
    }

    const finalHeaderText =
      finalHeaderType === "TEXT" ? headerText.trim() : "";

    formData.append("headerType", finalHeaderType);
    formData.append("headerText", finalHeaderText);

    formData.append("bodyText", bodyText);
    formData.append("footerText", footerText ? footerText : "");
    formData.append(
      "variableSamples",
      JSON.stringify(Object.values(variableSamples))
    );

    if (isCatalogSubType) {
      formData.append(
        "catalogueConfig",
        JSON.stringify({
          catalogId: selectedCatalogId,
          catalogName: selectedCatalogName,
          productRetailerIds: selectedRetailerIds,
        })
      );
      formData.append(
        "buttons",
        JSON.stringify([{ type: "CATALOG", text: "View catalog", value: "" }])
      );
    } else if (isMpmSubType) {
      formData.append(
        "catalogueConfig",
        JSON.stringify({
          catalogId: selectedCatalogId,
          catalogName: selectedCatalogName,
          productRetailerIds: selectedRetailerIds,
        })
      );
      formData.append(
        "buttons",
        JSON.stringify([{ type: "MPM", text: "View items", value: "" }])
      );
    } else if (subType === "Flows") {
      const ctaLabel = (flowCtaText || "Open Flow").trim();
      formData.append(
        "flowConfig",
        JSON.stringify({
          flowId: resolvedActiveFlowId,
          flowName: selectedFlowName || resolvedActiveFlowId,
          ctaText: ctaLabel,
        })
      );
      formData.append("flowId", resolvedActiveFlowId);
      formData.append(
        "buttons",
        JSON.stringify([
          {
            type: "FLOW",
            text: ctaLabel,
            value: resolvedActiveFlowId,
            flowId: resolvedActiveFlowId,
          },
        ])
      );
    } else {
      formData.append(
        "buttons",
        JSON.stringify(
          buttons.map((b) => {
            let mappedType = "QUICK_REPLY";
            if (b.type === "Visit website") mappedType = "URL";
            else if (b.type === "Call Phone Number") mappedType = "PHONE_NUMBER";
            else if (b.type === "Copy offer code") mappedType = "COPY_CODE";
            else if (b.type === "Complete flow") mappedType = "FLOW";

            return {
              type: mappedType,
              text: b.text,
              value:
                mappedType === "FLOW"
                  ? b.value || resolvedActiveFlowId
                  : b.value || "",
              flowId:
                mappedType === "FLOW"
                  ? b.value || resolvedActiveFlowId
                  : undefined,
            };
          })
        )
      );
    }

    if (validityPeriodEnabled) {
      formData.append(
        "validityPeriod",
        JSON.stringify({ enabled: true, hours: validityHours })
      );
    }

    if (category === "Authentication") {
      formData.append(
        "authConfig",
        JSON.stringify({
          codeDeliveryOption,
          apps,
          otpExpiryMinutes,
          addSecurityRecommendation,
        })
      );
    }

    if (subType === "Carousel") {
      formData.append("carouselCards", JSON.stringify(carouselCards));
    }

    if (
      !isCatalogSubType &&
      mediaFile &&
      (mediaType === "Image" ||
        mediaType === "Video" ||
        mediaType === "Document")
    ) {
      formData.append("mediaFile", mediaFile);
    }

    try {
      const res = await fetch("/api/templates/manage", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.success) {
        alert(
          "✅ WhatsApp Template submitted successfully to Meta! Status: PENDING ⏳"
        );
        window.location.href = "/dashboard/templates";
      } else {
        const errMsg =
          data && data.error ? data.error : "Failed to submit template";
        alert("❌ Meta API Error: " + errMsg);
      }
    } catch (err) {
      console.error("Error submitting template:", err);
      alert("Network error while submitting template to Meta.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedAccount = wabaAccounts.find(
    (acc) => acc.wabaId === wabaAccount
  );

  let onboardedDisplayName = "WhatsApp Business";
  if (selectedAccount) {
    if (selectedAccount.displayName)
      onboardedDisplayName = selectedAccount.displayName;
    else if (selectedAccount.businessName)
      onboardedDisplayName = selectedAccount.businessName;
    else if (selectedAccount.name) onboardedDisplayName = selectedAccount.name;
  }

  let onboardedPhoneNumber = "";
  if (selectedAccount) {
    if (selectedAccount.displayPhone)
      onboardedPhoneNumber = selectedAccount.displayPhone;
    else if (selectedAccount.phoneNumber)
      onboardedPhoneNumber = selectedAccount.phoneNumber;
    else if (selectedAccount.phone) onboardedPhoneNumber = selectedAccount.phone;
  }

  const renderButtonIcon = (btnType: string) => {
    if (btnType === "Visit website") return "↗";
    if (btnType === "Call Phone Number") return "📞";
    if (btnType === "Copy offer code") return "⧉";
    if (btnType === "Complete flow") return "📋";
    return "↩";
  };

  const renderMediaHeaderPreview = () => {
    if (mediaType === "Image") {
      if (mediaPreviewUrl) {
        return (
          <img
            src={mediaPreviewUrl}
            alt="Header Image Preview"
            className="w-full h-40 object-cover border-b"
          />
        );
      }
      return (
        <div className="border-b">
          <GroceryProduceArtwork />
        </div>
      );
    }

    if (mediaType === "Video") {
      if (mediaPreviewUrl) {
        return (
          <video
            key={mediaPreviewUrl}
            src={mediaPreviewUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full h-40 object-cover bg-black border-b"
          />
        );
      }
      return (
        <div className="relative border-b">
          <CookingFlowArtwork />
          <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center text-white gap-1">
            <span className="w-10 h-10 rounded-full bg-white/90 text-slate-900 flex items-center justify-center text-sm font-bold shadow">
              ▶
            </span>
            <span className="text-[11px] font-semibold drop-shadow">
              Video Header Preview (0:15)
            </span>
          </div>
        </div>
      );
    }

    if (mediaType === "Document") {
      return (
        <div className="p-3 bg-slate-50 border-b flex items-center gap-2.5 text-xs">
          <span className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0">
            PDF
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 truncate">
              {mediaFile
                ? mediaFile.name
                : `${onboardedDisplayName}_Brochure.pdf`}
            </div>
            <div className="text-[10px] text-slate-500">
              {mediaFile
                ? `${(mediaFile.size / (1024 * 1024)).toFixed(2)} MB • PDF`
                : "Document Attachment"}
            </div>
          </div>
        </div>
      );
    }

    if (mediaType === "Location") {
      return (
        <div className="h-32 bg-gradient-to-br from-teal-900 to-emerald-950 flex flex-col items-center justify-center text-white border-b gap-1 px-3 text-center">
          <span className="text-xs font-bold">📍 Shared Store / Visit Pin</span>
          <span className="text-[10px] text-emerald-200">
            {onboardedDisplayName} • Interactive Map Location
          </span>
        </div>
      );
    }

    return null;
  };

  const renderStep1CategoryPreview = () => {
    if (category === "Authentication") {
      let actionLabel = "Zero-tap verification";
      if (subType === "Copy code") actionLabel = "Copy code";
      else if (subType === "One-tap auto fill") actionLabel = "Autofill";

      return (
        <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
          <div className="p-3 space-y-1.5">
            <div className="text-xs leading-relaxed">
              <strong className="font-bold text-slate-900">123456</strong> is
              your verification code.
              {addSecurityRecommendation && (
                <div className="text-[11px] text-slate-700 mt-1">
                  For your security, do not share this code.
                </div>
              )}
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>Expires in {otpExpiryMinutes} minutes</span>
              <span>1:48 PM</span>
            </div>
          </div>
          <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white flex items-center justify-center gap-1.5">
            <span>{subType === "Copy code" ? "⧉" : "✓"}</span>
            <span>{actionLabel}</span>
          </div>
        </div>
      );
    }

    if (category === "Marketing") {
      if (usesCatalogProducts) {
        return (
          <CatalogStorefrontMockup
            storeName={onboardedDisplayName}
            catalogTitle={selectedCatalogName}
          />
        );
      }

      if (subType === "Flows") {
        return (
          <div className="space-y-2">
            <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
              <div className="border-b">
                <CookingFlowArtwork />
              </div>
              <div className="p-3 space-y-1">
                <div className="text-xs text-slate-800 leading-relaxed">
                  {selectedFlowName
                    ? `Start "${selectedFlowName}" with ${onboardedDisplayName}.`
                    : `Join our upcoming session with ${onboardedDisplayName}! Sign up today to reserve your spot.`}
                </div>
                <div className="text-[10px] text-slate-400 text-right">
                  1:48 PM
                </div>
              </div>
              <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
                {flowCtaText || "Open Flow"}
              </div>
            </div>
          </div>
        );
      }

      if (subType === "Calling permissions request") {
        return (
          <div className="space-y-2">
            <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
              <div className="p-3 space-y-1.5">
                <div className="text-xs font-bold text-slate-900">
                  Can {onboardedDisplayName} call you?
                </div>
                <div className="text-[10px] text-slate-400 text-right">
                  1:48 PM
                </div>
              </div>
              <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
                Choose preference ⌄
              </div>
            </div>

            {previewSheetOpen && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-md p-3 space-y-2 text-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-900">
                    Can {onboardedDisplayName} call you?
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewSheetOpen(false)}
                    className="text-[10px] text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-1 text-[11px] text-slate-700">
                  <div className="p-1.5 rounded-lg bg-emerald-50/70 border border-emerald-200 font-medium">
                    ● Temporarily allow calls
                  </div>
                  <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200">
                    ○ Not at this time
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      }

      if (subType === "Limited Time Offer (LTO)") {
        return (
          <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
            <div className="border-b">
              <GroceryProduceArtwork />
            </div>
            <div className="bg-emerald-50/70 border-b px-3 py-1.5 flex items-center gap-2 text-[10px] text-slate-700">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
                %
              </span>
              <div className="leading-tight">
                <div className="font-bold text-slate-900">
                  Limited Time Offer
                </div>
                <div>Offer ends in XXX • Code: SAVE10</div>
              </div>
            </div>
            <div className="p-3 space-y-1">
              <div className="text-xs text-slate-800 leading-relaxed">
                Hey there! Grab your special discount before the offer expires.
              </div>
              <div className="text-[10px] text-slate-400 text-right">
                1:48 PM
              </div>
            </div>
            <div className="border-t divide-y text-center text-xs font-semibold text-[#008069] bg-white">
              <div className="py-2 flex items-center justify-center gap-1.5">
                <span>↗</span>
                <span>Shop now</span>
              </div>
              <div className="py-2 flex items-center justify-center gap-1.5">
                <span>⧉</span>
                <span>Copy offer code</span>
              </div>
            </div>
          </div>
        );
      }

      if (subType === "Carousel") {
        return (
          <div className="space-y-2">
            <div className="bg-white rounded-xl p-3 shadow-xs border border-black/5 text-xs text-slate-800">
              <div className="leading-relaxed">
                Hey there! Fresh picks from {onboardedDisplayName} are ready:
              </div>
              <div className="text-[10px] text-slate-400 text-right mt-0.5">
                1:48 PM
              </div>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {carouselCards.map((card, i) => (
                <div
                  key={card.id}
                  className="min-w-[185px] bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden shrink-0"
                >
                  <div className="border-b">
                    <CarouselSlideArtwork slideIndex={i} />
                  </div>
                  <div className="p-2.5 text-[11px] text-slate-800 line-clamp-2">
                    {card.text}
                  </div>
                  <div className="border-t py-2 text-center text-xs font-semibold text-[#008069]">
                    {card.buttonText}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      }

      return (
        <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
          <div className="border-b">
            <GroceryProduceArtwork />
          </div>
          <div className="p-3 space-y-1.5">
            <div className="text-xs text-slate-800 leading-relaxed">
              Hey there! Check out our latest updates and fresh offers available
              now.
            </div>
            <div className="text-xs text-slate-800 leading-relaxed">
              Use code <strong className="text-slate-900">SAVE10</strong> to
              claim your special benefit.
            </div>
            <div className="text-[10px] text-slate-400 text-right">1:48 PM</div>
          </div>
          <div className="border-t divide-y text-center text-xs font-semibold text-[#008069] bg-white">
            <div className="py-2 flex items-center justify-center gap-1.5">
              <span>↗</span>
              <span>Shop now</span>
            </div>
            <div className="py-2 flex items-center justify-center gap-1.5">
              <span>⧉</span>
              <span>Copy code</span>
            </div>
          </div>
        </div>
      );
    }

    if (subType === "Order status") {
      return (
        <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
          <div className="p-3 space-y-1.5">
            <div className="text-xs font-bold text-slate-900">
              Status: Order Processing
            </div>
            <div className="text-xs text-slate-700 leading-relaxed">
              We&apos;ve received your update for order{" "}
              <strong className="text-slate-900">#ORD-2048</strong>. You&apos;ll
              receive a notification on the next step.
            </div>
            <div className="text-[10px] text-slate-400 text-right">1:48 PM</div>
          </div>
          <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
            Track order
          </div>
        </div>
      );
    }

    if (subType === "Order details") {
      return (
        <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
          <div className="p-3 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
              <span>ORDER #ORD-882</span>
              <span className="text-emerald-700">CONFIRMED</span>
            </div>
            <div className="flex items-center gap-2.5 bg-slate-50 p-2 rounded-lg border">
              <div className="w-11 h-10 rounded overflow-hidden shrink-0 border">
                <CarouselSlideArtwork slideIndex={1} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {onboardedDisplayName} Plan
                </div>
                <div className="text-[10px] text-slate-500">Qty 1</div>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-900 pt-0.5">
              <span>Total</span>
              <span>₹499.00</span>
            </div>
            <div className="text-[10px] text-slate-400 text-right">1:48 PM</div>
          </div>
          <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
            Review and Pay
          </div>
        </div>
      );
    }

    if (subType === "Flows") {
      return (
        <div className="space-y-2">
          <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
            <div className="p-3 space-y-1.5">
              <div className="text-xs text-slate-800 leading-relaxed">
                {selectedFlowName
                  ? `Complete "${selectedFlowName}" to share your details.`
                  : "Your feedback helps us improve. Please share your thoughts on your recent interaction."}
              </div>
              <div className="text-[10px] text-slate-400 text-right">
                1:48 PM
              </div>
            </div>
            <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
              {flowCtaText || "Open Flow"}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
        <div className="p-3 space-y-1.5">
          <div className="text-xs text-slate-800 leading-relaxed">
            Hello! Here is a timely utility update regarding your account or
            request.
          </div>
          <div className="text-[10px] text-slate-400 text-right">1:48 PM</div>
        </div>
        <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
          View details
        </div>
      </div>
    );
  };

  const renderRealisticWhatsAppContent = () => {
    if (step === 1) {
      return renderStep1CategoryPreview();
    }

    if (usesCatalogProducts) {
      return (
        <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
          <div className="p-2.5 bg-slate-50 border-b flex items-center gap-2.5">
            <div className="w-12 h-11 rounded-lg overflow-hidden border shrink-0">
              <GroceryProduceArtwork />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {selectedCatalogName
                  ? selectedCatalogName
                  : `${onboardedDisplayName} Catalog`}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {selectedRetailerIds.length > 0
                  ? `${selectedRetailerIds.length} products selected`
                  : "Catalogue on WhatsApp"}
              </div>
            </div>
          </div>

          <div className="p-3 space-y-1.5">
            {isMpmSubType && headerText && (
              <div className="font-bold text-slate-900 text-xs">
                {headerText}
              </div>
            )}
            <div className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
              {renderFormattedPreview(bodyText)}
            </div>
            <div className="flex items-end justify-between gap-2 pt-0.5">
              {footerText ? (
                <span className="text-[10px] text-slate-400 leading-tight">
                  {footerText}
                </span>
              ) : (
                <span />
              )}
              <span className="text-[10px] text-slate-400 shrink-0">
                1:48 PM
              </span>
            </div>
          </div>

          <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white flex items-center justify-center gap-1.5">
            <span>🛍️</span>
            <span>{isMpmSubType ? "View items" : "View catalog"}</span>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
          {category !== "Authentication" && subType === "Carousel" ? (
            <div className="p-2.5 space-y-2.5">
              <div className="text-xs text-slate-800 whitespace-pre-wrap">
                {renderFormattedPreview(bodyText)}
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {carouselCards.map((card, i) => (
                  <div
                    key={card.id}
                    className="min-w-[185px] bg-slate-50 rounded-lg border overflow-hidden shrink-0"
                  >
                    <div className="border-b">
                      <CarouselSlideArtwork slideIndex={i} />
                    </div>
                    <div className="p-2 text-xs text-slate-800 truncate">
                      {card.text}
                    </div>
                    <div className="border-t py-1.5 text-center text-[11px] font-semibold text-[#008069] bg-white">
                      {card.buttonText}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {mediaType !== "None" &&
                category !== "Authentication" &&
                renderMediaHeaderPreview()}

              <div className="p-3 space-y-1.5">
                {mediaType === "None" &&
                  headerText &&
                  category !== "Authentication" && (
                    <div className="font-bold text-slate-900 text-xs">
                      {headerText}
                    </div>
                  )}

                {category === "Authentication" ? (
                  <div className="text-xs text-slate-800 space-y-1">
                    <div>
                      <strong className="text-slate-900">123456</strong> is your
                      verification code.
                    </div>
                    {addSecurityRecommendation && (
                      <div className="text-[11px] text-slate-600">
                        For your security, do not share this code.
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400">
                      Expires in {otpExpiryMinutes} minutes.
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {renderFormattedPreview(bodyText)}
                  </div>
                )}

                <div className="flex items-end justify-between gap-2 pt-0.5">
                  {footerText ? (
                    <span className="text-[10px] text-slate-400 leading-tight">
                      {footerText}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="text-[10px] text-slate-400 shrink-0">
                    1:48 PM
                  </span>
                </div>
              </div>
            </>
          )}

          {subType === "Flows" && (
            <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] flex items-center justify-center gap-1.5 bg-white">
              <span className="text-[11px]">📋</span>
              <span className="truncate">{flowCtaText || "Open Flow"}</span>
            </div>
          )}

          {buttons.length > 0 && (
            <div className="border-t divide-y bg-white">
              {buttons.map((b) => (
                <div
                  key={b.id}
                  className="py-2 px-3 text-center text-xs font-semibold text-[#008069] flex items-center justify-center gap-1.5"
                >
                  <span className="text-[11px]">{renderButtonIcon(b.type)}</span>
                  <span className="truncate">{b.text ? b.text : "Button"}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const filteredCatalogs = catalogsList.filter((item) => {
    const q = catalogSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="w-full bg-gray-50/50 p-4 lg:p-6 text-xs font-sans space-y-6 min-h-screen">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-4 rounded-2xl border shadow-xs gap-3">
        <div>
          <div className="text-gray-400 font-medium">
            WhatsApp Manager › Templates › Create
          </div>
          <h1 className="text-xl font-bold text-gray-800">
            Create & Edit Message Template
          </h1>
        </div>
        <Link
          href="/dashboard/templates"
          className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold px-4 py-2 rounded-xl border transition"
        >
          📁 Template Library
        </Link>
      </div>

      <div className="flex items-center space-x-3 bg-white p-3 rounded-2xl border shadow-xs">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            step === 1
              ? "bg-emerald-600 text-white shadow-md"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
            1
          </span>
          <span>Set up template</span>
        </button>
        <span className="text-gray-300">➔</span>
        <button
          type="button"
          onClick={() => setStep(2)}
          className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            step === 2
              ? "bg-emerald-600 text-white shadow-md"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
            2
          </span>
          <span>Edit template</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white p-6 rounded-2xl border shadow-xs space-y-6">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-gray-800">
                  Choose Template Category & Sub-type
                </h2>
                <p className="text-gray-500 mt-1">
                  Select the intent and structure of your message template.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {(["Marketing", "Utility", "Authentication"] as const).map(
                  (cat) => {
                    let nextSub = "Default";
                    if (cat === "Utility") nextSub = "None";
                    else if (cat === "Authentication") nextSub = "Zero-tap OTP";

                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setCategory(cat);
                          setPreviewSheetOpen(true);
                          setSubType(nextSub);
                        }}
                        className={`py-3 px-4 rounded-xl text-xs font-bold border transition text-center cursor-pointer ${
                          category === cat
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                            : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                        }`}
                      >
                        {cat === "Marketing" && "📣 "}
                        {cat === "Utility" && "🛠️ "}
                        {cat === "Authentication" && "🔐 "}
                        {cat}
                      </button>
                    );
                  }
                )}
              </div>

              <div className="border rounded-2xl p-4 bg-gray-50/50 space-y-3">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Available Formats for {category}
                </label>

                {category === "Marketing" && (
                  <div className="space-y-2">
                    {[
                      {
                        id: "Default",
                        label: "Default",
                        desc: "Send messages with media and customized buttons to your customers.",
                      },
                      {
                        id: "Catalogue",
                        label: "Catalogue",
                        desc: "Send full storefront catalogue CTA (View catalog). Header is not allowed by Meta.",
                      },
                      {
                        id: "Multi-Product (MPM)",
                        label: "Multi-Product (MPM)",
                        desc: "Highlight selected catalogue products (View items) with a text header.",
                      },
                      {
                        id: "Flows",
                        label: "Flows",
                        desc: "Send messages to capture customer interest, appointments requests or let surveys.",
                      },
                      {
                        id: "Calling permissions request",
                        label: "Calling permissions request",
                        desc: "Ask if user can call them on WhatsApp.",
                      },
                      {
                        id: "Limited Time Offer (LTO)",
                        label: "Limited Time Offer (LTO)",
                        desc: "Send messages with expiration date for high user engagement and conversion.",
                      },
                      {
                        id: "Carousel",
                        label: "Carousel",
                        desc: "Carousel lets you showcase multiple products, services or variable formats in one banner.",
                      },
                    ].map((item) => (
                      <label
                        key={item.id}
                        className={`flex items-start space-x-3 p-3.5 rounded-xl border cursor-pointer transition ${
                          subType === item.id
                            ? "bg-emerald-50/80 border-emerald-400 shadow-xs"
                            : "bg-white hover:bg-gray-100 border-gray-200"
                        }`}
                      >
                        <input
                          type="radio"
                          name="m_subtype"
                          checked={subType === item.id}
                          onChange={() => {
                            setSubType(item.id);
                            if (item.id === "Catalogue") {
                              setHeaderText("");
                              setMediaType("None");
                              setMediaFile(null);
                              setMediaPreviewUrl("");
                            }
                            setPreviewSheetOpen(true);
                          }}
                          className="mt-0.5 accent-emerald-600"
                        />
                        <div>
                          <div className="font-bold text-gray-800">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {item.desc}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}

                {category === "Utility" && (
                  <div className="space-y-2">
                    {[
                      {
                        id: "None",
                        label: "Default Utility",
                        desc: "Send account updates, notifications or transactional alerts.",
                      },
                      {
                        id: "Flows",
                        label: "Flows",
                        desc: "Collect feedback, send reminders or manage requests.",
                      },
                      {
                        id: "Order status",
                        label: "Order status",
                        desc: "Send messages to keep customers updated about the progress of their orders.",
                      },
                      {
                        id: "Order details",
                        label: "Order details",
                        desc: "Send detailed order confirmations and receipts.",
                      },
                    ].map((item) => (
                      <label
                        key={item.id}
                        className={`flex items-start space-x-3 p-3.5 rounded-xl border cursor-pointer transition ${
                          subType === item.id
                            ? "bg-emerald-50/80 border-emerald-400 shadow-xs"
                            : "bg-white hover:bg-gray-100 border-gray-200"
                        }`}
                      >
                        <input
                          type="radio"
                          name="u_subtype"
                          checked={subType === item.id}
                          onChange={() => {
                            setSubType(item.id);
                            setPreviewSheetOpen(true);
                          }}
                          className="mt-0.5 accent-emerald-600"
                        />
                        <div>
                          <div className="font-bold text-gray-800">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {item.desc}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}

                {category === "Authentication" && (
                  <div className="space-y-2">
                    {[
                      {
                        id: "Zero-tap OTP",
                        label: "Zero-tap OTP",
                        desc: "Automatically send and verify OTP codes without manual user interaction.",
                      },
                      {
                        id: "One-tap auto fill",
                        label: "One-tap auto fill",
                        desc: "Allow customers to autofill verification codes with a single tap button.",
                      },
                      {
                        id: "Copy code",
                        label: "Copy code button",
                        desc: "Standard OTP template with a button to copy code directly.",
                      },
                    ].map((item) => (
                      <label
                        key={item.id}
                        className={`flex items-start space-x-3 p-3.5 rounded-xl border cursor-pointer transition ${
                          subType === item.id
                            ? "bg-emerald-50/80 border-emerald-400 shadow-xs"
                            : "bg-white hover:bg-gray-100 border-gray-200"
                        }`}
                      >
                        <input
                          type="radio"
                          name="a_subtype"
                          checked={subType === item.id}
                          onChange={() => {
                            setSubType(item.id);
                            setPreviewSheetOpen(true);
                          }}
                          className="mt-0.5 accent-emerald-600"
                        />
                        <div>
                          <div className="font-bold text-gray-800">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {item.desc}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-4 border-t">
                <Link
                  href="/dashboard/templates"
                  className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200"
                >
                  Go to Template Library
                </Link>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl shadow-md transition cursor-pointer flex items-center space-x-1"
                >
                  <span>Next: Edit Template</span>
                  <span>➔</span>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-gray-50 p-3.5 rounded-xl border">
                <div>
                  <span className="font-bold text-gray-700">Category: </span>
                  <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-[11px]">
                    {category} ({subType})
                  </span>
                </div>
                <label className="flex items-center space-x-2 cursor-pointer text-xs font-semibold text-gray-600">
                  <input
                    type="checkbox"
                    checked={allowCategoryChange}
                    onChange={(e) => setAllowCategoryChange(e.target.checked)}
                    className="accent-emerald-600 rounded"
                  />
                  <span>Allow Category Change</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">
                    TEMPLATE NAME *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. catalog_promo_v1"
                    value={templateName}
                    onChange={(e) =>
                      setTemplateName(
                        e.target.value.toLowerCase().replace(/\s+/g, "_")
                      )
                    }
                    className="w-full border rounded-xl p-2.5 bg-gray-50 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">
                    SELECT LANGUAGE *
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full border rounded-xl p-2.5 bg-gray-50 focus:outline-none font-semibold"
                  >
                    {META_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">
                    ONBOARDED WABA ACCOUNT *
                  </label>
                  <select
                    value={wabaAccount}
                    onChange={(e) => setWabaAccount(e.target.value)}
                    className="w-full border rounded-xl p-2.5 bg-gray-50 font-mono text-gray-800 font-bold"
                  >
                    {loadingWabas ? (
                      <option value="">Loading onboarded numbers...</option>
                    ) : wabaAccounts.length === 0 ? (
                      <option value="">No WABA accounts found</option>
                    ) : (
                      wabaAccounts.map((acc) => (
                        <option key={acc.id} value={acc.wabaId}>
                          {acc.displayPhone} —{" "}
                          {acc.displayName ? acc.displayName : "Account"} (ID:{" "}
                          {acc.wabaId})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {usesCatalogProducts && (
                <div className="border-2 border-emerald-200 rounded-2xl p-4 bg-emerald-50/35 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-gray-800 text-sm">
                        🛍️ Connected Catalogues ({catalogsList.length})
                      </h3>
                      <p className="text-[11px] text-gray-600">
                        Panel mein bane catalogues yahan dikhenge — unke andar
                        add kiye gaye products automatically load ho jayenge.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          fetchConnectedCatalogs(wabaAccount, userId)
                        }
                        className="bg-white hover:bg-gray-100 text-gray-700 border font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer"
                      >
                        {loadingCatalogs ? "Refreshing..." : "🔄 Refresh"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConnectCatalogModalOpen(true)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs shadow-xs cursor-pointer"
                      >
                        + Link Catalogue
                      </button>
                    </div>
                  </div>

                  {loadingCatalogs ? (
                    <div className="bg-white p-3 rounded-xl border text-gray-500 text-xs">
                      Loading connected catalogues...
                    </div>
                  ) : catalogsList.length > 0 ? (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {catalogsList.map((cat) => {
                        const isSelected = selectedCatalogId === cat.id;
                        return (
                          <label
                            key={cat.id}
                            className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                              isSelected
                                ? "bg-white border-emerald-500 ring-1 ring-emerald-500"
                                : "bg-white/80 border-gray-200 hover:bg-white"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="radio"
                                name="panelConnectedCatalog"
                                checked={isSelected}
                                onChange={() => {
                                  setSelectedCatalogId(cat.id);
                                  setSelectedCatalogName(cat.name);
                                  fetchCatalogProducts(
                                    cat.id,
                                    wabaAccount,
                                    userId
                                  );
                                }}
                                className="accent-emerald-600"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-gray-900 text-xs truncate">
                                  {cat.name}
                                </div>
                                <div className="text-[10px] text-gray-500 font-mono truncate">
                                  Catalog ID: {cat.id}
                                  {typeof cat.productCount === "number"
                                    ? ` • ${cat.productCount} products`
                                    : ""}
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                                Selected
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  ) : selectedCatalogId ? (
                    <div className="flex items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-emerald-300">
                      <div className="min-w-0">
                        <div className="font-bold text-emerald-900 text-xs truncate">
                          ✅ {selectedCatalogName}
                        </div>
                        <div className="text-[10px] text-gray-500 font-mono truncate">
                          Catalog ID: {selectedCatalogId}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCatalogId("");
                          setSelectedCatalogName("");
                          setCatalogProducts([]);
                          setSelectedRetailerIds([]);
                        }}
                        className="text-rose-600 font-bold text-[11px] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2.5 rounded-xl text-[11px]">
                      ⚠️ Koi connected catalogue list mein nahi mila.{" "}
                      <strong>Refresh</strong> dabayein ya{" "}
                      <strong>+ Link Catalogue</strong> se jodein.
                    </div>
                  )}

                  {selectedCatalogId && (
                    <div className="bg-white p-3.5 rounded-xl border space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-gray-700 text-xs">
                          📦 Catalogue ke Products ({selectedRetailerIds.length}{" "}
                          selected)
                        </span>
                        {catalogProducts.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedRetailerIds(
                                selectedRetailerIds.length ===
                                  catalogProducts.length
                                  ? []
                                  : catalogProducts
                                      .slice(0, 30)
                                      .map((p) => p.retailerId)
                              )
                            }
                            className="text-emerald-700 font-bold text-[11px] hover:underline cursor-pointer"
                          >
                            {selectedRetailerIds.length ===
                            catalogProducts.length
                              ? "Unselect All"
                              : "Select All"}
                          </button>
                        )}
                      </div>

                      {loadingCatalogProducts ? (
                        <div className="text-[11px] text-gray-500 py-2">
                          Catalogue ke products load ho rahe hain...
                        </div>
                      ) : catalogProducts.length > 0 ? (
                        <div className="max-h-44 overflow-y-auto border rounded-xl divide-y bg-gray-50/50">
                          {catalogProducts.map((item) => {
                            const checked = selectedRetailerIds.includes(
                              item.retailerId
                            );
                            return (
                              <label
                                key={item.id}
                                className="flex items-center justify-between p-2.5 cursor-pointer hover:bg-white"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        if (selectedRetailerIds.length >= 30) {
                                          alert("Maximum 30 products allowed.");
                                          return;
                                        }
                                        setSelectedRetailerIds([
                                          ...selectedRetailerIds,
                                          item.retailerId,
                                        ]);
                                      } else {
                                        setSelectedRetailerIds(
                                          selectedRetailerIds.filter(
                                            (id) => id !== item.retailerId
                                          )
                                        );
                                      }
                                    }}
                                    className="accent-emerald-600"
                                  />
                                  <span className="font-semibold text-gray-800 truncate">
                                    {item.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 ml-2">
                                  {item.price !== undefined && (
                                    <span className="text-[10px] font-bold text-emerald-700">
                                      ₹{item.price}
                                    </span>
                                  )}
                                  <span className="text-[10px] font-mono text-gray-500">
                                    {item.retailerId}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-[11px] text-gray-500 bg-gray-50 p-2.5 rounded-lg border">
                          Is catalogue ke products API se return nahi hue.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {subType === "Flows" && (
                <div className="border-2 border-teal-200 rounded-2xl p-4 bg-teal-50/35 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-gray-800 text-sm">
                        📋 Select Panel Flow for Meta Template
                      </h3>
                      <p className="text-[11px] text-gray-600">
                        Panel mein bane flows yahan fetch hokar aayenge. Flow
                        select karein aur button CTA set karein.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchConnectedFlows(wabaAccount, userId)}
                      className="bg-teal-600 hover:bg-teal-700 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs cursor-pointer"
                    >
                      {loadingFlows ? "Refreshing..." : "🔄 Refresh Flows"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3.5 rounded-xl border">
                    <div>
                      <label className="block font-bold text-gray-600 mb-1">
                        PANEL FLOW *
                      </label>
                      <select
                        value={selectedFlowId}
                        onChange={(e) => {
                          const fId = e.target.value;
                          setSelectedFlowId(fId);
                          const found = flowsList.find(
                            (item) => item.id === fId
                          );
                          setSelectedFlowName(found ? found.name : "");
                        }}
                        className="w-full border rounded-lg p-2 text-xs bg-gray-50 focus:bg-white font-semibold"
                      >
                        {loadingFlows ? (
                          <option value="">Loading flows from panel...</option>
                        ) : flowsList.length === 0 ? (
                          <option value="">
                            No flows found in panel (enter Flow ID on right)
                          </option>
                        ) : (
                          flowsList.map((fl) => (
                            <option key={fl.id} value={fl.id}>
                              {fl.name} ({fl.id})
                              {fl.status ? ` • ${fl.status}` : ""}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-gray-600 mb-1">
                        FLOW CTA BUTTON TEXT *
                      </label>
                      <input
                        type="text"
                        maxLength={25}
                        value={flowCtaText}
                        onChange={(e) => setFlowCtaText(e.target.value)}
                        placeholder="e.g. Open Flow / Book Now"
                        className="w-full border rounded-lg p-2 text-xs bg-gray-50 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3.5 rounded-xl border">
                    <div>
                      <label className="block font-bold text-gray-600 mb-1">
                        MANUAL META FLOW ID (OPTIONAL OVERRIDE)
                      </label>
                      <input
                        type="text"
                        value={manualFlowId}
                        onChange={(e) => setManualFlowId(e.target.value)}
                        placeholder="e.g. 123456789012345"
                        className="w-full border rounded-lg p-2 text-xs font-mono bg-gray-50 focus:bg-white"
                      />
                    </div>

                    <div className="flex flex-col justify-center text-[11px] text-gray-700">
                      {resolvedActiveFlowId ? (
                        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-3 py-2">
                          ✅ Active Flow:{" "}
                          <strong>{selectedFlowName || "Custom Flow"}</strong>{" "}
                          <span className="font-mono text-[10px]">
                            ({resolvedActiveFlowId})
                          </span>
                        </div>
                      ) : (
                        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-3 py-2">
                          ⚠️ Koi flow select nahi hua. Panel se flow choose karein
                          ya Flow ID dalein.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {category === "Authentication" && (
                <div className="border-2 border-emerald-200 rounded-2xl p-4 bg-emerald-50/30 space-y-4">
                  <h3 className="font-bold text-gray-800 text-sm">
                    🔐 Code Delivery Setup
                  </h3>

                  <div className="space-y-2">
                    {[
                      {
                        id: "zero_tap",
                        label: "Zero-tap OTP",
                        desc: "Automatically verifies code without user opening app.",
                      },
                      {
                        id: "one_tap",
                        label: "One-tap auto fill",
                        desc: "User taps one button in WhatsApp to auto fill code in your app.",
                      },
                      {
                        id: "copy_code",
                        label: "Copy code",
                        desc: "Standard copy button to copy verification code.",
                      },
                    ].map((opt) => (
                      <label
                        key={opt.id}
                        className="flex items-center space-x-3 bg-white p-2.5 rounded-xl border cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="codeDelivery"
                          checked={codeDeliveryOption === opt.id}
                          onChange={() => setCodeDeliveryOption(opt.id)}
                          className="accent-emerald-600"
                        />
                        <div>
                          <span className="font-bold text-gray-800">
                            {opt.label}
                          </span>
                          <span className="text-[11px] text-gray-500 ml-2">
                            ({opt.desc})
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="space-y-3 pt-2">
                    <label className="block font-bold text-gray-700">
                      App Setup (Android Package & Signature)
                    </label>
                    {apps.map((app, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3 rounded-xl border relative"
                      >
                        <div>
                          <label className="text-[10px] text-gray-400 font-bold">
                            PACKAGE NAME
                          </label>
                          <input
                            type="text"
                            placeholder="com.example.app"
                            value={app.packageName}
                            onChange={(e) => {
                              const updated = [...apps];
                              updated[idx].packageName = e.target.value;
                              setApps(updated);
                            }}
                            className="w-full border rounded-lg p-2 mt-0.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-gray-400 font-bold">
                            APP SIGNATURE HASH (11 chars)
                          </label>
                          <input
                            type="text"
                            placeholder="11-char hash"
                            value={app.signatureHash}
                            onChange={(e) => {
                              const updated = [...apps];
                              updated[idx].signatureHash = e.target.value;
                              setApps(updated);
                            }}
                            className="w-full border rounded-lg p-2 mt-0.5 text-xs font-mono"
                          />
                        </div>
                        {apps.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveApp(idx)}
                            className="absolute -top-2 -right-2 bg-rose-500 text-white w-5 h-5 rounded-full font-bold text-[10px]"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleAddApp}
                      className="text-emerald-700 font-bold text-xs hover:underline flex items-center space-x-1"
                    >
                      <span>+ Add another app</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-3 rounded-xl border">
                    <div className="flex items-center space-x-3">
                      <label className="font-bold text-gray-700">
                        OTP Code Expiry (Minutes):
                      </label>
                      <input
                        type="number"
                        value={otpExpiryMinutes}
                        onChange={(e) =>
                          setOtpExpiryMinutes(Number(e.target.value))
                        }
                        className="border rounded-lg p-1.5 w-20 text-center font-bold"
                      />
                    </div>
                    <label className="flex items-center space-x-2 cursor-pointer font-semibold text-gray-700">
                      <input
                        type="checkbox"
                        checked={addSecurityRecommendation}
                        onChange={(e) =>
                          setAddSecurityRecommendation(e.target.checked)
                        }
                        className="accent-emerald-600"
                      />
                      <span>Add security recommendation</span>
                    </label>
                  </div>
                </div>
              )}

              {subType === "Carousel" && (
                <div className="border-2 border-indigo-200 rounded-2xl p-4 bg-indigo-50/30 space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-gray-800 text-sm">
                      🎠 Carousel Cards Setup ({carouselCards.length}/10 Cards)
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddCarouselCard}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-xl text-xs shadow-xs cursor-pointer"
                    >
                      + Add Carousel Card
                    </button>
                  </div>

                  <div className="flex space-x-2 overflow-x-auto pb-2">
                    {carouselCards.map((card, idx) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setActiveCarouselIndex(idx)}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs border whitespace-nowrap cursor-pointer ${
                          activeCarouselIndex === idx
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-white text-gray-700"
                        }`}
                      >
                        Card {idx + 1}
                      </button>
                    ))}
                  </div>

                  {carouselCards[activeCarouselIndex] && (
                    <div className="bg-white p-4 rounded-xl border space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-gray-600">
                            CARD MEDIA
                          </label>
                          <select
                            value={carouselCards[activeCarouselIndex].mediaType}
                            onChange={(e) => {
                              const updated = [...carouselCards];
                              updated[activeCarouselIndex].mediaType =
                                e.target.value;
                              setCarouselCards(updated);
                            }}
                            className="w-full border rounded-lg p-2 mt-1"
                          >
                            <option value="Image">Image</option>
                            <option value="Video">Video</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-gray-600">
                            BUTTON TEXT
                          </label>
                          <input
                            type="text"
                            value={carouselCards[activeCarouselIndex].buttonText}
                            onChange={(e) => {
                              const updated = [...carouselCards];
                              updated[activeCarouselIndex].buttonText =
                                e.target.value;
                              setCarouselCards(updated);
                            }}
                            className="w-full border rounded-lg p-2 mt-1"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-gray-600">
                          CARD BODY TEXT
                        </label>
                        <input
                          type="text"
                          value={carouselCards[activeCarouselIndex].text}
                          onChange={(e) => {
                            const updated = [...carouselCards];
                            updated[activeCarouselIndex].text = e.target.value;
                            setCarouselCards(updated);
                          }}
                          className="w-full border rounded-lg p-2 mt-1"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {category !== "Authentication" &&
                subType !== "Carousel" &&
                !usesCatalogProducts && (
                  <div className="space-y-2 border-t pt-4">
                    <label className="block font-bold text-gray-600">
                      MEDIA HEADER • OPTIONAL
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {["None", "Image", "Video", "Document", "Location"].map(
                        (m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              setMediaType(m);
                              setMediaFile(null);
                              setMediaPreviewUrl("");
                              if (m !== "None") {
                                setHeaderText("");
                              }
                            }}
                            className={`py-2 rounded-xl font-bold text-xs border transition cursor-pointer ${
                              mediaType === m
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-gray-50 text-gray-700"
                            }`}
                          >
                            {m}
                          </button>
                        )
                      )}
                    </div>

                    {mediaType === "None" && (
                      <div className="space-y-1 pt-2">
                        <div className="flex justify-between text-xs text-gray-500">
                          <span className="font-bold text-gray-600">
                            HEADER TEXT • OPTIONAL
                          </span>
                          <span>{headerText.length}/60</span>
                        </div>
                        <input
                          type="text"
                          maxLength={60}
                          placeholder="Add an optional header text line..."
                          value={headerText}
                          onChange={(e) => setHeaderText(e.target.value)}
                          className="w-full border rounded-xl p-2.5 bg-gray-50 focus:outline-none"
                        />
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={addVariableToHeader}
                            className="text-blue-600 font-bold hover:underline cursor-pointer"
                          >
                            + Add Variable
                          </button>
                        </div>
                      </div>
                    )}

                    {(mediaType === "Image" ||
                      mediaType === "Video" ||
                      mediaType === "Document") && (
                      <div className="border-2 border-dashed border-emerald-300 rounded-2xl p-4 bg-emerald-50/40 space-y-2.5 mt-3">
                        {!mediaFile ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-gray-800 text-xs">
                                Upload Sample {mediaType} for Meta Template
                                Approval *
                              </div>
                              <div className="text-[11px] text-gray-600 mt-0.5">
                                {mediaType === "Image" &&
                                  "Allowed Types: JPG, JPEG, PNG • Maximum Size: 5 MB"}
                                {mediaType === "Video" &&
                                  "Allowed Types: MP4, 3GP • Maximum Size: 16 MB"}
                                {mediaType === "Document" &&
                                  "Allowed Types: PDF • Maximum Size: 100 MB"}
                              </div>
                            </div>

                            <label className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer shadow-xs text-center inline-block">
                              <span>📤 Choose {mediaType}</span>
                              <input
                                type="file"
                                className="hidden"
                                accept={
                                  mediaType === "Image"
                                    ? ".jpg,.jpeg,.png,image/jpeg,image/png"
                                    : mediaType === "Video"
                                    ? ".mp4,.3gp,video/mp4,video/3gpp"
                                    : ".pdf,application/pdf"
                                }
                                onChange={handleMediaFileChange}
                              />
                            </label>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-emerald-200 text-[11px]">
                            <span className="font-semibold text-emerald-800 truncate">
                              ✅ {mediaType} Header Uploaded: {mediaFile.name} (
                              {(mediaFile.size / (1024 * 1024)).toFixed(2)} MB)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setMediaFile(null);
                                setMediaPreviewUrl("");
                              }}
                              className="text-rose-600 font-bold hover:underline ml-2 cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

              {isCatalogSubType && (
                <div className="border rounded-xl p-3 bg-amber-50/70 border-amber-200 text-[11px] text-amber-900">
                  <strong>Header not supported:</strong> Meta{" "}
                  <span className="font-mono">CATALOG</span> (
                  <code>View catalog</code>) templates do not allow a text or
                  media header. Header is automatically omitted on submit.
                </div>
              )}

              {isMpmSubType && (
                <div className="space-y-1 border-t pt-4">
                  <div className="flex justify-between text-xs text-gray-500">
                    <span className="font-bold text-gray-600">
                      HEADER TEXT • REQUIRED FOR MPM
                    </span>
                    <span>{headerText.length}/60</span>
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="e.g. Enterprise SMS & Voice Plans"
                    value={headerText}
                    onChange={(e) => setHeaderText(e.target.value)}
                    className="w-full border rounded-xl p-2.5 bg-gray-50 focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-2 border-t pt-4">
                <div className="flex justify-between items-center">
                  <label className="block font-bold text-gray-600">
                    MESSAGE BODY *
                  </label>
                  <span className="text-gray-400">{bodyText.length}/1024</span>
                </div>

                <div className="border rounded-2xl bg-gray-50 overflow-hidden focus-within:ring-1 focus-within:ring-emerald-500">
                  <textarea
                    ref={bodyTextareaRef}
                    rows={4}
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    placeholder="Enter message body content..."
                    className="w-full p-3 text-xs bg-transparent focus:outline-none resize-y"
                    required
                  />
                  <div className="flex items-center justify-between border-t bg-white px-3 py-2 text-xs">
                    <div className="flex items-center space-x-2 border-r pr-3">
                      <button
                        type="button"
                        onClick={() => applyFormatting("😊")}
                        className="hover:bg-gray-100 p-1 rounded font-bold"
                        title="Emoji"
                      >
                        😊
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatting("*")}
                        className="hover:bg-gray-100 p-1 rounded font-bold"
                        title="Bold (*text*)"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatting("_")}
                        className="hover:bg-gray-100 p-1 rounded italic font-bold"
                        title="Italic (_text_)"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatting("~")}
                        className="hover:bg-gray-100 p-1 rounded line-through font-bold"
                        title="Strikethrough (~text~)"
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatting("```")}
                        className="hover:bg-gray-100 p-1 rounded font-mono font-bold"
                        title="Monospace (```text```)"
                      >
                        {"</>"}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={addVariableToBody}
                      className="text-blue-600 font-bold hover:underline cursor-pointer"
                    >
                      + Add Variable
                    </button>
                  </div>
                </div>

                {Object.keys(variableSamples).length > 0 && (
                  <div className="bg-emerald-50/50 p-3 rounded-xl border border-emerald-200 space-y-2 mt-2">
                    <label className="block font-bold text-emerald-900 text-[11px]">
                      🏷️ Variable Sample Values (Required for Meta Approval)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Object.keys(variableSamples).map((varKey) => (
                        <div
                          key={varKey}
                          className="flex items-center space-x-2 bg-white p-2 rounded-lg border"
                        >
                          <span className="font-mono font-bold text-emerald-700 text-xs">
                            {"{{" + varKey + "}}"}
                          </span>
                          <input
                            type="text"
                            placeholder={`Sample value for {{${varKey}}}`}
                            value={variableSamples[varKey]}
                            onChange={(e) => {
                              setVariableSamples({
                                ...variableSamples,
                                [varKey]: e.target.value,
                              });
                            }}
                            className="w-full border rounded p-1 text-xs bg-gray-50 focus:bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1 border-t pt-4">
                <div className="flex justify-between text-xs text-gray-500">
                  <span className="font-bold text-gray-600">
                    FOOTER TEXT • OPTIONAL
                  </span>
                  <span>{footerText.length}/60</span>
                </div>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="e.g. Reply STOP to unsubscribe"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="w-full border rounded-xl p-2.5 bg-gray-50 focus:outline-none"
                />
              </div>

              {usesCatalogProducts ? (
                <div className="space-y-2 border-t pt-4">
                  <label className="block font-bold text-gray-600">
                    BUTTON • {isMpmSubType ? "MPM CTA" : "CATALOGUE CTA"}
                  </label>
                  <div className="bg-gray-50 border rounded-xl p-3 space-y-2">
                    <div className="text-[11px] text-gray-600">
                      Only one button is supported for this type of template and
                      the button text is not editable.
                    </div>
                    <div className="flex items-center justify-between bg-white border rounded-lg px-3 py-2">
                      <span className="font-semibold text-gray-800">
                        {isMpmSubType ? "View items" : "View catalog"}
                      </span>
                      <span className="text-[10px] text-gray-400 font-mono">
                        {isMpmSubType ? "10/25" : "12/25"}
                      </span>
                    </div>
                  </div>
                </div>
              ) : subType === "Flows" ? (
                <div className="space-y-2 border-t pt-4">
                  <label className="block font-bold text-gray-600">
                    BUTTON • FLOW CTA
                  </label>
                  <div className="bg-gray-50 border rounded-xl p-3 flex items-center justify-between">
                    <span className="font-semibold text-gray-800">
                      {flowCtaText || "Open Flow"}
                    </span>
                    <span className="text-[10px] font-mono text-gray-500">
                      Flow ID: {resolvedActiveFlowId || "Not selected"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 border-t pt-4 relative">
                  <label className="block font-bold text-gray-600">
                    INTERACTIVE BUTTONS • OPTIONAL
                  </label>

                  <div className="relative inline-block">
                    <button
                      type="button"
                      onClick={() => setShowButtonMenu(!showButtonMenu)}
                      className="bg-emerald-50 text-emerald-700 border border-emerald-300 px-4 py-2 rounded-xl font-bold cursor-pointer hover:bg-emerald-100 flex items-center space-x-1"
                    >
                      <span>+ Add Button</span>
                    </button>

                    {showButtonMenu && (
                      <div className="absolute left-0 mt-2 w-60 bg-white border rounded-2xl shadow-2xl z-30 py-2 divide-y font-medium text-gray-700">
                        {[
                          { type: "Custom", label: "Custom (Quick Reply)" },
                          { type: "Visit website", label: "Visit Website" },
                          {
                            type: "Call Phone Number",
                            label: "Call Phone Number",
                          },
                          { type: "Complete flow", label: "Complete Flow" },
                          { type: "Copy offer code", label: "Copy Offer Code" },
                        ].map((item) => (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => handleAddButton(item.type)}
                            className="w-full text-left px-4 py-2 hover:bg-emerald-50 cursor-pointer text-xs"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {buttons.length > 0 && (
                    <div className="space-y-2 pt-2">
                      {buttons.map((btn, idx) => {
                        let placeholderVal = "OFFER20";
                        if (btn.type === "Visit website") {
                          placeholderVal = "https://example.com";
                        } else if (btn.type === "Call Phone Number") {
                          placeholderVal = "+919876543210";
                        } else if (btn.type === "Complete flow") {
                          placeholderVal = "Flow ID (e.g. 1234567890)";
                        }

                        return (
                          <div
                            key={btn.id}
                            className="flex flex-wrap items-center gap-2 bg-gray-50 p-2.5 rounded-xl border"
                          >
                            <span className="font-bold text-gray-500 w-28">
                              {btn.type}:
                            </span>
                            <input
                              type="text"
                              placeholder="Button Text"
                              value={btn.text}
                              onChange={(e) => {
                                const updated = [...buttons];
                                updated[idx].text = e.target.value;
                                setButtons(updated);
                              }}
                              className="border rounded-lg p-1.5 flex-1 bg-white font-medium"
                            />
                            {btn.type === "Complete flow" &&
                            flowsList.length > 0 ? (
                              <select
                                value={btn.value || selectedFlowId}
                                onChange={(e) => {
                                  const updated = [...buttons];
                                  updated[idx].value = e.target.value;
                                  setButtons(updated);
                                }}
                                className="border rounded-lg p-1.5 flex-1 bg-white font-mono text-xs"
                              >
                                <option value="">Select Panel Flow</option>
                                {flowsList.map((fl) => (
                                  <option key={fl.id} value={fl.id}>
                                    {fl.name} ({fl.id})
                                  </option>
                                ))}
                              </select>
                            ) : (
                              (btn.type === "Visit website" ||
                                btn.type === "Call Phone Number" ||
                                btn.type === "Copy offer code" ||
                                btn.type === "Complete flow") && (
                                <input
                                  type="text"
                                  placeholder={placeholderVal}
                                  value={btn.value ? btn.value : ""}
                                  onChange={(e) => {
                                    const updated = [...buttons];
                                    updated[idx].value = e.target.value;
                                    setButtons(updated);
                                  }}
                                  className="border rounded-lg p-1.5 flex-1 bg-white font-mono"
                                />
                              )
                            )}
                            <button
                              type="button"
                              onClick={() => removeButton(btn.id)}
                              className="text-rose-600 font-bold px-2 py-1 hover:bg-rose-50 rounded-lg cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="border-t pt-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-gray-700 text-xs">
                      Message validity period • Optional
                    </div>
                    <div className="text-[11px] text-gray-500">
                      Set custom validity period for marketing messages before
                      they expire.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={validityPeriodEnabled}
                    onChange={(e) => setValidityPeriodEnabled(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>

                {validityPeriodEnabled && (
                  <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border">
                    <label className="font-bold text-gray-700">
                      Validity Duration (Hours):
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={validityHours}
                      onChange={(e) => setValidityHours(Number(e.target.value))}
                      className="border rounded-lg px-3 py-1.5 w-24 bg-white font-bold text-center"
                    />
                    <span className="text-[11px] text-gray-500">Hours</span>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-6 border-t">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 border rounded-xl font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  ⬅ Back
                </button>
                <button
                  type="button"
                  onClick={handleSubmitForReview}
                  disabled={submitting}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-7 py-2.5 rounded-xl shadow-md cursor-pointer transition disabled:opacity-50"
                >
                  {submitting
                    ? "Submitting to Meta..."
                    : "Submit for Review to Meta 🚀"}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-5">
          <div className="sticky top-6 mx-auto w-full max-w-[395px] rounded-[38px] border-[6px] border-gray-800 bg-white shadow-2xl overflow-hidden">
            <div className="bg-[#006954] text-white px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-medium">
              <span>1:48 PM</span>
              <span className="w-20 h-3.5 bg-black/30 rounded-full" />
              <span>5G •••</span>
            </div>

            <div className="bg-[#008069] text-white px-3.5 py-2.5 flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-sm font-bold">←</span>
                <div className="w-9 h-9 rounded-full bg-white text-[#25D366] flex items-center justify-center shrink-0 shadow-2xs">
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="w-5 h-5"
                    aria-hidden="true"
                  >
                    <path d="M20.52 3.48A11.82 11.82 0 0 0 12.04 0C5.45 0 .09 5.36.09 11.95c0 2.1.55 4.16 1.6 5.97L0 24l6.25-1.64a11.92 11.92 0 0 0 5.79 1.48h.01c6.59 0 11.95-5.36 11.95-11.95 0-3.19-1.24-6.19-3.27-8.41zm-8.47 18.35h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.71.97.99-3.62-.24-.37a9.87 9.87 0 0 1-1.52-5.31c0-5.47 4.45-9.92 9.93-9.92 2.65 0 5.14 1.03 7.01 2.91a9.86 9.86 0 0 1 2.9 7.02c0 5.47-4.45 9.91-9.91 9.91zm5.44-7.43c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.11 3.22 5.11 4.52.71.31 1.27.49 1.7.63.72.23 1.37.2 1.89.12.58-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate leading-tight">
                    {onboardedDisplayName}
                  </div>
                  <div className="text-[11px] text-emerald-100 truncate">
                    {onboardedPhoneNumber
                      ? onboardedPhoneNumber
                      : `${category} • ${subType}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-emerald-50 shrink-0">
                <span>🏪</span>
                <span>⋮</span>
              </div>
            </div>

            <div className="bg-[#e7f3ef] border-b border-emerald-900/10 px-3 py-1.5 flex items-center justify-between text-[10px] text-emerald-950 font-medium">
              <span className="truncate">
                {category} • {subType}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white text-[#008069] font-semibold border border-emerald-200/70 shrink-0">
                {step === 1 ? "Format Preview" : "Live Draft"}
              </span>
            </div>

            <div
              className="min-h-[420px] max-h-[530px] overflow-y-auto p-3.5 space-y-2"
              style={{
                backgroundColor: "#efeae2",
                backgroundImage:
                  "radial-gradient(rgba(0,0,0,0.045) 1px, transparent 0)",
                backgroundSize: "14px 14px",
              }}
            >
              {renderRealisticWhatsAppContent()}
            </div>

            <div className="bg-[#f0f2f5] px-3 py-2.5 flex items-center gap-2 border-t">
              <div className="flex-1 bg-white rounded-full px-3.5 py-2 flex items-center justify-between text-xs text-gray-400 border">
                <div className="flex items-center gap-2 truncate">
                  <span>😊</span>
                  <span className="truncate">Enter your message</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span>📎</span>
                  <span>📷</span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#008069] text-white flex items-center justify-center text-xs shrink-0">
                🎤
              </div>
            </div>
          </div>
        </div>
      </div>

      {connectCatalogModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border shadow-2xl w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Connect a catalogue
                </h3>
                <p className="text-[11px] text-gray-500">
                  Select a linked catalogue or enter your Meta Catalogue ID.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConnectCatalogModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-gray-700">
                SEARCH CONNECTED CATALOGUES
              </label>
              <input
                type="text"
                value={catalogSearchQuery}
                onChange={(e) => setCatalogSearchQuery(e.target.value)}
                placeholder="Search by catalogue name or ID..."
                className="w-full border rounded-xl p-2.5 bg-gray-50 focus:bg-white"
              />

              <div className="max-h-36 overflow-y-auto border rounded-xl divide-y bg-gray-50/50">
                {loadingCatalogs ? (
                  <div className="p-3 text-center text-gray-500">
                    Loading catalogues...
                  </div>
                ) : filteredCatalogs.length === 0 ? (
                  <div className="p-3 text-center text-gray-500">
                    No catalogues returned from API. Enter Catalog ID below.
                  </div>
                ) : (
                  filteredCatalogs.map((cat) => (
                    <label
                      key={cat.id}
                      className={`flex items-center justify-between p-2.5 cursor-pointer ${
                        selectedCatalogId === cat.id
                          ? "bg-emerald-50 text-emerald-900 font-bold"
                          : "hover:bg-gray-100"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="radio"
                          name="catalogSelect"
                          checked={selectedCatalogId === cat.id}
                          onChange={() => {
                            setSelectedCatalogId(cat.id);
                            setSelectedCatalogName(cat.name);
                          }}
                          className="accent-emerald-600"
                        />
                        <span className="truncate">{cat.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-gray-500 shrink-0 ml-2">
                        ID: {cat.id}
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-bold text-gray-600 mb-1">
                  CATALOGUE ID (OPTIONAL OVERRIDE)
                </label>
                <input
                  type="text"
                  value={manualCatalogId}
                  onChange={(e) => setManualCatalogId(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full border rounded-xl p-2 font-mono bg-gray-50 focus:bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-600 mb-1">
                  CATALOGUE LABEL
                </label>
                <input
                  type="text"
                  value={manualCatalogName}
                  onChange={(e) => setManualCatalogName(e.target.value)}
                  placeholder="e.g. Main Store Catalog"
                  className="w-full border rounded-xl p-2 bg-gray-50 focus:bg-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button
                type="button"
                onClick={() => setConnectCatalogModalOpen(false)}
                className="px-4 py-2 rounded-xl border font-bold text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCatalogConnection}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
              >
                Connect catalogue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}