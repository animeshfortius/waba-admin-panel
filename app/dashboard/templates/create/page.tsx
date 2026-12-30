"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import { getAgentPermittedChannels } from "@/lib/agentChannelFilter";

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const HEADING_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

const META_LANGUAGES = [
  { code: "en_US", label: "English (US) - en_US" },
  { code: "en_GB", label: "English (UK) - en_GB" },
  { code: "hi", label: "Hindi - हिन्दी (hi)" },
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
  metaCatalogId: string;
  name: string;
  productCount?: number;
  wabaId?: string;
}

interface WhatsAppFlowItem {
  id: string;
  flowId: string;
  name: string;
  status: string;
  categories?: string[];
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
      <path d="M35 128 C22 86, 56 44, 96 62 C112 70, 114 105, 96 130 Z" fill="#2e7d32" />
      <path d="M68 130 C64 78, 102 42, 138 64 C156 76, 148 112, 124 132 Z" fill="#43a047" />
      <circle cx="115" cy="124" r="22" fill="#e53935" />
      <path d="M115 102 L112 96 M115 102 L119 97" stroke="#2e7d32" strokeWidth="2.5" />
      <circle cx="152" cy="130" r="19" fill="#d32f2f" />
      <path d="M185 134 C178 104, 196 84, 214 94 C228 102, 224 126, 212 136 Z" fill="#fb8c00" />
      <path d="M225 135 C224 102, 246 82, 268 96 C282 106, 276 128, 258 136 Z" fill="#fdd835" />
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
      <rect x="166" y="64" width="112" height="8" rx="4" fill="#d1fae5" opacity="0.7" />
      <rect x="166" y="80" width="126" height="8" rx="4" fill="#d1fae5" opacity="0.5" />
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
        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#043629] text-[9px] font-bold shrink-0">
          Catalog
        </span>
      </div>

      <div className="p-2.5 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {["All Items", "Best Sellers", "New Arrivals"].map((cat, idx) => (
            <span
              key={cat}
              className={`px-2 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${
                idx === 0 ? "bg-[#043629] text-white" : "bg-slate-100 text-slate-600"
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
            <div className="text-[10px] font-bold text-slate-900 truncate">Fresh Daily Combo</div>
            <div className="flex items-center justify-between text-[9px] tabular-nums">
              <span className="font-bold text-emerald-700">₹299</span>
              <span className="text-slate-400">In Stock</span>
            </div>
          </div>

          <div className="border rounded-lg p-1.5 bg-slate-50/70 space-y-1">
            <div className="h-14 rounded overflow-hidden border">
              <CookingFlowArtwork />
            </div>
            <div className="text-[10px] font-bold text-slate-900 truncate">Chef Starter Pack</div>
            <div className="flex items-center justify-between text-[9px] tabular-nums">
              <span className="font-bold text-emerald-700">₹549</span>
              <span className="text-slate-400">In Stock</span>
            </div>
          </div>
        </div>

        <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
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

  const [category, setCategory] = useState<"Marketing" | "Utility" | "Authentication">("Marketing");
  const [subType, setSubType] = useState("Default");

  const [previewSheetOpen, setPreviewSheetOpen] = useState(true);

  const [catalogueFormat, setCatalogueFormat] = useState<
    "catalogue_message" | "multi_product_message"
  >("catalogue_message");
  const [catalogsList, setCatalogsList] = useState<ConnectedCatalog[]>([]);
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [selectedCatalogId, setSelectedCatalogId] = useState("");
  const [selectedCatalogName, setSelectedCatalogName] = useState("");
  const [catalogSearchQuery, setCatalogSearchQuery] = useState("");
  const [manualCatalogId, setManualCatalogId] = useState("");
  const [manualCatalogName, setManualCatalogName] = useState("");
  const [connectCatalogModalOpen, setConnectCatalogModalOpen] = useState(false);
  const [productSectionTitle, setProductSectionTitle] = useState("Featured Products");
  const [productRetailerIds, setProductRetailerIds] = useState("SKU_101, SKU_102");

  const [flowsList, setFlowsList] = useState<WhatsAppFlowItem[]>([]);
  const [loadingFlows, setLoadingFlows] = useState(false);
  const [selectedFlowId, setSelectedFlowId] = useState("");
  const [selectedFlowName, setSelectedFlowName] = useState("");
  const [flowCtaText, setFlowCtaText] = useState("Sign up");
  const [flowScreenId, setFlowScreenId] = useState("");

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
  const [bodyText, setBodyText] = useState("Hello {{1}}, thank you for connecting with us!");
  const [footerText, setFooterText] = useState("");

  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const selectedFlowIdRef = useRef("");
  const selectedCatalogIdRef = useRef("");

  useEffect(() => {
    selectedFlowIdRef.current = selectedFlowId;
  }, [selectedFlowId]);

  useEffect(() => {
    selectedCatalogIdRef.current = selectedCatalogId;
  }, [selectedCatalogId]);

  const [variableSamples, setVariableSamples] = useState<{ [key: string]: string }>({
    "1": "Customer",
  });

  const [buttons, setButtons] = useState<
    { id: string; type: string; text: string; value?: string; flowId?: string }[]
  >([]);
  const [showButtonMenu, setShowButtonMenu] = useState(false);

  const [codeDeliveryOption, setCodeDeliveryOption] = useState("zero_tap");
  const [apps, setApps] = useState<{ packageName: string; signatureHash: string }[]>([
    { packageName: "com.example.myapp", signatureHash: "12345678901" },
  ]);
  const [otpExpiryMinutes, setOtpExpiryMinutes] = useState(10);
  const [addSecurityRecommendation, setAddSecurityRecommendation] = useState(true);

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

  const isCatalogueTemplate = category === "Marketing" && subType === "Catalogue";
  const showCatalogueHeader =
    isCatalogueTemplate && catalogueFormat === "multi_product_message";

  const publishedFlows = useMemo(
    () => flowsList.filter((f) => String(f.status || "").toUpperCase() === "PUBLISHED"),
    [flowsList]
  );

  const hasFlowButton = useMemo(() => buttons.some((b) => b.type === "Complete flow"), [buttons]);

  const needsFlowSelection =
    (category === "Marketing" || category === "Utility") &&
    (subType === "Flows" || hasFlowButton);

  useEffect(() => {
    const matches = bodyText.match(/\{\{(\d+)\}\}/g);
    if (matches) {
      setVariableSamples((prev) => {
        const vars: { [key: string]: string } = {};
        matches.forEach((m) => {
          const num = m.replace(/[{}]/g, "");
          vars[num] = prev[num] ? prev[num] : `Sample ${num}`; }); return vars; }); } else { setVariableSamples({}); } }, [bodyText]);  useEffect(() => { return () => { if (mediaPreviewUrl) { URL.revokeObjectURL(mediaPreviewUrl); } }; }, [mediaPreviewUrl]);  const fetchWabaAccounts = async (uid: string) => { try { const url = uid ? `/api/templates?userId=${uid}` : `/api/templates`;
      const res = await fetch(url, { cache: "no-store", credentials: "include" });
      const data = await res.json();
      if (data.success && Array.isArray(data.wabaAccounts)) {
        const permitted = getAgentPermittedChannels(data.wabaAccounts);
        setWabaAccounts(permitted);
        if (permitted.length > 0) {
          setWabaAccount(permitted[0].wabaId);
        } else {
          setWabaAccount("");
        }
      }
    } catch (err) {
      console.error("Error fetching WABA accounts:", err);
    }
  };

  const fetchConnectedCatalogs = useCallback(
    async (activeWabaId: string) => {
      setLoadingCatalogs(true);
      try {
        const query = new URLSearchParams();
        if (userId) query.set("userId", userId);
        if (activeWabaId) query.set("wabaId", activeWabaId);

        let rawCatalogs: any[] = [];
        const res = await fetch(`/api/catalogs/sync?${query.toString()}`, { cache: "no-store", credentials: "include", }); if (res.ok) { const data = await res.json(); if (Array.isArray(data?.catalogs)) { rawCatalogs = data.catalogs; } } if (rawCatalogs.length === 0) { const fallbackRes = await fetch(`/api/catalogs?${query.toString()}`, {
            cache: "no-store",
            credentials: "include",
          });
          if (fallbackRes.ok) {
            const fbData = await fallbackRes.json();
            if (Array.isArray(fbData?.catalogs)) rawCatalogs = fbData.catalogs;
            else if (Array.isArray(fbData?.data)) rawCatalogs = fbData.data;
          }
        }

        const normalized: ConnectedCatalog[] = rawCatalogs.map((c: any, idx: number) => {
          const metaCatId = String(
            c.metaCatalogId || c.meta_catalog_id || c.catalogId || c.catalog_id || c.id || idx + 1
          ).trim();
          const resolvedName = String(
            c.name || c.title || c.catalogName || `Catalog #${idx + 1}` ).trim(); const resolvedCount = typeof c.productCount === "number" ? c.productCount : typeof c.product_count === "number" ? c.product_count : Array.isArray(c.items) ? c.items.length : undefined; return { id: String(c.id \vert{}\vert{} metaCatId), metaCatalogId: metaCatId, name: resolvedName, productCount: resolvedCount, wabaId: String(c.wabaId \vert{}\vert{} c.waba_id \vert{}\vert{} activeWabaId \vert{}\vert{} ""), }; });  setCatalogsList(normalized); if (normalized.length > 0) { const currentSelected = selectedCatalogIdRef.current; const stillExists = normalized.some((item) => item.metaCatalogId === currentSelected); if (!currentSelected \vert{}\vert{} !stillExists) { setSelectedCatalogId(normalized[0].metaCatalogId); setSelectedCatalogName(normalized[0].name); } } } catch (err) { console.error("Error fetching connected catalogs:", err); setCatalogsList([]); } finally { setLoadingCatalogs(false); } }, [userId] );  const fetchPublishedFlows = useCallback( async (activeWabaId: string) => { if (!activeWabaId) { setFlowsList([]); setSelectedFlowId(""); setSelectedFlowName(""); return; }  setLoadingFlows(true); try { const query = new URLSearchParams({ wabaId: activeWabaId, publishedOnly: "true" }); if (userId) query.set("userId", userId);  let res = await fetch(`/api/flows?${query.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });

        if (res.status === 404) {
          res = await fetch(`/api/automation/flows?${query.toString()}`, { cache: "no-store", credentials: "include", }); } if (!res.ok) { setFlowsList([]); return; } const data = await res.json(); const rawFlows: any[] = Array.isArray(data?.flows) ? data.flows : Array.isArray(data?.data) ? data.data : []; const normalized: WhatsAppFlowItem[] = rawFlows.map((f: any, idx: number) => ({ id: String(f.id \vert{}\vert{} f.flowId \vert{}\vert{} f.flow_id \vert{}\vert{} idx + 1), flowId: String(f.flowId \vert{}\vert{} f.flow_id \vert{}\vert{} f.metaFlowId \vert{}\vert{} f.id \vert{}\vert{} "").trim(), name: String(f.name \vert{}\vert{} f.title \vert{}\vert{} `Flow #${idx + 1}`).trim(),
          status: String(f.status || "").toUpperCase(),
          categories: Array.isArray(f.categories) ? f.categories : [],
          wabaId: String(f.wabaId || f.waba_id || activeWabaId),
        }));

        setFlowsList(normalized);

        const publishedOnly = normalized.filter((f) => f.status === "PUBLISHED");
        if (publishedOnly.length > 0) {
          const currentFlowId = selectedFlowIdRef.current;
          const currentValid = publishedOnly.some((f) => f.flowId === currentFlowId);
          if (!currentFlowId || !currentValid) {
            setSelectedFlowId(publishedOnly[0].flowId);
            setSelectedFlowName(publishedOnly[0].name);
            setButtons((prev) =>
              prev.map((b) =>
                b.type === "Complete flow"
                  ? { ...b, value: publishedOnly[0].flowId, flowId: publishedOnly[0].flowId }
                  : b
              )
            );
          }
        } else {
          setSelectedFlowId("");
          setSelectedFlowName("");
        }
      } catch (err) {
        console.error("Error fetching WhatsApp flows:", err);
        setFlowsList([]);
        setSelectedFlowId("");
        setSelectedFlowName("");
      } finally {
        setLoadingFlows(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    const initUserAndWabas = async () => {
      setLoadingWabas(true);
      const storedUserId = localStorage.getItem("userId");
      let activeUserId = storedUserId ? storedUserId : "";

      if (!activeUserId) {
        try {
          const meRes = await fetch("/api/admin/me");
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
    if (category === "Marketing" && subType === "Catalogue") {
      fetchConnectedCatalogs(wabaAccount);
    }
  }, [category, subType, wabaAccount, fetchConnectedCatalogs]);

  useEffect(() => {
    if (needsFlowSelection) {
      fetchPublishedFlows(wabaAccount);
    }
  }, [needsFlowSelection, wabaAccount, fetchPublishedFlows]);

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
        bodyText.substring(0, start) + wrapper + selectedText + wrapper + bodyText.substring(end);
      setBodyText(updatedText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + wrapper.length, end + wrapper.length);
      }, 0);
    } else {
      const updatedText =
        bodyText.substring(0, start) + wrapper + "text" + wrapper + bodyText.substring(end);
      setBodyText(updatedText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + wrapper.length, start + wrapper.length + 4);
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
      value: type === "Complete flow" ? selectedFlowId : "",
      flowId: type === "Complete flow" ? selectedFlowId : undefined,
    };
    setButtons([...buttons, newBtn]);
    setShowButtonMenu(false);
    if (type === "Complete flow") {
      fetchPublishedFlows(wabaAccount);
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
    if (carouselCards.length >= 10) return alert("Maximum 10 Carousel cards allowed");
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
    const file = e.target.files && e.target.files[0] ? e.target.files[0] : null;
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
      const finalId = typedId ? typedId : typedName.toLowerCase().replace(/\s+/g, "_");
      const finalName = typedName ? typedName : `Catalog (${finalId})`;
      setSelectedCatalogId(finalId);
      setSelectedCatalogName(finalName);
      setConnectCatalogModalOpen(false);
      return;
    }

    if (selectedCatalogId) {
      const found = catalogsList.find(
        (c) => c.metaCatalogId === selectedCatalogId || c.id === selectedCatalogId
      );
      setSelectedCatalogId(found?.metaCatalogId || selectedCatalogId);
      setSelectedCatalogName(
        found && found.name ? found.name : `Catalog (${selectedCatalogId})`
      );
      setConnectCatalogModalOpen(false);
      return;
    }

    alert("Please select an available catalog or enter a Catalog ID / Name.");
  };

  const handleSubmitForReview = async () => {
    if (!templateName.trim()) {
      alert("Please enter template name");
      return;
    }
    if (!wabaAccount) {
      alert("Please select an onboarded WABA account");
      return;
    }

    if (isCatalogueTemplate && !selectedCatalogId) {
      alert("Please connect a Meta Catalog before submitting a Catalogue template.");
      return;
    }

    if (needsFlowSelection) {
      const isValidPublished = publishedFlows.some((f) => f.flowId === selectedFlowId);
      if (!selectedFlowId || !isValidPublished) {
        alert("Please select a PUBLISHED WhatsApp Flow for this template.");
        return;
      }
    }

    if (
      mediaType !== "None" &&
      mediaType !== "Location" &&
      mediaType !== "" &&
      !mediaFile
    ) {
      if (mediaType === "Image" || mediaType === "Video" || mediaType === "Document") {
        alert(`❌ Please upload a sample ${mediaType} file for Meta template approval!`);
        return;
      }
    }

    const selectedAccountObj = wabaAccounts.find((acc) => acc.wabaId === wabaAccount);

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

    const effectiveHeaderText = isCatalogueTemplate && !showCatalogueHeader ? "" : headerText;

    let finalHeaderType = "NONE";
    if (
      !isCatalogueTemplate &&
      (mediaType === "Image" || mediaType === "Video" || mediaType === "Document")
    ) {
      finalHeaderType = mediaType.toUpperCase();
    } else if (effectiveHeaderText && effectiveHeaderText.trim() !== "") {
      finalHeaderType = "TEXT";
    }

    formData.append("headerType", finalHeaderType);
    formData.append("headerText", finalHeaderType === "TEXT" ? effectiveHeaderText : "");
    formData.append("bodyText", bodyText);
    formData.append("footerText", footerText ? footerText : "");
    formData.append(
      "variableSamples",
      JSON.stringify(Object.values(variableSamples))
    );

    if (isCatalogueTemplate) {
      formData.append(
        "catalogueConfig",
        JSON.stringify({
          format: catalogueFormat,
          catalogId: selectedCatalogId,
          catalogName: selectedCatalogName,
          productSectionTitle,
          productRetailerIds: productRetailerIds
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean),
        })
      );
      formData.append(
        "buttons",
        JSON.stringify([{ type: "CATALOG", text: "View catalog", value: "" }])
      );
    } else if ((category === "Marketing" || category === "Utility") && subType === "Flows") {
      formData.append(
        "flowConfig",
        JSON.stringify({
          flowId: selectedFlowId,
          flowName: selectedFlowName,
          ...(flowScreenId.trim() ? { screenId: flowScreenId.trim() } : {}),
          ctaText: flowCtaText.trim() || "Sign up",
        })
      );
      formData.append(
        "buttons",
        JSON.stringify([
          {
            type: "FLOW",
            text: flowCtaText.trim() || "Sign up",
            value: selectedFlowId,
            flowId: selectedFlowId,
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
              value: mappedType === "FLOW" ? selectedFlowId : b.value || "",
              flowId: mappedType === "FLOW" ? selectedFlowId : undefined,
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
      mediaFile &&
      (mediaType === "Image" || mediaType === "Video" || mediaType === "Document")
    ) {
      formData.append("mediaFile", mediaFile);
    }

    try {
      const res = await fetch("/api/templates/manage", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.success) {
        alert("✅ WhatsApp Template submitted successfully to Meta! Status: PENDING ⏳");
        window.location.href = "/dashboard/templates";
      } else {
        const errMsg = data && data.error ? data.error : "Failed to submit template";
        alert("❌ Meta API Error: " + errMsg);
      }
    } catch (err) {
      console.error("Error submitting template:", err);
      alert("Network error while submitting template to Meta.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedAccount = wabaAccounts.find((acc) => acc.wabaId === wabaAccount);

  let onboardedDisplayName = "WhatsApp Business";
  if (selectedAccount) {
    if (selectedAccount.displayName) onboardedDisplayName = selectedAccount.displayName;
    else if (selectedAccount.businessName) onboardedDisplayName = selectedAccount.businessName;
    else if (selectedAccount.name) onboardedDisplayName = selectedAccount.name;
  }

  let onboardedPhoneNumber = "";
  if (selectedAccount) {
    if (selectedAccount.displayPhone) onboardedPhoneNumber = selectedAccount.displayPhone;
    else if (selectedAccount.phoneNumber) onboardedPhoneNumber = selectedAccount.phoneNumber;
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
              {mediaFile ? mediaFile.name : `${onboardedDisplayName}_Brochure.pdf`}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums">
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
        <div className="h-32 bg-gradient-to-br from-teal-900 to-[#043629] flex flex-col items-center justify-center text-white border-b gap-1 px-3 text-center">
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
              <strong className="font-bold text-slate-900">123456</strong> is your verification code.
              {addSecurityRecommendation && (
                <div className="text-[11px] text-slate-700 mt-1">
                  For your security, do not share this code.
                </div>
              )}
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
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
      if (subType === "Catalogue") {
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
                  Join our upcoming session with {onboardedDisplayName}! Sign up today to reserve your
                  spot.
                </div>
                <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
              </div>
              <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
                {flowCtaText || "Sign up"}
              </div>
            </div>

            {previewSheetOpen && (
              <div className="bg-white rounded-xl border border-emerald-200 shadow-md p-3 space-y-2 text-slate-800">
                <div className="flex items-center justify-between border-b pb-1.5">
                  <span className="text-[11px] font-bold text-slate-900">
                    {selectedFlowName || flowCtaText || "Sign up"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewSheetOpen(false)}
                    className="text-[10px] text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[10px] text-slate-500 border rounded-lg px-2.5 py-1.5 bg-slate-50">
                    First Name
                  </div>
                  <div className="text-[10px] text-slate-500 border rounded-lg px-2.5 py-1.5 bg-slate-50">
                    Last Name
                  </div>
                  <div className="text-[10px] text-slate-500 border rounded-lg px-2.5 py-1.5 bg-slate-50">
                    Email Address
                  </div>
                </div>
                <div className="w-full py-1.5 rounded-lg bg-[#008069] text-white text-[11px] font-semibold text-center">
                  Done
                </div>
              </div>
            )}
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
                <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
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
                <div className="font-bold text-slate-900">Limited Time Offer</div>
                <div>Offer ends in XXX • Code: SAVE10</div>
              </div>
            </div>
            <div className="p-3 space-y-1">
              <div className="text-xs text-slate-800 leading-relaxed">
                Hey there! Grab your special discount before the offer expires.
              </div>
              <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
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
              <div className="text-[10px] text-slate-400 text-right mt-0.5 tabular-nums">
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
                  <div className="p-2.5 text-[11px] text-slate-800 line-clamp-2">{card.text}</div>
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
              Hey there! Check out our latest updates and fresh offers available now.
            </div>
            <div className="text-xs text-slate-800 leading-relaxed">
              Use code <strong className="text-slate-900">SAVE10</strong> to claim your special
              benefit.
            </div>
            <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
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
            <div className="text-xs font-bold text-slate-900">Status: Order Processing</div>
            <div className="text-xs text-slate-700 leading-relaxed">
              We&apos;ve received your update for order{" "}
              <strong className="text-slate-900">#ORD-2048</strong>. You&apos;ll receive a
              notification on the next step.
            </div>
            <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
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
            <div className="flex items-center justify-between text-xs font-bold text-slate-900 pt-0.5 tabular-nums">
              <span>Total</span>
              <span>₹499.00</span>
            </div>
            <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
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
                Your feedback helps us improve. Please share your thoughts on your recent interaction.
              </div>
              <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
            </div>
            <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white">
              {flowCtaText || "Share feedback"}
            </div>
          </div>

          {previewSheetOpen && (
            <div className="bg-white rounded-xl border border-emerald-200 shadow-md p-3 space-y-2 text-slate-800">
              <div className="flex items-center justify-between border-b pb-1.5">
                <span className="text-[11px] font-bold text-slate-900">
                  {selectedFlowName || flowCtaText || "Share feedback"}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewSheetOpen(false)}
                  className="text-[10px] text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="text-[11px] font-semibold text-slate-800">
                Would you recommend us to a friend?
              </div>
              <div className="space-y-1 text-[11px] text-slate-700">
                <div className="p-1.5 rounded-lg bg-slate-50 border">○ Yes</div>
                <div className="p-1.5 rounded-lg bg-slate-50 border">○ No</div>
              </div>
              <div className="text-[10px] text-slate-400 border rounded-lg px-2 py-1.5 bg-slate-50">
                Leave a comment (Optional)
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="bg-white rounded-xl shadow-xs border border-black/5 overflow-hidden text-slate-800">
        <div className="p-3 space-y-1.5">
          <div className="text-xs text-slate-800 leading-relaxed">
            Hello! Here is a timely utility update regarding your account or request.
          </div>
          <div className="text-[10px] text-slate-400 text-right tabular-nums">1:48 PM</div>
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

    if (isCatalogueTemplate) {
      const skuCount = productRetailerIds.split(",").filter(Boolean).length;
      const sectionLabel = productSectionTitle ? productSectionTitle : "Selected Products";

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
              <div className="text-[10px] text-slate-500 truncate tabular-nums">
                {catalogueFormat === "multi_product_message"
                  ? `${sectionLabel} • ${skuCount} items`
                  : "Full catalogue on WhatsApp"}
              </div>
            </div>
          </div>

          <div className="p-3 space-y-1.5">
            {showCatalogueHeader && headerText && (
              <div className="font-bold text-slate-900 text-xs">{headerText}</div>
            )}
            <div className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
              {renderFormattedPreview(bodyText)}
            </div>
            <div className="flex items-end justify-between gap-2 pt-0.5 tabular-nums">
              {footerText ? (
                <span className="text-[10px] text-slate-400 leading-tight">{footerText}</span>
              ) : (
                <span />
              )}
              <span className="text-[10px] text-slate-400 shrink-0">1:48 PM</span>
            </div>
          </div>

          <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white flex items-center justify-center gap-1.5">
            <span>🛒</span>
            <span>View catalog</span>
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
                    <div className="p-2 text-xs text-slate-800 truncate">{card.text}</div>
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
                {mediaType === "None" && headerText && category !== "Authentication" && (
                  <div className="font-bold text-slate-900 text-xs">{headerText}</div>
                )}

                {category === "Authentication" ? (
                  <div className="text-xs text-slate-800 space-y-1">
                    <div>
                      <strong className="text-slate-900">123456</strong> is your verification
                      code.
                    </div>
                    {addSecurityRecommendation && (
                      <div className="text-[11px] text-slate-600">
                        For your security, do not share this code.
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      Expires in {otpExpiryMinutes} minutes.
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {renderFormattedPreview(bodyText)}
                  </div>
                )}

                <div className="flex items-end justify-between gap-2 pt-0.5 tabular-nums">
                  {footerText ? (
                    <span className="text-[10px] text-slate-400 leading-tight">{footerText}</span>
                  ) : (
                    <span />
                  )}
                  <span className="text-[10px] text-slate-400 shrink-0">1:48 PM</span>
                </div>
              </div>
            </>
          )}

          {(category === "Marketing" || category === "Utility") && subType === "Flows" ? (
            <div className="border-t py-2 px-3 text-center text-xs font-semibold text-[#008069] bg-white flex items-center justify-center gap-1.5">
              <span>📋</span>
              <span>{flowCtaText || "Sign up"}</span>
            </div>
          ) : (
            buttons.length > 0 && (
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
            )
          )}
        </div>
      </div>
    );
  };

  const filteredCatalogs = catalogsList.filter((item) => {
    const q = catalogSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.metaCatalogId.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="w-full bg-[#f3f7f5] p-4 lg:p-6 text-xs text-slate-900 space-y-5 min-h-screen"
      style={HEADING_FONT}
    >
      {/* Header */}
      <div
        className={`${CARD_CLASS} flex flex-col md:flex-row justify-between items-start md:items-center px-5 py-4 gap-3 relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="text-[11px] text-slate-500 font-medium">
            WhatsApp Manager › Templates › Create
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Create &amp; Edit Message Template
          </h1>
        </div>
        <Link
          href="/dashboard/templates"
          className="bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] font-bold px-4 py-2 rounded-xl border border-slate-200 transition"
        >
          📚 Template Library
        </Link>
      </div>

      {/* Stepper */}
      <div className={`${CARD_CLASS} flex items-center gap-3 p-3`}>
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            step === 1
              ? "bg-[#043629] text-white shadow-xs"
              : "bg-[#f3f7f5] text-slate-700 hover:bg-emerald-50"
          }`}
        >
          <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
            1
          </span>
          <span>Set up template</span>
        </button>
        <span className="text-slate-300">➜</span>
        <button
          type="button"
          onClick={() => setStep(2)}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            step === 2
              ? "bg-[#043629] text-white shadow-xs"
              : "bg-[#f3f7f5] text-slate-700 hover:bg-emerald-50"
          }`}
        >
          <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
            2
          </span>
          <span>Edit template</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={`${CARD_CLASS} xl:col-span-7 p-6 space-y-6`}>
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-black text-slate-950">
                  Choose Template Category &amp; Sub-type
                </h2>
                <p className="text-slate-500 mt-1">
                  Select the intent and structure of your message template.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {(["Marketing", "Utility", "Authentication"] as const).map((cat) => {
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
                      className={`py-3 px-4 rounded-xl text-xs font-extrabold border transition text-center cursor-pointer ${
                        category === cat
                          ? "bg-[#043629] text-white border-[#043629] shadow-xs"
                          : "bg-[#f3f7f5] text-slate-700 border-slate-200 hover:bg-emerald-50"
                      }`}
                    >
                      {cat === "Marketing" && "📣 "}
                      {cat === "Utility" && "🛠️ "}
                      {cat === "Authentication" && "🔐 "}
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="border border-slate-200 rounded-2xl p-4 bg-[#f3f7f5]/60 space-y-3">
                <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider">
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
                        desc: "Send messages with product catalog by connecting your products catalogue.",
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
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                          subType === item.id
                            ? "bg-emerald-50/90 border-emerald-400 shadow-xs"
                            : "bg-white hover:bg-[#f3f7f5] border-slate-200"
                        }`}
                      >
                        <input
                          type="radio"
                          name="m_subtype"
                          checked={subType === item.id}
                          onChange={() => {
                            setSubType(item.id);
                            setPreviewSheetOpen(true);
                          }}
                          className="mt-0.5 accent-[#043629]"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{item.label}</div>
                          <div className="text-[11px] text-slate-500">{item.desc}</div>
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
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                          subType === item.id
                            ? "bg-emerald-50/90 border-emerald-400 shadow-xs"
                            : "bg-white hover:bg-[#f3f7f5] border-slate-200"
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
                          className="mt-0.5 accent-[#043629]"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{item.label}</div>
                          <div className="text-[11px] text-slate-500">{item.desc}</div>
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
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                          subType === item.id
                            ? "bg-emerald-50/90 border-emerald-400 shadow-xs"
                            : "bg-white hover:bg-[#f3f7f5] border-slate-200"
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
                          className="mt-0.5 accent-[#043629]"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{item.label}</div>
                          <div className="text-[11px] text-slate-500">{item.desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                <Link
                  href="/dashboard/templates"
                  className="px-4 py-2.5 bg-[#f3f7f5] text-[#043629] border border-slate-200 rounded-xl font-bold hover:bg-emerald-50 transition"
                >
                  Go to Template Library
                </Link>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1"
                >
                  <span>Next: Edit Template</span>
                  <span>➜</span>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-2 bg-[#f3f7f5] p-3.5 rounded-xl border border-slate-200">
                <div>
                  <span className="font-bold text-slate-700">Category: </span>
                  <span className="bg-emerald-100 text-[#043629] font-bold px-2 py-0.5 rounded text-[11px]">
                    {category} ({subType})
                  </span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-600">
                  <input
                    type="checkbox"
                    checked={allowCategoryChange}
                    onChange={(e) => setAllowCategoryChange(e.target.checked)}
                    className="accent-[#043629] rounded"
                  />
                  <span>Allow Category Change</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1">
                    TEMPLATE NAME *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. catalog_promo_v1"
                    value={templateName}
                    onChange={(e) =>
                      setTemplateName(e.target.value.toLowerCase().replace(/\s+/g, "_"))
                    }
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1">
                    SELECT LANGUAGE *
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold"
                  >
                    {META_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1">
                    ONBOARDED WABA ACCOUNT *
                  </label>
                  <select
                    value={wabaAccount}
                    onChange={(e) => {
                      setWabaAccount(e.target.value);
                      setSelectedCatalogId("");
                      setSelectedCatalogName("");
                      setSelectedFlowId("");
                      setSelectedFlowName("");
                    }}
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-mono text-slate-800 font-bold"
                  >
                    {loadingWabas ? (
                      <option value="">Loading onboarded numbers...</option>
                    ) : wabaAccounts.length === 0 ? (
                      <option value="">No WABA accounts found</option>
                    ) : (
                      wabaAccounts.map((acc) => (
                        <option key={acc.id} value={acc.wabaId}>
                          {acc.displayPhone} — {acc.displayName ? acc.displayName : "Account"} (ID:{" "}
                          {acc.wabaId})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {isCatalogueTemplate && (
                <div className="border-2 border-emerald-200 rounded-2xl p-4 bg-emerald-50/40 space-y-4">
                  <div className="space-y-2">
                    <h3 className="font-bold text-slate-900 text-sm">🛒 Catalogue format</h3>
                    <p className="text-[11px] text-slate-600">
                      Choose the message format that best fits your needs.
                    </p>

                    <div className="space-y-2 pt-1">
                      <label className="flex items-start gap-3 bg-white p-3 rounded-xl border border-slate-200 cursor-pointer">
                        <input
                          type="radio"
                          name="catalogueFormat"
                          checked={catalogueFormat === "catalogue_message"}
                          onChange={() => {
                            setCatalogueFormat("catalogue_message");
                            setHeaderText("");
                          }}
                          className="mt-0.5 accent-[#043629]"
                        />
                        <div>
                          <div className="font-bold text-slate-900">Catalogue message</div>
                          <div className="text-[11px] text-slate-500">
                            Include your entire catalogue to give your users a comprehensive view of
                            all of your products.
                          </div>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 bg-white p-3 rounded-xl border border-slate-200 cursor-pointer">
                        <input
                          type="radio"
                          name="catalogueFormat"
                          checked={catalogueFormat === "multi_product_message"}
                          onChange={() => setCatalogueFormat("multi_product_message")}
                          className="mt-0.5 accent-[#043629]"
                        />
                        <div>
                          <div className="font-bold text-slate-900">Multi-product message</div>
                          <div className="text-[11px] text-slate-500">
                            Include up to 30 items from your catalogue. Useful for showcasing a
                            specific collection or product category.
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>

                  {catalogueFormat === "multi_product_message" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                      <div>
                        <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                          SECTION TITLE
                        </label>
                        <input
                          type="text"
                          value={productSectionTitle}
                          onChange={(e) => setProductSectionTitle(e.target.value)}
                          placeholder="e.g. Featured Products"
                          className="w-full border border-slate-200 rounded-lg p-2 text-xs bg-[#f3f7f5] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                          PRODUCT RETAILER / SKU IDS (UP TO 30)
                        </label>
                        <input
                          type="text"
                          value={productRetailerIds}
                          onChange={(e) => setProductRetailerIds(e.target.value)}
                          placeholder="SKU_101, SKU_102, SKU_103"
                          className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono bg-[#f3f7f5] focus:bg-white"
                        />
                      </div>
                    </div>
                  )}

                  <div className="border-t border-emerald-200/70 pt-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-slate-900 text-xs">Catalogue setup</h4>
                        <p className="text-[11px] text-slate-600">
                          Connecting a catalogue will allow customers to view your message and send
                          carts containing your products and services via WhatsApp.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setConnectCatalogModalOpen(true);
                          fetchConnectedCatalogs(wabaAccount);
                        }}
                        className="bg-[#043629] hover:bg-[#064e3b] text-white font-bold px-4 py-2 rounded-xl text-xs shadow-xs cursor-pointer shrink-0 transition"
                      >
                        + Connect catalogue
                      </button>
                    </div>

                    {selectedCatalogId ? (
                      <div className="flex items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-emerald-300">
                        <div className="min-w-0">
                          <div className="font-bold text-[#043629] text-xs truncate">
                            ✅ Connected: {selectedCatalogName}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono truncate">
                            Catalog ID: {selectedCatalogId}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCatalogId("");
                            setSelectedCatalogName("");
                          }}
                          className="text-rose-600 font-bold text-[11px] hover:underline cursor-pointer"
                        >
                          Disconnect
                        </button>
                      </div>
                    ) : (
                      <div className="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 rounded-xl text-[11px]">
                        ⚠️ No catalogue connected yet. Click <strong>Connect catalogue</strong> to
                        link your catalog.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {needsFlowSelection && (
                <div className="border-2 border-emerald-200 rounded-2xl p-4 bg-emerald-50/40 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">
                        Use Existing Published Flow *
                      </h3>
                      <p className="text-[11px] text-slate-600">
                        Only <strong>PUBLISHED</strong> flows for the selected WABA can be attached
                        to {category} templates.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchPublishedFlows(wabaAccount)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#043629] font-bold text-[11px] hover:bg-[#f3f7f5] cursor-pointer shrink-0"
                    >
                      ↻ Refresh Flows
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                        SELECT PUBLISHED FLOW *
                      </label>
                      <select
                        value={selectedFlowId}
                        onChange={(e) => {
                          const flowId = e.target.value;
                          const chosen = publishedFlows.find((f) => f.flowId === flowId);
                          setSelectedFlowId(flowId);
                          setSelectedFlowName(chosen?.name || "");
                          setButtons((prev) =>
                            prev.map((b) =>
                              b.type === "Complete flow" ? { ...b, value: flowId, flowId } : b
                            )
                          );
                        }}
                        className="w-full border border-slate-200 rounded-xl p-2.5 bg-white font-semibold text-slate-800"
                      >
                        {loadingFlows ? (
                          <option value="">Loading published flows...</option>
                        ) : publishedFlows.length === 0 ? (
                          <option value="">No PUBLISHED flows found for this WABA</option>
                        ) : (
                          publishedFlows.map((flow) => (
                            <option key={flow.id} value={flow.flowId}>
                              {flow.name} (ID: {flow.flowId}) — PUBLISHED
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                        FLOW BUTTON CTA TEXT *
                      </label>
                      <input
                        type="text"
                        maxLength={25}
                        value={flowCtaText}
                        onChange={(e) => {
                          const text = e.target.value;
                          setFlowCtaText(text);
                          setButtons((prev) =>
                            prev.map((b) => (b.type === "Complete flow" ? { ...b, text } : b))
                          );
                        }}
                        placeholder="e.g. Sign up / Share feedback"
                        className="w-full border border-slate-200 rounded-xl p-2.5 bg-white"
                      />
                    </div>
                  </div>

                  {!loadingFlows && publishedFlows.length === 0 && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 rounded-xl text-[11px]">
                      ⚠️ Koi <strong>PUBLISHED</strong> flow nahi mila. Draft flows hide hain — pehle
                      Flow Manager mein flow publish karo.
                    </div>
                  )}
                </div>
              )}

              {category === "Authentication" && (
                <div className="border-2 border-emerald-200 rounded-2xl p-4 bg-emerald-50/35 space-y-4">
                  <h3 className="font-bold text-slate-900 text-sm">🔐 Code Delivery Setup</h3>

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
                        className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="codeDelivery"
                          checked={codeDeliveryOption === opt.id}
                          onChange={() => setCodeDeliveryOption(opt.id)}
                          className="accent-[#043629]"
                        />
                        <div>
                          <span className="font-bold text-slate-900">{opt.label}</span>
                          <span className="text-[11px] text-slate-500 ml-2">({opt.desc})</span>
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="space-y-3 pt-2">
                    <label className="block font-bold text-slate-700">
                      App Setup (Android Package &amp; Signature)
                    </label>
                    {apps.map((app, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3 rounded-xl border border-slate-200 relative"
                      >
                        <div>
                          <label className="text-[10px] text-slate-400 font-bold">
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
                            className="w-full border border-slate-200 rounded-lg p-2 mt-0.5 text-xs font-mono bg-[#f3f7f5]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 font-bold">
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
                            className="w-full border border-slate-200 rounded-lg p-2 mt-0.5 text-xs font-mono bg-[#f3f7f5]"
                          />
                        </div>
                        {apps.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveApp(idx)}
                            className="absolute -top-2 -right-2 bg-rose-500 text-white w-5 h-5 rounded-full font-bold text-[10px] cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleAddApp}
                      className="text-emerald-700 font-bold text-xs hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>+ Add another app</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-3 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-3">
                      <label className="font-bold text-slate-700">OTP Code Expiry (Minutes):</label>
                      <input
                        type="number"
                        value={otpExpiryMinutes}
                        onChange={(e) => setOtpExpiryMinutes(Number(e.target.value))}
                        className="border border-slate-200 rounded-lg p-1.5 w-20 text-center font-bold bg-[#f3f7f5] tabular-nums"
                      />
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={addSecurityRecommendation}
                        onChange={(e) => setAddSecurityRecommendation(e.target.checked)}
                        className="accent-[#043629]"
                      />
                      <span>Add security recommendation</span>
                    </label>
                  </div>
                </div>
              )}

              {subType === "Carousel" && (
                <div className="border-2 border-indigo-200 rounded-2xl p-4 bg-indigo-50/35 space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-slate-900 text-sm tabular-nums">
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

                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {carouselCards.map((card, idx) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setActiveCarouselIndex(idx)}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs border whitespace-nowrap cursor-pointer ${
                          activeCarouselIndex === idx
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        Card {idx + 1}
                      </button>
                    ))}
                  </div>

                  {carouselCards[activeCarouselIndex] && (
                    <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase">
                            CARD MEDIA
                          </label>
                          <select
                            value={carouselCards[activeCarouselIndex].mediaType}
                            onChange={(e) => {
                              const updated = [...carouselCards];
                              updated[activeCarouselIndex].mediaType = e.target.value;
                              setCarouselCards(updated);
                            }}
                            className="w-full border border-slate-200 rounded-lg p-2 mt-1 bg-[#f3f7f5]"
                          >
                            <option value="Image">Image</option>
                            <option value="Video">Video</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase">
                            BUTTON TEXT
                          </label>
                          <input
                            type="text"
                            value={carouselCards[activeCarouselIndex].buttonText}
                            onChange={(e) => {
                              const updated = [...carouselCards];
                              updated[activeCarouselIndex].buttonText = e.target.value;
                              setCarouselCards(updated);
                            }}
                            className="w-full border border-slate-200 rounded-lg p-2 mt-1 bg-[#f3f7f5]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase">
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
                          className="w-full border border-slate-200 rounded-lg p-2 mt-1 bg-[#f3f7f5]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {category !== "Authentication" &&
                subType !== "Carousel" &&
                !isCatalogueTemplate && (
                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider">
                      MEDIA HEADER • OPTIONAL
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {["None", "Image", "Video", "Document", "Location"].map((m) => (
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
                              ? "bg-[#043629] text-white border-[#043629]"
                              : "bg-[#f3f7f5] text-slate-700 border-slate-200 hover:bg-emerald-50"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>

                    {mediaType === "None" && (
                      <div className="space-y-1 pt-2">
                        <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                          <span className="text-[10px] font-black text-[#043629] uppercase">
                            HEADER TEXT • OPTIONAL
                          </span>
                          <span>{headerText.length}/60</span>
                        </div>
                        <input
                          type="text"
                          placeholder="Add an optional header text line..."
                          value={headerText}
                          onChange={(e) => setHeaderText(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none"
                        />
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={addVariableToHeader}
                            className="text-emerald-700 font-bold hover:underline cursor-pointer"
                          >
                            + Add Variable
                          </button>
                        </div>
                      </div>
                    )}

                    {(mediaType === "Image" || mediaType === "Video" || mediaType === "Document") && (
                      <div className="border-2 border-dashed border-emerald-300 rounded-2xl p-4 bg-emerald-50/40 space-y-2.5 mt-3">
                        {!mediaFile ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-900 text-xs">
                                Upload Sample {mediaType} for Meta Template Approval *
                              </div>
                              <div className="text-[11px] text-slate-600 mt-0.5">
                                {mediaType === "Image" &&
                                  "Allowed Types: JPG, JPEG, PNG • Maximum Size: 5 MB"}
                                {mediaType === "Video" &&
                                  "Allowed Types: MP4, 3GP • Maximum Size: 16 MB"}
                                {mediaType === "Document" &&
                                  "Allowed Types: PDF • Maximum Size: 100 MB"}
                              </div>
                            </div>

                            <label className="bg-[#043629] hover:bg-[#064e3b] text-white font-bold px-4 py-2 rounded-xl cursor-pointer shadow-xs text-center inline-block transition">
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
                            <span className="font-semibold text-[#043629] truncate tabular-nums">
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

              {showCatalogueHeader && (
                <div className="space-y-1 border-t border-slate-100 pt-4">
                  <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                    <span className="text-[10px] font-black text-[#043629] uppercase">
                      HEADER • OPTIONAL
                    </span>
                    <span>{headerText.length}/60</span>
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Add a short line of text to the header of your message"
                    value={headerText}
                    onChange={(e) => setHeaderText(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-2 border-t border-slate-100 pt-4">
                <div className="flex justify-between items-center tabular-nums">
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider">
                    MESSAGE BODY *
                  </label>
                  <span className="text-slate-400">{bodyText.length}/1024</span>
                </div>

                <div className="border border-slate-200 rounded-2xl bg-[#f3f7f5] overflow-hidden focus-within:ring-1 focus-within:ring-emerald-600 focus-within:bg-white transition">
                  <textarea
                    ref={bodyTextareaRef}
                    rows={4}
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    placeholder="Enter message body content..."
                    className="w-full p-3 text-xs bg-transparent focus:outline-none resize-y"
                    required
                  />
                  <div className="flex items-center justify-between border-t border-slate-200 bg-white px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 border-r border-slate-200 pr-3">
                      <button
                        type="button"
                        onClick={() => applyFormatting("😊")}
                        className="hover:bg-[#f3f7f5] p-1 rounded font-bold cursor-pointer"
                        title="Emoji"
                      >
                        😊
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatting("*")}
                        className="hover:bg-[#f3f7f5] p-1 rounded font-bold cursor-pointer"
                        title="Bold (*text*)"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatting("_")}
                        className="hover:bg-[#f3f7f5] p-1 rounded italic font-bold cursor-pointer"
                        title="Italic (_text_)"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatting("~")}
                        className="hover:bg-[#f3f7f5] p-1 rounded line-through font-bold cursor-pointer"
                        title="Strikethrough (~text~)"
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatting("```")}
                        className="hover:bg-[#f3f7f5] p-1 rounded font-mono font-bold cursor-pointer"
                        title="Monospace (```text```)"
                      >
                        {"</>"}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={addVariableToBody}
                      className="text-emerald-700 font-bold hover:underline cursor-pointer"
                    >
                      + Add Variable
                    </button>
                  </div>
                </div>

                {Object.keys(variableSamples).length > 0 && (
                  <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-200 space-y-2 mt-2">
                    <label className="block font-bold text-[#043629] text-[11px]">
                      🏷️ Variable Sample Values (Required for Meta Approval)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Object.keys(variableSamples).map((varKey) => (
                        <div
                          key={varKey}
                          className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200"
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
                            className="w-full border border-slate-200 rounded p-1 text-xs bg-[#f3f7f5] focus:bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1 border-t border-slate-100 pt-4">
                <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                  <span className="text-[10px] font-black text-[#043629] uppercase">
                    FOOTER TEXT • OPTIONAL
                  </span>
                  <span>{footerText.length}/60</span>
                </div>
                <input
                  type="text"
                  placeholder="e.g. Reply STOP to unsubscribe"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none"
                />
              </div>

              {isCatalogueTemplate ? (
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider">
                    BUTTON • CATALOGUE CTA
                  </label>
                  <div className="bg-[#f3f7f5] border border-slate-200 rounded-xl p-3 space-y-2">
                    <div className="text-[11px] text-slate-600">
                      Only one button is supported for this type of template and the button text is
                      not editable.
                    </div>
                    <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-3 py-2">
                      <span className="font-semibold text-slate-900">View catalog</span>
                      <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                        12/25
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 border-t border-slate-100 pt-4 relative">
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider">
                    INTERACTIVE BUTTONS • OPTIONAL
                  </label>

                  <div className="relative inline-block">
                    <button
                      type="button"
                      onClick={() => setShowButtonMenu(!showButtonMenu)}
                      className="bg-emerald-50 text-[#043629] border border-emerald-300 px-4 py-2 rounded-xl font-bold cursor-pointer hover:bg-emerald-100 flex items-center gap-1 transition"
                    >
                      <span>+ Add Button</span>
                    </button>

                    {showButtonMenu && (
                      <div
                        className={`${CARD_CLASS} absolute left-0 mt-2 w-60 z-30 py-2 divide-y divide-slate-100 font-medium text-slate-700 shadow-xl`}
                      >
                        {[
                          { type: "Custom", label: "Custom (Quick Reply)" },
                          { type: "Visit website", label: "Visit Website" },
                          { type: "Call Phone Number", label: "Call Phone Number" },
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
                          placeholderVal = "[https://example.com](https://example.com)";
                        } else if (btn.type === "Call Phone Number") {
                          placeholderVal = "+919876543210";
                        }

                        return (
                          <div
                            key={btn.id}
                            className="flex flex-wrap items-center gap-2 bg-[#f3f7f5] p-2.5 rounded-xl border border-slate-200"
                          >
                            <span className="font-bold text-slate-600 w-28">{btn.type}:</span>
                            <input
                              type="text"
                              placeholder="Button Text"
                              value={btn.text}
                              onChange={(e) => {
                                const updated = [...buttons];
                                updated[idx].text = e.target.value;
                                setButtons(updated);
                              }}
                              className="border border-slate-200 rounded-lg p-1.5 flex-1 bg-white font-medium"
                            />
                            {btn.type === "Complete flow" ? (
                              <select
                                value={btn.flowId || selectedFlowId}
                                onChange={(e) => {
                                  const fid = e.target.value;
                                  const chosen = publishedFlows.find((f) => f.flowId === fid);
                                  setSelectedFlowId(fid);
                                  setSelectedFlowName(chosen?.name || "");
                                  const updated = [...buttons];
                                  updated[idx].flowId = fid;
                                  updated[idx].value = fid;
                                  setButtons(updated);
                                }}
                                className="border border-slate-200 rounded-lg p-1.5 flex-1 bg-white font-mono text-xs"
                              >
                                <option value="">Select PUBLISHED flow...</option>
                                {publishedFlows.map((f) => (
                                  <option key={f.id} value={f.flowId}>
                                    {f.name} ({f.flowId})
                                  </option>
                                ))}
                              </select>
                            ) : (
                              (btn.type === "Visit website" ||
                                btn.type === "Call Phone Number" ||
                                btn.type === "Copy offer code") && (
                                <input
                                  type="text"
                                  placeholder={placeholderVal}
                                  value={btn.value ? btn.value : ""}
                                  onChange={(e) => {
                                    const updated = [...buttons];
                                    updated[idx].value = e.target.value;
                                    setButtons(updated);
                                  }}
                                  className="border border-slate-200 rounded-lg p-1.5 flex-1 bg-white font-mono"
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

              <div className="border-t border-slate-100 pt-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-800 text-xs">
                      Message validity period • Optional
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Set custom validity period for marketing messages before they expire.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={validityPeriodEnabled}
                    onChange={(e) => setValidityPeriodEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#043629] cursor-pointer"
                  />
                </div>

                {validityPeriodEnabled && (
                  <div className="flex items-center gap-3 bg-[#f3f7f5] p-3 rounded-xl border border-slate-200">
                    <label className="font-bold text-slate-700">Validity Duration (Hours):</label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={validityHours}
                      onChange={(e) => setValidityHours(Number(e.target.value))}
                      className="border border-slate-200 rounded-lg px-3 py-1.5 w-24 bg-white font-bold text-center tabular-nums"
                    />
                    <span className="text-[11px] text-slate-500">Hours</span>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-6 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 border border-slate-200 bg-[#f3f7f5] rounded-xl font-bold text-[#043629] hover:bg-emerald-50 cursor-pointer transition"
                >
                  ⬅ Back
                </button>
                <button
                  type="button"
                  onClick={handleSubmitForReview}
                  disabled={submitting}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-7 py-2.5 rounded-xl shadow-xs cursor-pointer transition disabled:opacity-50"
                >
                  {submitting ? "Submitting to Meta..." : "Submit for Review to Meta 🚀"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Phone Preview */}
        <div className="xl:col-span-5">
          <div className="sticky top-6 mx-auto w-full max-w-[395px] rounded-[38px] border-[6px] border-slate-900 bg-white shadow-2xl overflow-hidden">
            <div className="bg-[#043629] text-white px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-medium tabular-nums">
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
                  <div className="text-[11px] text-emerald-100 truncate tabular-nums">
                    {onboardedPhoneNumber
                      ? onboardedPhoneNumber
                      : `${category} • ${subType}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-emerald-50 shrink-0">
                <span>📞</span>
                <span>⋮</span>
              </div>
            </div>

            <div className="bg-[#e7f3ef] border-b border-emerald-900/10 px-3 py-1.5 flex items-center justify-between text-[10px] text-[#043629] font-semibold">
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

            <div className="bg-[#f0f2f5] px-3 py-2.5 flex items-center gap-2 border-t border-slate-200">
              <div className="flex-1 bg-white rounded-full px-3.5 py-2 flex items-center justify-between text-xs text-slate-400 border border-slate-200">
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

      {/* Connect Catalogue Modal */}
      {connectCatalogModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div
            className={`${CARD_CLASS} w-full max-w-md p-5 space-y-4 text-xs shadow-2xl relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black text-slate-950">Connect a catalogue</h3>
                <p className="text-[11px] text-slate-500">
                  Select a linked catalogue or enter your Meta Catalogue ID.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConnectCatalogModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-[10px] font-black text-[#043629] uppercase">
                SEARCH CONNECTED CATALOGUES
              </label>
              <input
                type="text"
                value={catalogSearchQuery}
                onChange={(e) => setCatalogSearchQuery(e.target.value)}
                placeholder="Search by catalogue name or ID..."
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white"
              />

              <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-[#f3f7f5]/50">
                {loadingCatalogs ? (
                  <div className="p-3 text-center text-slate-500">Loading catalogues...</div>
                ) : filteredCatalogs.length === 0 ? (
                  <div className="p-3 text-center text-slate-500">
                    No catalogues returned from API. Enter Catalog ID below.
                  </div>
                ) : (
                  filteredCatalogs.map((cat) => (
                    <label
                      key={cat.id}
                      className={`flex items-center justify-between p-2.5 cursor-pointer ${
                        selectedCatalogId === cat.metaCatalogId
                          ? "bg-emerald-50 text-[#043629] font-bold"
                          : "hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="radio"
                          name="catalogSelect"
                          checked={selectedCatalogId === cat.metaCatalogId}
                          onChange={() => {
                            setSelectedCatalogId(cat.metaCatalogId);
                            setSelectedCatalogName(cat.name);
                          }}
                          className="accent-[#043629]"
                        />
                        <span className="truncate">{cat.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0 ml-2">
                        ID: {cat.metaCatalogId}
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  CATALOGUE ID (OPTIONAL OVERRIDE)
                </label>
                <input
                  type="text"
                  value={manualCatalogId}
                  onChange={(e) => setManualCatalogId(e.target.value)}
                  placeholder="e.g. 1629743938903161"
                  className="w-full border border-slate-200 rounded-xl p-2 font-mono bg-[#f3f7f5] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-[#043629] uppercase mb-1">
                  CATALOGUE LABEL
                </label>
                <input
                  type="text"
                  value={manualCatalogName}
                  onChange={(e) => setManualCatalogName(e.target.value)}
                  placeholder="e.g. Main Store Catalog"
                  className="w-full border border-slate-200 rounded-xl p-2 bg-[#f3f7f5] focus:bg-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConnectCatalogModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-[#f3f7f5] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCatalogConnection}
                className="px-4 py-2 rounded-xl bg-[#043629] hover:bg-[#064e3b] text-white font-bold cursor-pointer transition"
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