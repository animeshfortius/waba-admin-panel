"use client";

import { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
import { getAgentPermittedChannels } from "@/lib/agentChannelFilter";

interface CatalogItemOption {
  id: string;
  retailerId: string;
  title: string;
  price?: number;
  currency?: string;
  availability?: string | null;
}

interface CatalogRecordOption {
  id: string;
  wabaId: string;
  metaCatalogId: string;
  name: string;
  items: CatalogItemOption[];
}

interface FlowOption {
  id: string;
  flowId?: string;
  metaFlowId?: string;
  name: string;
  status?: string;
}

interface MpmSectionDraft {
  title: string;
  productRetailerIds: string[];
}

function normalizePhone(rawVal: any): string {
  if (rawVal === null || rawVal === undefined) return "";
  let digits = String(rawVal).trim().replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return "";
}

function extractTemplateFlowMeta(tpl: any): {
  flowId: string;
  navigateScreen: string;
} {
  if (!tpl) return { flowId: "", navigateScreen: "" };

  const buttons = Array.isArray(tpl.buttons) ? tpl.buttons : [];
  const components = Array.isArray(tpl.components) ? tpl.components : [];
  const compButtons = components.flatMap((c: any) =>
    c?.type === "BUTTONS" && Array.isArray(c?.buttons) ? c.buttons : []
  );

  const allButtons = [...buttons, ...compButtons];
  const flowBtn = allButtons.find((b: any) =>
    ["FLOW", "COMPLETE FLOW"].includes(
      String(b?.type || b?.sub_type || "").toUpperCase()
    )
  );

  const flowId = String(
    flowBtn?.flow_id ||
      flowBtn?.flowId ||
      flowBtn?.flow_action_payload?.flow_id ||
      tpl?.flowId ||
      ""
  ).trim();

  const navigateScreen = String(
    flowBtn?.navigate_screen ||
      flowBtn?.flow_action_payload?.screen ||
      tpl?.flowScreenId ||
      ""
  ).trim();

  return { flowId, navigateScreen };
}

function detectTemplateCommerceKind(
  tpl: any,
  uiTemplateType: string
): "FLOW" | "CATALOG" | "MPM" | "STANDARD" {
  const uiNorm = String(uiTemplateType || "").toUpperCase();
  if (uiNorm === "MPM" || uiNorm === "MULTI_PRODUCT") return "MPM";
  if (uiNorm === "CATALOGUE" || uiNorm === "CATALOG") return "CATALOG";
  if (uiNorm === "FLOW" || uiNorm === "FLOWS") return "FLOW";

  const rawBlob = JSON.stringify({
    type: tpl?.templateType || tpl?.type || "",
    category: tpl?.category || "",
    components: tpl?.components || tpl?.buttons || [],
  }).toUpperCase();

  if (
    rawBlob.includes("MPM") ||
    rawBlob.includes("MULTI_PRODUCT") ||
    rawBlob.includes("PRODUCT_LIST")
  ) {
    return "MPM";
  }
  if (
    rawBlob.includes("CATALOG") ||
    rawBlob.includes("CATALOGUE") ||
    rawBlob.includes("SPM") ||
    rawBlob.includes("SINGLE_PRODUCT")
  ) {
    return "CATALOG";
  }
  if (rawBlob.includes('"TYPE":"FLOW"') || rawBlob.includes("FLOW_ID")) {
    return "FLOW";
  }
  return "STANDARD";
}

function parseSpreadsheetRows(rows: any[][], uploadType: string) {
  if (!rows || rows.length === 0) {
    return { ok: false as const, error: "Uploaded file is empty." };
  }

  const nonEmptyRows = rows.filter(
    (r) => Array.isArray(r) && r.some((c) => String(c ?? "").trim() !== "")
  );
  if (nonEmptyRows.length === 0) {
    return { ok: false as const, error: "No data rows found in file." };
  }

  const firstRow = nonEmptyRows[0].map((c) => String(c ?? "").trim());
  const hasHeader = firstRow.some((cell) =>
    /(phone|mobile|number|contact|wa|whatsapp|name|var\d*|col)/i.test(cell)
  );

  const headers = hasHeader
    ? firstRow.map((h, idx) => h || `Col_${idx + 1}`)
    : firstRow.map((_, idx) => `Col_${idx + 1}`);

  const dataRows = hasHeader ? nonEmptyRows.slice(1) : nonEmptyRows;

  const activeColIndices: number[] = [];
  headers.forEach((_, idx) => {
    const hasValues = dataRows.some(
      (r) => String(r[idx] ?? "").trim() !== ""
    );
    if (hasValues || (hasHeader && firstRow[idx])) {
      activeColIndices.push(idx);
    }
  });

  if (uploadType === "Single Number Column" && activeColIndices.length > 1) {
    return {
      ok: false as const,
      error:
        "File must have only 'number' column when 'Single Number Column' is selected.",
    };
  }

  const phoneColIdx = headers.findIndex((h) =>
    /^(phone|mobile|number|contact|whatsapp|wa)$/i.test(h.trim())
  );
  const fallbackPhoneColIdx =
    phoneColIdx >= 0
      ? phoneColIdx
      : headers.findIndex((h) =>
          /(phone|mobile|number|contact|whatsapp|wa)/i.test(h)
        );

  const targetColIdx = fallbackPhoneColIdx >= 0 ? fallbackPhoneColIdx : 0;

  const numbers: string[] = [];
  const rowObjects: Record<string, string>[] = [];

  for (const r of dataRows) {
    let phone = "";
    if (uploadType === "Single Number Column") {
      phone = normalizePhone(r[targetColIdx]);
    } else {
      phone = normalizePhone(r[targetColIdx]);
      if (!phone) {
        for (const cell of r) {
          const candidate = normalizePhone(cell);
          if (candidate) {
            phone = candidate;
            break;
          }
        }
      }
    }

    if (phone) {
      numbers.push(phone);
      const rowObj: Record<string, string> = { _phone: phone };
      headers.forEach((col, idx) => {
        rowObj[col] =
          r[idx] !== undefined && r[idx] !== null ? String(r[idx]).trim() : "";
      });
      rowObjects.push(rowObj);
    }
  }

  return {
    ok: true as const,
    numbers,
    columns: headers,
    rowObjects,
    totalRows: dataRows.length,
  };
}

function CampaignsContent() {
  const searchParams = useSearchParams();
  const [userId, setUserId] = useState("");
  const [step, setStep] = useState(1);
  const [sending, setSending] = useState(false);

  // Campaign Details
  const [campaignName, setCampaignName] = useState("");
  const [wabaAccounts, setWabaAccounts] = useState<any[]>([]);
  const [allTemplates, setAllTemplates] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState("");

  // Catalog & MPM State
  const [catalogs, setCatalogs] = useState<CatalogRecordOption[]>([]);
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [selectedMetaCatalogId, setSelectedMetaCatalogId] = useState("");
  const [selectedRetailerId, setSelectedRetailerId] = useState("");
  const [mpmSections, setMpmSections] = useState<MpmSectionDraft[]>([
    { title: "Featured Plans", productRetailerIds: [] },
  ]);

  // WhatsApp Flows State
  const [publishedFlows, setPublishedFlows] = useState<FlowOption[]>([]);
  const [loadingFlows, setLoadingFlows] = useState(false);
  const [selectedFlowId, setSelectedFlowId] = useState("");
  const [flowToken, setFlowToken] = useState("");
  const [flowScreenId, setFlowScreenId] = useState("");

  // User Pricing Rates State
  const [userRates, setUserRates] = useState({
    marketing: 0.135,
    utility: 0.1,
    authentication: 0.08,
    service: 0.09,
  });

  // Audience & Numbers Processing
  const [numbersInput, setNumbersInput] = useState("");
  const [fileProcessed, setFileProcessed] = useState(false);
  const [selectedSourceChips, setSelectedSourceChips] = useState<string[]>([]);
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [removeBlacklist, setRemoveBlacklist] = useState(true);
  const [customBlacklist, setCustomBlacklist] = useState<string[]>([
    "910000000000",
    "0000000000",
  ]);

  // Warning Toast & Modal State
  const [warningMessage, setWarningMessage] = useState("");
  const [showDynamicNotAllowedModal, setShowDynamicNotAllowedModal] =
    useState(false);

  // Group Contacts Modal State
  const [showGroupsModal, setShowGroupsModal] = useState(false);
  const [groupsList, setGroupsList] = useState<any[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [addingGroupContacts, setAddingGroupContacts] = useState(false);

  // File Upload Modal State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadType, setUploadType] = useState("Single Number Column");
  const [uploadedUploadType, setUploadedUploadType] = useState<string>("");
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [uploadedColumns, setUploadedColumns] = useState<string[]>([]);
  const [uploadedRows, setUploadedRows] = useState<Record<string, string>[]>([]);
  const [pendingFileData, setPendingFileData] = useState<{
    fileName: string;
    fullFileName: string;
    numbers: string[];
    columns: string[];
    rowObjects: Record<string, string>[];
    totalRows: number;
    duplicatesCount: number;
    unsubscribedCount: number;
  } | null>(null);

  // Schedule Options State
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");

  // Template Selection States
  const [selectedCategory, setSelectedCategory] = useState("");
  const [templateType, setTemplateType] = useState("All");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  // Header Media State
  const [headerMediaUrl, setHeaderMediaUrl] = useState("");
  const [overrideFileName, setOverrideFileName] = useState("");
  const [uploadingHeaderMedia, setUploadingHeaderMedia] = useState(false);

  // Dynamic Variable Mapping States
  const [variableMappings, setVariableMappings] = useState<{
    [key: string]: { type: string; value: string };
  }>({});

  const cardBase =
    "bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };
  const inputBase =
    "w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600";

  const showWarning = (msg: string) => {
    setWarningMessage(msg);
    setTimeout(() => {
      setWarningMessage((prev) => (prev === msg ? "" : prev));
    }, 5000);
  };

  const activeAccount = useMemo(() => {
    return (
      wabaAccounts.find(
        (a) =>
          a.phoneNumberId === selectedChannel ||
          a.wabaId === selectedChannel ||
          a.id === selectedChannel
      ) || null
    );
  }, [wabaAccounts, selectedChannel]);

  const resolvedWabaIdForCatalog = useMemo(() => {
    return String(activeAccount?.wabaId || selectedChannel || "").trim();
  }, [activeAccount, selectedChannel]);

  const loadCatalogOptions = useCallback(async (wabaIdToFetch: string) => {
    if (!wabaIdToFetch) {
      setCatalogs([]);
      return;
    }
    setLoadingCatalogs(true);
    try {
      const cleanWaba = String(wabaIdToFetch).replace(/^WABA_/i, "").trim();
      const res = await fetch(
        `/api/catalogs/sync?wabaId=${encodeURIComponent(cleanWaba)}`,
        { cache: "no-store", credentials: "include" }
      );
      if (!res.ok) {
        setCatalogs([]);
        return;
      }
      const data = await res.json();
      if (data?.success && Array.isArray(data.catalogs)) {
        setCatalogs(data.catalogs);
        if (data.catalogs.length > 0) {
          setSelectedMetaCatalogId((prev) =>
            prev &&
            data.catalogs.some(
              (c: CatalogRecordOption) => c.metaCatalogId === prev
            )
              ? prev
              : data.catalogs[0].metaCatalogId
          );
        }
      } else {
        setCatalogs([]);
      }
    } catch {
      setCatalogs([]);
    } finally {
      setLoadingCatalogs(false);
    }
  }, []);

  const loadPublishedFlows = useCallback(async (wabaIdToFetch: string) => {
    if (!wabaIdToFetch) {
      setPublishedFlows([]);
      return;
    }
    setLoadingFlows(true);
    try {
      const cleanWaba = String(wabaIdToFetch).replace(/^WABA_/i, "").trim();
      const qs = `wabaId=${encodeURIComponent(cleanWaba)}&publishedOnly=true`;

      let res = await fetch(`/api/flows?${qs}`, {
        cache: "no-store",
        credentials: "include",
      });
      if (res.status === 404) {
        res = await fetch(`/api/automation/flows?${qs}`, {
          cache: "no-store",
          credentials: "include",
        });
      }
      if (!res.ok) {
        setPublishedFlows([]);
        return;
      }
      const data = await res.json().catch(() => ({}));
      const rawFlows = Array.isArray(data?.flows)
        ? data.flows
        : Array.isArray(data?.data)
          ? data.data
          : [];
      const onlyPublished = rawFlows.filter((f: any) =>
        ["PUBLISHED", "ACTIVE"].includes(String(f?.status || "").toUpperCase())
      );
      setPublishedFlows(onlyPublished);
      if (onlyPublished.length > 0) {
        const firstId = String(
          onlyPublished[0].metaFlowId ||
            onlyPublished[0].flowId ||
            onlyPublished[0].id ||
            ""
        ).trim();
        setSelectedFlowId((prev) => prev || firstId);
      }
    } catch {
      setPublishedFlows([]);
    } finally {
      setLoadingFlows(false);
    }
  }, []);

  useEffect(() => {
    if (resolvedWabaIdForCatalog) {
      loadCatalogOptions(resolvedWabaIdForCatalog);
      loadPublishedFlows(resolvedWabaIdForCatalog);
    }
  }, [resolvedWabaIdForCatalog, loadCatalogOptions, loadPublishedFlows]);

  const activeCatalog = useMemo(() => {
    return (
      catalogs.find((c) => c.metaCatalogId === selectedMetaCatalogId) ||
      catalogs[0] ||
      null
    );
  }, [catalogs, selectedMetaCatalogId]);

  const availableCatalogItems = useMemo(() => {
    return Array.isArray(activeCatalog?.items) ? activeCatalog.items : [];
  }, [activeCatalog]);

  const activeTemplate = useMemo(() => {
    return allTemplates.find((t) => t.id === selectedTemplateId) || null;
  }, [allTemplates, selectedTemplateId]);

  const commerceKind = useMemo(
    () => detectTemplateCommerceKind(activeTemplate, templateType),
    [activeTemplate, templateType]
  );

  const boundTemplateFlow = useMemo(
    () => extractTemplateFlowMeta(activeTemplate),
    [activeTemplate]
  );

  const templateHasBoundFlow = Boolean(boundTemplateFlow.flowId);
  const effectiveFlowId = boundTemplateFlow.flowId || selectedFlowId;

  useEffect(() => {
    if (commerceKind === "CATALOG" && availableCatalogItems.length > 0) {
      setSelectedRetailerId((prev) =>
        prev && availableCatalogItems.some((i) => i.retailerId === prev)
          ? prev
          : availableCatalogItems[0].retailerId
      );
    }
  }, [commerceKind, availableCatalogItems]);

  useEffect(() => {
    if (!activeTemplate) {
      setSelectedFlowId("");
      setFlowScreenId("");
      return;
    }
    if (boundTemplateFlow.flowId) {
      setSelectedFlowId(boundTemplateFlow.flowId);
    }
    if (boundTemplateFlow.navigateScreen) {
      setFlowScreenId(boundTemplateFlow.navigateScreen);
    }
  }, [activeTemplate, boundTemplateFlow]);

  const filteredApprovedTemplates = useMemo(() => {
    return allTemplates.filter((tpl) => {
      const isApproved = tpl.status?.toUpperCase() === "APPROVED";
      const matchesWaba =
        !selectedChannel ||
        tpl.wabaId === selectedChannel ||
        tpl.phoneNumberId === selectedChannel ||
        (activeAccount &&
          (tpl.wabaId === activeAccount.wabaId ||
            tpl.wabaNumber === activeAccount.displayPhone));
      const matchesCat =
        !selectedCategory ||
        tpl.category?.toUpperCase() === selectedCategory.toUpperCase();
      return isApproved && matchesWaba && matchesCat;
    });
  }, [allTemplates, activeAccount, selectedChannel, selectedCategory]);

  useEffect(() => {
    if (activeTemplate) {
      setHeaderMediaUrl(activeTemplate.headerMediaUrl || "");
      setOverrideFileName("");
    } else {
      setHeaderMediaUrl("");
      setOverrideFileName("");
    }
  }, [activeTemplate]);

  const detectedVariables = useMemo(() => {
    if (!activeTemplate?.bodyText) return [];
    const matches = activeTemplate.bodyText.match(/\{\{(\d+)\}\}/g) || [];
    const uniqueVars = Array.from(new Set(matches)).sort((a: any, b: any) => {
      const numA = parseInt(a.replace(/\D/g, ""), 10);
      const numB = parseInt(b.replace(/\D/g, ""), 10);
      return numA - numB;
    });
    return uniqueVars as string[];
  }, [activeTemplate]);

  useEffect(() => {
    const initialMaps: { [key: string]: { type: string; value: string } } = {};
    detectedVariables.forEach((v) => {
      initialMaps[v] = variableMappings[v] || {
        type: "Assign Const Value",
        value: "",
      };
    });
    setVariableMappings(initialMaps);
  }, [detectedVariables]);

  const livePreviewBody = useMemo(() => {
    if (!activeTemplate) return "There is no template added yet";
    let text = activeTemplate.bodyText || "";
    detectedVariables.forEach((v) => {
      const mapping = variableMappings[v];
      let replacement = mapping?.value || "";
      if (
        mapping?.type === "Map Column Value" &&
        mapping.value &&
        uploadedRows.length > 0
      ) {
        replacement = uploadedRows[0][mapping.value] || replacement;
      }
      if (replacement) {
        text = text.split(v).join(replacement);
      }
    });
    return text;
  }, [activeTemplate, detectedVariables, variableMappings, uploadedRows]);

  useEffect(() => {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = months[now.getMonth()];
    const year = now.getFullYear();
    const hours = String(now.getHours()).padStart(2, "0");
    const mins = String(now.getMinutes()).padStart(2, "0");
    setCampaignName(`Camp_${day}${month}${year}_${hours}${mins}`);

    const storedUserId = localStorage.getItem("userId") || "";
    const activeUid = storedUserId || "admin";

    fetch(
      `/api/configuration/blacklist?userId=${encodeURIComponent(activeUid)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const list = Array.isArray(data)
          ? data
          : data?.blacklist || data?.numbers || data?.data || [];
        const normalized = list
          .map((item: any) =>
            normalizePhone(
              typeof item === "string"
                ? item
                : item.number || item.phone || item.mobile
            )
          )
          .filter(Boolean);
        if (normalized.length > 0) {
          setCustomBlacklist((prev) =>
            Array.from(new Set([...prev, ...normalized]))
          );
        }
      })
      .catch(() => {});

    if (storedUserId) {
      setUserId(storedUserId);
      fetchWabaAndTemplates(storedUserId);
    } else {
      fetch("/api/admin/me")
        .then((res) => res.json())
        .then((data) => {
          if (data?.user?.id) {
            setUserId(data.user.id);
            fetchWabaAndTemplates(data.user.id);
          } else {
            fetchWabaAndTemplates("");
          }
        })
        .catch(() => fetchWabaAndTemplates(""));
    }
  }, [searchParams]);

  const fetchWabaAndTemplates = async (uid: string) => {
    try {
      const res = await fetch(`/api/templates?userId=${uid}`);
      const data = await res.json();
      if (data.success) {
        const rawAccounts = data.wabaAccounts || [];
        const permittedAccounts = getAgentPermittedChannels(rawAccounts);
        const accountsToUse =
          permittedAccounts.length > 0 ? permittedAccounts : rawAccounts;

        const permittedWabaIds = accountsToUse.map((a: any) => a.wabaId);
        const permittedPhones = accountsToUse.map((a: any) => a.displayPhone);

        const rawTpls = data.templates || [];
        const permittedTpls = rawTpls.filter(
          (t: any) =>
            permittedWabaIds.includes(t.wabaId) ||
            permittedPhones.includes(t.wabaNumber)
        );

        setWabaAccounts(accountsToUse);
        setAllTemplates(permittedTpls);

        if (data.userRates) {
          setUserRates(data.userRates);
        }

        const urlChannelId = searchParams?.get("channelId");
        const urlWaba = searchParams?.get("wabaNumber");
        const urlTplId = searchParams?.get("templateId");

        if (accountsToUse.length > 0) {
          if (urlChannelId) {
            const matchedAcc = accountsToUse.find(
              (a: any) =>
                a.id === urlChannelId ||
                a.phoneNumberId === urlChannelId ||
                a.wabaId === urlChannelId
            );
            setSelectedChannel(
              matchedAcc
                ? matchedAcc.phoneNumberId || matchedAcc.wabaId
                : accountsToUse[0].phoneNumberId || accountsToUse[0].wabaId
            );
          } else if (urlWaba) {
            const matchedAcc = accountsToUse.find(
              (a: any) =>
                a.displayPhone === urlWaba || a.wabaId === urlWaba
            );
            setSelectedChannel(
              matchedAcc
                ? matchedAcc.phoneNumberId || matchedAcc.wabaId
                : accountsToUse[0].phoneNumberId || accountsToUse[0].wabaId
            );
          } else {
            const defaultAcc =
              accountsToUse.find((a: any) => a.isDefault) || accountsToUse[0];
            setSelectedChannel(defaultAcc.phoneNumberId || defaultAcc.wabaId);
          }
        } else {
          setSelectedChannel("");
        }

        if (urlTplId && permittedTpls.length > 0) {
          const matchedTpl = permittedTpls.find((t: any) => t.id === urlTplId);
          if (matchedTpl) {
            setSelectedCategory(matchedTpl.category?.toUpperCase() || "");
            setSelectedTemplateId(matchedTpl.id);
          }
        }
      }
    } catch (err) {
      console.error("Failed to fetch WABA channels & templates:", err);
    }
  };

  // Group Contacts Modal Handlers
  const openGroupContactsModal = async () => {
    setShowGroupsModal(true);
    setLoadingGroups(true);
    setSelectedGroupIds([]);

    try {
      const uid = userId || localStorage.getItem("userId") || "admin";
      const res = await fetch(
        `/api/configuration/groups?userId=${encodeURIComponent(uid)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      const rawGroups = Array.isArray(data)
        ? data
        : data.groups || data.contactGroups || data.data || [];
      setGroupsList(rawGroups);
    } catch (err) {
      console.error("Failed to load groups:", err);
      setGroupsList([]);
    } finally {
      setLoadingGroups(false);
    }
  };

  const toggleGroupSelection = (groupKey: string) => {
    setSelectedGroupIds((prev) =>
      prev.includes(groupKey)
        ? prev.filter((id) => id !== groupKey)
        : [...prev, groupKey]
    );
  };

  const handleLoadSelectedGroupContacts = async () => {
    if (selectedGroupIds.length === 0) return;

    setAddingGroupContacts(true);
    try {
      const uid = userId || localStorage.getItem("userId") || "admin";
      const collectedNumbers: string[] = [];
      const groupNamesAdded: string[] = [];

      for (const gid of selectedGroupIds) {
        const matchedGroup = groupsList.find(
          (g: any) => String(g.id ?? g.groupId ?? g.name) === gid
        );
        if (matchedGroup) {
          groupNamesAdded.push(
            matchedGroup.name || matchedGroup.groupName || gid
          );
        }

        if (Array.isArray(matchedGroup?.contacts)) {
          for (const c of matchedGroup.contacts) {
            const p = normalizePhone(
              typeof c === "string"
                ? c
                : c.phone || c.mobile || c.number || c.recipient
            );
            if (p) collectedNumbers.push(p);
          }
        }

        const res = await fetch(
          `/api/configuration/groups/contacts?groupId=${encodeURIComponent(
            gid
          )}&userId=${encodeURIComponent(uid)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data)
            ? data
            : data.contacts || data.members || data.data || [];
          for (const item of list) {
            const p = normalizePhone(
              typeof item === "string"
                ? item
                : item.phone ||
                    item.mobile ||
                    item.number ||
                    item.recipient ||
                    item.contactNumber
            );
            if (p) collectedNumbers.push(p);
          }
        }
      }

      if (collectedNumbers.length === 0) {
        showWarning("No valid contact numbers found in selected group(s).");
        return;
      }

      setNumbersInput((prev) =>
        prev
          ? `${prev}, ${collectedNumbers.join(", ")}`
          : collectedNumbers.join(", ")
      );
      setSelectedSourceChips((prev) =>
        Array.from(new Set([...prev, ...groupNamesAdded]))
      );
      setFileProcessed(true);
      setShowGroupsModal(false);
    } catch (err) {
      console.error("Failed to load group contacts:", err);
      showWarning("Error loading group contacts.");
    } finally {
      setAddingGroupContacts(false);
    }
  };

  // Excel / CSV File Select & Validation
  const handleFileSelect = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    const baseName = file.name.replace(/\.(xlsx|xls|csv)$/i, "");
    setPendingFileData(null);

    try {
      let rows: any[][] = [];
      if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls")) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          defval: "",
        }) as any[][];
      } else {
        const text = await file.text();
        const workbook = XLSX.read(text, { type: "string" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          defval: "",
        }) as any[][];
      }

      const parsed = parseSpreadsheetRows(rows, uploadType);
      if (!parsed.ok) {
        showWarning(`✕ ${file.name}: ${parsed.error}`);
        return;
      }

      const seen = new Set<string>();
      let duplicatesCount = 0;
      let unsubscribedCount = 0;

      for (const n of parsed.numbers) {
        if (seen.has(n)) duplicatesCount++;
        else seen.add(n);
        if (customBlacklist.includes(n)) unsubscribedCount++;
      }

      setPendingFileData({
        fileName: baseName,
        fullFileName: file.name,
        numbers: parsed.numbers,
        columns: parsed.columns,
        rowObjects: parsed.rowObjects,
        totalRows: parsed.totalRows,
        duplicatesCount,
        unsubscribedCount,
      });
    } catch (err) {
      console.error("Spreadsheet parse failed:", err);
      showWarning(`✕ ${file.name}: Could not read file.`);
    }
  };

  const handleProceedUploadedFile = () => {
    if (!pendingFileData) return;
    setUploadedUploadType(uploadType);
    setUploadedFileName(pendingFileData.fileName);
    setUploadedColumns(pendingFileData.columns);
    setUploadedRows(pendingFileData.rowObjects);

    if (pendingFileData.numbers.length > 0) {
      setNumbersInput((prev) =>
        prev
          ? `${prev}, ${pendingFileData.numbers.join(", ")}`
          : pendingFileData.numbers.join(", ")
      );
      setSelectedSourceChips((prev) =>
        prev.includes(pendingFileData.fileName)
          ? prev
          : [...prev, pendingFileData.fileName]
      );
      setFileProcessed(true);
    }

    setPendingFileData(null);
    setShowUploadModal(false);
  };

  const handleResetAudienceInput = () => {
    setNumbersInput("");
    setFileProcessed(false);
    setUploadedUploadType("");
    setUploadedFileName("");
    setUploadedColumns([]);
    setUploadedRows([]);
    setSelectedSourceChips([]);
  };

  const handleHeaderMediaChange = async (file: File) => {
    const previousMedia =
      headerMediaUrl || activeTemplate?.headerMediaUrl || "";
    const previousFileName = overrideFileName;

    setUploadingHeaderMedia(true);
    setOverrideFileName(file.name);

    try {
      const uploadData = new FormData();
      uploadData.append("file", file);
      uploadData.append("wabaId", selectedChannel);

      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: uploadData,
      });
      const data = await res.json();

      if (data.success && data.mediaId) {
        setHeaderMediaUrl(data.mediaId);
      } else {
        setOverrideFileName(previousFileName);
        setHeaderMediaUrl(previousMedia);
        alert(`Failed to upload media: ${data.error}`);
      }
    } catch (err) {
      console.error("File upload error:", err);
      setOverrideFileName(previousFileName);
      setHeaderMediaUrl(previousMedia);
      alert("Network error uploading media file.");
    } finally {
      setUploadingHeaderMedia(false);
    }
  };

  const processedNumbers = useMemo(() => {
    if (!numbersInput.trim()) return [];
    let list = numbersInput
      .split(/[\s,;\r\n]+/)
      .map((num) => normalizePhone(num))
      .filter((num) => num.length >= 10);

    if (removeBlacklist) {
      list = list.filter((num) => !customBlacklist.includes(num));
    }
    if (removeDuplicates) {
      list = Array.from(new Set(list));
    }
    return list;
  }, [numbersInput, removeDuplicates, removeBlacklist, customBlacklist]);

  const { ratePerMessage, totalEstimatedCost } = useMemo(() => {
    const cat = activeTemplate?.category?.toUpperCase() || "UTILITY";
    let rate = userRates.utility;
    if (cat === "MARKETING") rate = userRates.marketing;
    else if (cat === "AUTHENTICATION") rate = userRates.authentication;
    else if (cat === "SERVICE") rate = userRates.service;

    return {
      ratePerMessage: rate,
      totalEstimatedCost: (processedNumbers.length * rate).toFixed(3),
    };
  }, [activeTemplate, processedNumbers.length, userRates]);

  // MPM Section Helpers
  const addMpmSection = () => {
    setMpmSections((prev) => [
      ...prev,
      { title: `Section ${prev.length + 1}`, productRetailerIds: [] },
    ]);
  };

  const updateMpmSectionTitle = (idx: number, title: string) => {
    setMpmSections((prev) =>
      prev.map((sec, i) => (i === idx ? { ...sec, title } : sec))
    );
  };

  const toggleMpmProductInSection = (secIdx: number, retailerId: string) => {
    setMpmSections((prev) =>
      prev.map((sec, i) => {
        if (i !== secIdx) return sec;
        const exists = sec.productRetailerIds.includes(retailerId);
        return {
          ...sec,
          productRetailerIds: exists
            ? sec.productRetailerIds.filter((id) => id !== retailerId)
            : [...sec.productRetailerIds, retailerId],
        };
      })
    );
  };

  const handleNextStep1 = () => {
    if (!campaignName.trim()) {
      alert("Please enter a Campaign Name.");
      return;
    }
    if (!selectedChannel) {
      alert("Please select a permitted WABA Channel.");
      return;
    }
    if (processedNumbers.length === 0) {
      alert("Please enter or upload at least one valid mobile number.");
      return;
    }
    if (isScheduled && !scheduleDate) {
      alert("Please select a valid Schedule Date & Time before proceeding.");
      return;
    }
    setStep(2);
  };

  const handleNextStep2 = () => {
    if (!selectedCategory) {
      alert("Please select a Template Category.");
      return;
    }
    if (!selectedTemplateId) {
      alert("Please select an Approved Meta Template.");
      return;
    }
    if (
      activeTemplate &&
      activeTemplate.headerType &&
      activeTemplate.headerType !== "TEXT" &&
      activeTemplate.headerType !== "NONE" &&
      commerceKind === "STANDARD" &&
      !headerMediaUrl.trim()
    ) {
      alert(
        `Please ensure a ${activeTemplate.headerType} file is attached for the header.`
      );
      return;
    }

    if (commerceKind === "FLOW" && !effectiveFlowId.trim()) {
      alert(
        "Please select a PUBLISHED WhatsApp Flow from your panel for this template."
      );
      return;
    }

    if (commerceKind === "CATALOG") {
      if (!selectedMetaCatalogId.trim()) {
        alert("Please select or enter a synced Meta Catalog ID.");
        return;
      }
      if (!selectedRetailerId.trim()) {
        alert(
          "Please select a synced Product SKU (retailer_id) from your Catalog."
        );
        return;
      }
    }

    if (commerceKind === "MPM") {
      if (!selectedMetaCatalogId.trim()) {
        alert("Please select or enter a synced Meta Catalog ID for MPM.");
        return;
      }
      const validSections = mpmSections.filter(
        (s) => s.title.trim() && s.productRetailerIds.length > 0
      );
      if (validSections.length === 0) {
        alert(
          "Please add at least one MPM section with a title and at least one synced SKU."
        );
        return;
      }
    }

    setStep(3);
  };

  const handleLaunchOrSchedule = async () => {
    if (isScheduled && !scheduleDate) {
      alert("Please select a schedule date & time.");
      return;
    }

    setSending(true);
    try {
      const orderedVars = detectedVariables.map((v) => {
        const mapping = variableMappings[v];
        if (
          mapping?.type === "Map Column Value" &&
          mapping.value &&
          uploadedRows.length > 0
        ) {
          return uploadedRows[0][mapping.value] || mapping.value;
        }
        return mapping?.value || "";
      });

      const normalizedMpmSections = mpmSections
        .filter((s) => s.title.trim() && s.productRetailerIds.length > 0)
        .map((s) => ({
          title: s.title.trim(),
          product_retailer_ids: s.productRetailerIds,
        }));

      const res = await fetch("/api/campaigns/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          campaignName,
          wabaId: resolvedWabaIdForCatalog || selectedChannel,
          phoneNumberId: activeAccount?.phoneNumberId || selectedChannel,
          numbers: processedNumbers,
          templateName: activeTemplate?.name,
          language: activeTemplate?.language || "en_US",
          templateType: commerceKind,
          flowId: commerceKind === "FLOW" ? effectiveFlowId : undefined,
          flowToken:
            commerceKind === "FLOW" && flowToken.trim()
              ? flowToken.trim()
              : undefined,
          flowScreenId:
            commerceKind === "FLOW" && flowScreenId.trim()
              ? flowScreenId.trim()
              : undefined,
          metaCatalogId:
            commerceKind === "CATALOG" || commerceKind === "MPM"
              ? selectedMetaCatalogId
              : undefined,
          catalogId:
            commerceKind === "CATALOG" || commerceKind === "MPM"
              ? selectedMetaCatalogId
              : undefined,
          catalogProductId:
            commerceKind === "CATALOG" ? selectedRetailerId : undefined,
          retailerId:
            commerceKind === "CATALOG" ? selectedRetailerId : undefined,
          mpmSections:
            commerceKind === "MPM" ? normalizedMpmSections : undefined,
          variables: orderedVars,
          headerMediaUrl,
          isScheduled,
          scheduleDate,
        }),
      });

      const data = await res.json();

      if (data.success) {
        alert(`✅ ${data.message}`);
        window.location.href = "/dashboard/reports";
      } else {
        alert(`❌ Failed: ${data.error}`);
      }
    } catch {
      alert("❌ Network error while launching campaign.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="w-full min-h-screen bg-[#f3f7f5] p-4 lg:p-6 text-xs text-slate-900 space-y-5 relative"
      style={headingFont}
    >
      {/* Top-Right Warning Toast */}
      {warningMessage && (
        <div className="fixed top-5 right-5 z-[60] bg-amber-50 border border-amber-300 border-l-4 border-l-amber-500 text-amber-950 px-4 py-3 rounded-xl shadow-xl max-w-sm flex items-start justify-between gap-3">
          <div>
            <div className="font-black text-amber-900 text-[11px]">
              ⚠ Warning
            </div>
            <div className="text-xs mt-0.5 font-medium">{warningMessage}</div>
          </div>
          <button
            type="button"
            onClick={() => setWarningMessage("")}
            className="text-amber-700 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header */}
      <div
        className={`flex flex-col md:flex-row justify-between items-start md:items-center ${cardBase} p-5 gap-3 w-full relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="pt-0.5">
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
            Dashboard › Campaigns &amp; Broadcast
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Start Your Campaign
          </h1>
        </div>
        <div className="text-slate-500 font-semibold pt-0.5">
          Configure audience, customize templates, and broadcast messages
          seamlessly.
        </div>
      </div>

      {/* Step Indicator Bar */}
      <div
        className={`flex items-center justify-between ${cardBase} p-4 max-w-3xl mx-auto`}
      >
        <div
          className={`flex items-center space-x-2 font-extrabold ${
            step === 1 ? "text-[#043629]" : "text-slate-400"
          }`}
        >
          <span
            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs tabular-nums ${
              step === 1
                ? "bg-[#043629] text-white"
                : "bg-[#f3f7f5] text-slate-500 border border-slate-200"
            }`}
          >
            1
          </span>
          <span>STEP 1: Campaign</span>
        </div>
        <span className="text-emerald-200">────────</span>
        <div
          className={`flex items-center space-x-2 font-extrabold ${
            step === 2 ? "text-[#043629]" : "text-slate-400"
          }`}
        >
          <span
            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs tabular-nums ${
              step === 2
                ? "bg-[#043629] text-white"
                : "bg-[#f3f7f5] text-slate-500 border border-slate-200"
            }`}
          >
            2
          </span>
          <span>STEP 2: Template</span>
        </div>
        <span className="text-emerald-200">────────</span>
        <div
          className={`flex items-center space-x-2 font-extrabold ${
            step === 3 ? "text-[#043629]" : "text-slate-400"
          }`}
        >
          <span
            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs tabular-nums ${
              step === 3
                ? "bg-[#043629] text-white"
                : "bg-[#f3f7f5] text-slate-500 border border-slate-200"
            }`}
          >
            3
          </span>
          <span>STEP 3: Verify &amp; Send</span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
        <div className={`lg:col-span-8 ${cardBase} p-6 space-y-6`}>
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-base font-black text-slate-950 border-b border-slate-100 pb-3">
                Campaign Details
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-black text-slate-600 text-[10px] uppercase tracking-wider mb-1">
                    CAMPAIGN NAME *
                  </label>
                  <input
                    type="text"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    className={`${inputBase} font-mono`}
                  />
                </div>

                <div>
                  <label className="block font-black text-slate-600 text-[10px] uppercase tracking-wider mb-1">
                    WABA CHANNEL *
                  </label>
                  <select
                    value={selectedChannel}
                    onChange={(e) => {
                      setSelectedChannel(e.target.value);
                      setSelectedTemplateId("");
                      setSelectedRetailerId("");
                      setSelectedFlowId("");
                    }}
                    className={`${inputBase} font-mono text-slate-800`}
                  >
                    {wabaAccounts.length === 0 ? (
                      <option value="">
                        No Permitted WABA Channel Assigned
                      </option>
                    ) : (
                      wabaAccounts.map((acc) => {
                        const accKey = acc.phoneNumberId || acc.wabaId;
                        return (
                          <option key={acc.id} value={accKey}>
                            📱 {acc.displayPhone || acc.phoneNumberId} —{" "}
                            {acc.displayName || "Active WABA"}{" "}
                            {acc.isDefault ? "⭐ (Default)" : ""}
                          </option>
                        );
                      })
                    )}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="block font-black text-slate-600 text-[10px] uppercase tracking-wider">
                    NUMBERS *
                  </label>
                  <span className="text-[#043629] font-extrabold text-[11px] bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 tabular-nums">
                    Total Count ({processedNumbers.length})
                  </span>
                </div>

                {fileProcessed ? (
                  <div className="bg-emerald-50/75 border border-emerald-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedSourceChips.map((chip) => (
                        <span
                          key={chip}
                          className="inline-flex items-center gap-1.5 bg-[#043629] text-white font-bold px-3 py-1 rounded-lg text-[11px]"
                        >
                          <span>{chip}</span>
                        </span>
                      ))}
                      <span className="text-xs font-mono text-emerald-950 font-bold tabular-nums">
                        Processed ({processedNumbers.length} numbers)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetAudienceInput}
                      className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
                    >
                      Clear / Enter Manually
                    </button>
                  </div>
                ) : (
                  <textarea
                    rows={5}
                    placeholder="Enter comma-separated mobile numbers (e.g. 919876543210, 919123456789)..."
                    value={numbersInput}
                    onChange={(e) => setNumbersInput(e.target.value)}
                    className={`${inputBase} font-mono`}
                  />
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={openGroupContactsModal}
                  className="bg-emerald-50 text-[#043629] border border-emerald-300 font-extrabold px-4 py-2 rounded-xl hover:bg-emerald-100 cursor-pointer"
                >
                  👥 Group Contacts
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingFileData(null);
                    setShowUploadModal(true);
                  }}
                  className="bg-[#f3f7f5] text-slate-800 border border-slate-200 font-extrabold px-4 py-2 rounded-xl hover:bg-emerald-50 hover:border-emerald-300 cursor-pointer flex items-center space-x-1"
                >
                  <span>📁 Upload File (CSV / Excel)</span>
                  {uploadedFileName && (
                    <span className="text-emerald-700 font-bold ml-2">
                      ✓ ({uploadedFileName})
                    </span>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between pt-4 border-t border-slate-100 gap-4 text-slate-700 font-semibold">
                <div className="flex items-center space-x-6">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeDuplicates}
                      onChange={(e) => setRemoveDuplicates(e.target.checked)}
                      className="accent-emerald-600 rounded"
                    />
                    <span>Remove Duplicates</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeBlacklist}
                      onChange={(e) => setRemoveBlacklist(e.target.checked)}
                      className="accent-emerald-600 rounded"
                    />
                    <span>Remove BlackList</span>
                  </label>
                </div>

                <label className="flex items-center space-x-2 cursor-pointer text-[#043629] font-extrabold">
                  <input
                    type="checkbox"
                    checked={isScheduled}
                    onChange={(e) => {
                      setIsScheduled(e.target.checked);
                      if (!e.target.checked) setScheduleDate("");
                    }}
                    className="accent-emerald-600 rounded"
                  />
                  <span>Schedule Now</span>
                </label>
              </div>

              {isScheduled && (
                <div className="bg-emerald-50 p-3.5 rounded-xl border border-emerald-200 flex flex-wrap items-center gap-3">
                  <label className="font-bold text-emerald-950">
                    ⏰ Select Schedule Date &amp; Time:
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="border border-emerald-300 rounded-lg p-2 bg-white text-xs font-mono focus:outline-none"
                  />
                </div>
              )}

              <div className="flex justify-end pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleNextStep1}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-7 py-2.5 rounded-xl shadow-sm cursor-pointer transition flex items-center space-x-1"
                >
                  <span>Next ➔</span>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <h2 className="text-base font-black text-slate-950 border-b border-slate-100 pb-3">
                Template Information
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-black text-slate-600 text-[10px] uppercase tracking-wider mb-1">
                    TEMPLATE CATEGORY *
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => {
                      setSelectedCategory(e.target.value);
                      setSelectedTemplateId("");
                      setTemplateType("All");
                    }}
                    className={`${inputBase} font-semibold`}
                  >
                    <option value="">Select Category</option>
                    <option value="UTILITY">Utility</option>
                    <option value="MARKETING">Marketing</option>
                    <option value="AUTHENTICATION">Authentication</option>
                  </select>
                </div>

                <div>
                  <label className="block font-black text-slate-600 text-[10px] uppercase tracking-wider mb-1">
                    TEMPLATE TYPE *
                  </label>
                  <select
                    value={templateType}
                    onChange={(e) => setTemplateType(e.target.value)}
                    className={`${inputBase} font-semibold`}
                  >
                    <option value="All">All</option>
                    <option value="Default">Default</option>
                    <option value="Flows">Flows</option>
                    {selectedCategory === "MARKETING" && (
                      <>
                        <option value="LimitedTimeOffer">
                          Limited Time Offer
                        </option>
                        <option value="Carousel">Carousel</option>
                        <option value="Catalogue">Catalogue</option>
                        <option value="MPM">Multi-Product (MPM)</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block font-black text-slate-600 text-[10px] uppercase tracking-wider mb-1">
                    APPROVED META TEMPLATE *
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    disabled={!selectedCategory}
                    className={`${inputBase} font-mono font-bold disabled:opacity-50`}
                  >
                    <option value="">
                      {!selectedCategory
                        ? "Select Category First"
                        : filteredApprovedTemplates.length === 0
                          ? "No Approved Templates Found"
                          : "Select Approved Template"}
                    </option>
                    {filteredApprovedTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.language || "en_US"}) - APPROVED
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* WhatsApp Flow Binding */}
              {activeTemplate &&
                commerceKind === "FLOW" &&
                !templateHasBoundFlow && (
                  <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
                      <div>
                        <span className="font-bold text-[#043629] text-xs">
                          Published WhatsApp Flow Binding
                        </span>
                        <p className="text-[11px] text-emerald-800">
                          Select a PUBLISHED Flow from your panel for this
                          template.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          loadPublishedFlows(resolvedWabaIdForCatalog)
                        }
                        className="text-[11px] font-bold px-3 py-1 rounded-lg bg-white border border-emerald-300 text-[#043629] hover:bg-emerald-50 cursor-pointer"
                      >
                        {loadingFlows ? "Refreshing..." : "↻ Refresh Flows"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 text-[11px] mb-1">
                          Published Flow *
                        </label>
                        <select
                          value={selectedFlowId}
                          onChange={(e) => setSelectedFlowId(e.target.value)}
                          disabled={loadingFlows || publishedFlows.length === 0}
                          className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-xs disabled:opacity-60"
                        >
                          <option value="">
                            {loadingFlows
                              ? "Loading published flows..."
                              : publishedFlows.length === 0
                                ? "No PUBLISHED flows in panel"
                                : "Select PUBLISHED flow"}
                          </option>
                          {publishedFlows.map((fl) => {
                            const fId = String(
                              fl.metaFlowId || fl.flowId || fl.id
                            );
                            return (
                              <option key={fId} value={fId}>
                                {fl.name} ({fId})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 text-[11px] mb-1">
                          Flow Token (Optional)
                        </label>
                        <input
                          type="text"
                          value={flowToken}
                          onChange={(e) => setFlowToken(e.target.value)}
                          placeholder="Auto-generated per recipient if blank"
                          className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}

              {/* Catalog / MPM Synced SKU Configuration */}
              {activeTemplate &&
                (commerceKind === "CATALOG" || commerceKind === "MPM") && (
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
                      <div>
                        <span className="font-bold text-[#043629] text-xs">
                          {commerceKind === "MPM"
                            ? "Multi-Product Message (MPM) Sections"
                            : "Catalog Product Binding (retailer_id / SKU)"}
                        </span>
                        <p className="text-[11px] text-emerald-800">
                          Only synced Meta Catalog SKUs are allowed to prevent
                          #131000 / #131009 errors.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          loadCatalogOptions(resolvedWabaIdForCatalog)
                        }
                        className="text-[11px] font-bold px-3 py-1 rounded-lg bg-white border border-emerald-300 text-[#043629] hover:bg-emerald-50 cursor-pointer"
                      >
                        {loadingCatalogs
                          ? "Refreshing..."
                          : "↻ Refresh Catalogs"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 text-[11px] mb-1">
                          Meta Catalog ID *
                        </label>
                        {catalogs.length > 0 ? (
                          <select
                            value={selectedMetaCatalogId}
                            onChange={(e) => {
                              setSelectedMetaCatalogId(e.target.value);
                              setSelectedRetailerId("");
                            }}
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-xs"
                          >
                            {catalogs.map((cat) => (
                              <option key={cat.id} value={cat.metaCatalogId}>
                                {cat.name} ({cat.metaCatalogId})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={selectedMetaCatalogId}
                            onChange={(e) =>
                              setSelectedMetaCatalogId(e.target.value)
                            }
                            placeholder="Enter synced Meta Catalog ID"
                            className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-xs"
                          />
                        )}
                      </div>

                      {commerceKind === "CATALOG" && (
                        <div>
                          <label className="block font-bold text-slate-700 text-[11px] mb-1">
                            Product SKU (retailer_id) *
                          </label>
                          {availableCatalogItems.length > 0 ? (
                            <select
                              value={selectedRetailerId}
                              onChange={(e) =>
                                setSelectedRetailerId(e.target.value)
                              }
                              className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-xs"
                            >
                              <option value="">Select synced SKU</option>
                              {availableCatalogItems.map((item) => (
                                <option key={item.id} value={item.retailerId}>
                                  {item.retailerId} — {item.title}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={selectedRetailerId}
                              onChange={(e) =>
                                setSelectedRetailerId(e.target.value)
                              }
                              placeholder="Sync Catalog first or enter exact SKU"
                              className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-xs"
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {commerceKind === "MPM" && (
                      <div className="space-y-3">
                        {mpmSections.map((sec, secIdx) => (
                          <div
                            key={secIdx}
                            className="bg-white border border-emerald-200 rounded-xl p-3 space-y-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={sec.title}
                                onChange={(e) =>
                                  updateMpmSectionTitle(secIdx, e.target.value)
                                }
                                placeholder="Section title (e.g. Starter Packs)"
                                className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold"
                              />
                              <span className="text-[11px] font-mono text-emerald-700 tabular-nums">
                                {sec.productRetailerIds.length} SKU(s)
                              </span>
                            </div>

                            {availableCatalogItems.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {availableCatalogItems.map((item) => {
                                  const checked = sec.productRetailerIds.includes(
                                    item.retailerId
                                  );
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      onClick={() =>
                                        toggleMpmProductInSection(
                                          secIdx,
                                          item.retailerId
                                        )
                                      }
                                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer ${
                                        checked
                                          ? "bg-[#043629] text-white border-[#043629]"
                                          : "bg-[#f3f7f5] text-slate-700 border-slate-200"
                                      }`}
                                    >
                                      {checked ? "✓ " : "+ "}
                                      {item.retailerId}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="text-[11px] text-amber-700">
                                No synced products found for this catalog. Sync
                                from Dashboard → Catalogs first.
                              </div>
                            )}
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={addMpmSection}
                          className="text-xs font-bold text-[#043629] hover:underline cursor-pointer"
                        >
                          + Add Another Section
                        </button>
                      </div>
                    )}
                  </div>
                )}

              {activeTemplate &&
                activeTemplate.headerType &&
                activeTemplate.headerType !== "TEXT" &&
                activeTemplate.headerType !== "NONE" && (
                  <div className="bg-[#f3f7f5] border border-emerald-200/80 rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="font-bold text-[#043629] text-xs">
                        HEADER {activeTemplate.headerType} (Default Auto-Fetched
                        &amp; Changeable)
                      </label>
                      <span className="text-[10px] bg-emerald-100 text-[#043629] px-2 py-0.5 rounded font-mono font-bold">
                        {uploadingHeaderMedia
                          ? "Uploading..."
                          : overrideFileName
                            ? "Custom File Active"
                            : "Default Media Active"}
                      </span>
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="truncate text-slate-700">
                        {overrideFileName
                          ? `Changed To: ${overrideFileName} (${
                              headerMediaUrl || "Pending"
                            })`
                          : `Default Media: ${
                              headerMediaUrl ||
                              activeTemplate.headerMediaUrl ||
                              "Auto-attached from Template"
                            }`}
                      </span>
                      {overrideFileName && (
                        <button
                          type="button"
                          onClick={() => {
                            setOverrideFileName("");
                            setHeaderMediaUrl(
                              activeTemplate.headerMediaUrl || ""
                            );
                          }}
                          className="text-rose-700 font-bold text-[10px] hover:underline ml-2 shrink-0 cursor-pointer"
                        >
                          Reset to Default
                        </button>
                      )}
                    </div>

                    <div className="pt-1 space-y-1.5">
                      <label className="block font-semibold text-slate-700 text-[11px]">
                        Change {activeTemplate.headerType.toLowerCase()} (Choose
                        new file anytime to override default):
                      </label>
                      <input
                        type="file"
                        accept={
                          activeTemplate.headerType === "IMAGE"
                            ? "image/*"
                            : activeTemplate.headerType === "VIDEO"
                              ? "video/*"
                              : ".pdf,.doc,.docx"
                        }
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleHeaderMediaChange(e.target.files[0]);
                            e.target.value = "";
                          }
                        }}
                        className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#043629] file:text-white hover:file:bg-[#064e3b] cursor-pointer"
                      />
                    </div>
                  </div>
                )}

              {activeTemplate && (
                <div className="bg-[#f3f7f5] border border-slate-200 rounded-2xl p-4 space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                    <span className="font-bold text-[#043629]">
                      Template Variables &amp; Body Mapping ⓘ
                    </span>
                    <span className="text-[11px] font-mono text-[#043629] bg-emerald-100 px-2 py-0.5 rounded font-bold tabular-nums">
                      {detectedVariables.length} Variable(s) Detected
                    </span>
                  </div>

                  {detectedVariables.length === 0 ? (
                    <div className="text-slate-500 text-xs py-2">
                      This template has no dynamic variables. Ready to proceed!
                    </div>
                  ) : (
                    detectedVariables.map((variableKey) => {
                      const currentType =
                        variableMappings[variableKey]?.type ||
                        "Assign Const Value";
                      return (
                        <div
                          key={variableKey}
                          className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center"
                        >
                          <div className="font-mono font-bold text-slate-800 text-xs bg-white border border-slate-200 px-3 py-2 rounded-xl text-center">
                            {variableKey}
                          </div>
                          <select
                            value={currentType}
                            onChange={(e) => {
                              const nextType = e.target.value;
                              if (
                                nextType === "Map Column Value" &&
                                (uploadedUploadType !==
                                  "Multiple Data Columns" ||
                                  uploadedColumns.length === 0)
                              ) {
                                setVariableMappings((prev) => ({
                                  ...prev,
                                  [variableKey]: {
                                    type: "Assign Const Value",
                                    value: "",
                                  },
                                }));
                                setShowDynamicNotAllowedModal(true);
                                return;
                              }

                              setVariableMappings((prev) => ({
                                ...prev,
                                [variableKey]: {
                                  type: nextType,
                                  value: "",
                                },
                              }));
                            }}
                            className="border border-slate-200 rounded-xl p-2 bg-white text-xs font-semibold focus:outline-none focus:border-emerald-600"
                          >
                            <option value="Assign Const Value">
                              Assign Const Value
                            </option>
                            <option value="Map Column Value">
                              Map Column Value
                            </option>
                          </select>

                          {currentType === "Map Column Value" &&
                          uploadedUploadType === "Multiple Data Columns" &&
                          uploadedColumns.length > 0 ? (
                            <select
                              value={variableMappings[variableKey]?.value || ""}
                              onChange={(e) =>
                                setVariableMappings((prev) => ({
                                  ...prev,
                                  [variableKey]: {
                                    type: "Map Column Value",
                                    value: e.target.value,
                                  },
                                }))
                              }
                              className="border border-slate-200 rounded-xl p-2 bg-white text-xs font-mono focus:outline-none focus:border-emerald-600"
                            >
                              <option value="">Select column</option>
                              {uploadedColumns.map((col) => (
                                <option key={col} value={col}>
                                  {col}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              placeholder={`Enter value for ${variableKey}...`}
                              value={variableMappings[variableKey]?.value || ""}
                              onChange={(e) =>
                                setVariableMappings((prev) => ({
                                  ...prev,
                                  [variableKey]: {
                                    type: "Assign Const Value",
                                    value: e.target.value,
                                  },
                                }))
                              }
                              className="border border-slate-200 rounded-xl p-2 bg-white text-xs font-mono focus:outline-none focus:border-emerald-600"
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              <div className="flex justify-between items-center pt-6 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 border border-slate-200 rounded-xl font-bold text-slate-700 hover:bg-[#f3f7f5] cursor-pointer"
                >
                  ⬅ Previous
                </button>
                <button
                  type="button"
                  onClick={handleNextStep2}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-7 py-2.5 rounded-xl shadow-sm cursor-pointer transition flex items-center space-x-1"
                >
                  <span>Next ➔</span>
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <h2 className="text-base font-black text-slate-950 border-b border-slate-100 pb-3">
                Campaign Summary &amp; Verify
              </h2>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-[#f3f7f5] p-4 rounded-2xl border border-slate-200 text-center">
                <div>
                  <div className="text-slate-500 font-black text-[10px] uppercase tracking-wider">
                    CAMPAIGN NAME
                  </div>
                  <div className="font-bold text-slate-950 mt-0.5 truncate">
                    {campaignName}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-black text-[10px] uppercase tracking-wider">
                    TEMPLATE
                  </div>
                  <div className="font-bold text-[#043629] mt-0.5 truncate">
                    {activeTemplate?.name || "None"}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-black text-[10px] uppercase tracking-wider">
                    TOTAL RECIPIENTS
                  </div>
                  <div className="font-bold text-slate-950 mt-0.5 tabular-nums">
                    {processedNumbers.length}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-black text-[10px] uppercase tracking-wider">
                    ESTIMATED COST (₹{ratePerMessage}/msg)
                  </div>
                  <div className="font-bold text-emerald-700 mt-0.5 tabular-nums">
                    ₹{totalEstimatedCost} Credits
                  </div>
                </div>
              </div>

              {commerceKind === "FLOW" && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 font-mono text-[11px] text-[#043629]">
                  Mode: <strong>FLOW</strong> • Flow ID:{" "}
                  <strong>{effectiveFlowId || "N/A"}</strong>
                  {flowScreenId && (
                    <>
                      {" "}
                      • Screen: <strong>{flowScreenId}</strong>
                    </>
                  )}
                </div>
              )}

              {(commerceKind === "CATALOG" || commerceKind === "MPM") && (
                <div className="bg-[#f3f7f5] border border-slate-200 rounded-xl p-3 font-mono text-[11px] text-slate-800">
                  Mode: <strong>{commerceKind}</strong> • Catalog:{" "}
                  <strong>{selectedMetaCatalogId || "N/A"}</strong>
                  {commerceKind === "CATALOG" && (
                    <>
                      {" "}
                      • SKU: <strong>{selectedRetailerId || "N/A"}</strong>
                    </>
                  )}
                </div>
              )}

              {isScheduled && scheduleDate && (
                <div className="bg-emerald-50/70 border border-emerald-200 p-3 rounded-xl text-[#043629] font-semibold text-center text-xs tabular-nums">
                  ⏰ Campaign scheduled for:{" "}
                  {new Date(scheduleDate).toLocaleString()}
                </div>
              )}

              <div className="bg-emerald-50 border border-emerald-300 p-4 rounded-2xl text-emerald-950 font-bold text-center">
                ✅ Sufficient credit available to broadcast this campaign
                successfully.
              </div>

              <div className="flex justify-between items-center pt-6 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={sending}
                  className="px-5 py-2.5 border border-slate-200 rounded-xl font-bold text-slate-700 hover:bg-[#f3f7f5] cursor-pointer disabled:opacity-50"
                >
                  ⬅ Previous
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleLaunchOrSchedule}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-8 py-3 rounded-xl shadow-md cursor-pointer transition disabled:opacity-50"
                >
                  {sending
                    ? "⏳ Sending Messages..."
                    : isScheduled
                      ? "⏰ Schedule Campaign"
                      : "🚀 Launch Campaign"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Live WhatsApp Preview */}
        <div className="lg:col-span-4">
          <div className="sticky top-6 bg-[#043629] p-5 rounded-3xl border-4 border-emerald-900/80 shadow-[0_14px_32px_rgba(4,54,41,0.22)] w-full max-w-sm mx-auto text-white space-y-3">
            <div className="flex justify-between items-center border-b border-emerald-800/70 pb-2 text-[10px] text-emerald-200/80 font-mono">
              <span className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
                <span>Active WA Business Account</span>
              </span>
              <span>Live Preview</span>
            </div>

            <div className="bg-emerald-950/65 p-3.5 rounded-2xl space-y-2 shadow-inner border border-emerald-700/40">
              {activeTemplate?.headerType &&
                activeTemplate.headerType !== "NONE" && (
                  <div className="border-b border-emerald-800/60 pb-1.5 text-xs font-semibold text-emerald-50">
                    {activeTemplate.headerType === "TEXT" ? (
                      <div>{activeTemplate.headerText || "Header Text"}</div>
                    ) : (
                      <div className="bg-[#043629] border border-emerald-800 p-2 rounded-xl text-center text-[10px] font-mono text-emerald-300 truncate">
                        📎 [{activeTemplate.headerType} Header Media]
                        <div className="text-white truncate mt-0.5">
                          {overrideFileName ||
                            headerMediaUrl ||
                            "Default Template Media"}
                        </div>
                      </div>
                    )}
                  </div>
                )}

              <div className="text-slate-100 leading-relaxed text-xs whitespace-pre-wrap">
                {livePreviewBody}
              </div>

              {activeTemplate?.footerText && (
                <div className="text-[10px] text-emerald-200/80 pt-1">
                  {activeTemplate.footerText}
                </div>
              )}
            </div>

            <div className="text-center text-[10px] text-emerald-200/80 font-mono">
              Template:{" "}
              <span className="text-emerald-300 font-bold">
                {activeTemplate
                  ? `${activeTemplate.name} (${activeTemplate.category})`
                  : "None"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Input Not Allowed Modal */}
      {showDynamicNotAllowedModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full text-center space-y-4 relative overflow-hidden">
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={{
                background:
                  "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
              }}
            />
            <div className="w-11 h-11 rounded-full border-2 border-amber-400 text-amber-500 flex items-center justify-center mx-auto text-xl font-bold">
              !
            </div>
            <h3 className="text-base font-black text-slate-950">
              Dynamic input not allowed
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Upload a file with valid columns and select &ldquo;Multiple Data
              Columns&rdquo; option.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowDynamicNotAllowedModal(false)}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-bold px-6 py-2 rounded-xl text-xs cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Group Contacts Modal */}
      {showGroupsModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full space-y-4 relative overflow-hidden">
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={{
                background:
                  "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
              }}
            />
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-950 text-sm">
                Select Contact Groups
              </h3>
              <button
                onClick={() => setShowGroupsModal(false)}
                className="text-slate-400 font-bold px-2 py-1 hover:bg-[#f3f7f5] rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {loadingGroups ? (
                <div className="p-6 text-center text-slate-500 text-xs">
                  Loading panel groups...
                </div>
              ) : groupsList.length === 0 ? (
                <div className="p-6 text-center text-slate-400 text-xs">
                  No contact groups found in panel.
                </div>
              ) : (
                groupsList.map((grp: any, idx: number) => {
                  const gKey = String(
                    grp.id ?? grp.groupId ?? grp.name ?? idx
                  );
                  const gName =
                    grp.name || grp.groupName || `Group ${idx + 1}`;
                  const countLabel =
                    typeof grp.contactCount === "number"
                      ? `${grp.contactCount} contacts`
                      : Array.isArray(grp.contacts)
                        ? `${grp.contacts.length} contacts`
                        : "";

                  return (
                    <label
                      key={gKey}
                      className="flex items-center justify-between p-3 border border-slate-200 rounded-xl hover:bg-emerald-50/40 cursor-pointer"
                    >
                      <div className="flex items-center space-x-2.5">
                        <input
                          type="checkbox"
                          checked={selectedGroupIds.includes(gKey)}
                          onChange={() => toggleGroupSelection(gKey)}
                          className="accent-emerald-600"
                        />
                        <span className="font-bold text-slate-900">{gName}</span>
                      </div>
                      {countLabel && (
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {countLabel}
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowGroupsModal(false)}
                className="bg-[#f3f7f5] hover:bg-slate-100 text-slate-700 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer border border-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  addingGroupContacts || selectedGroupIds.length === 0
                }
                onClick={handleLoadSelectedGroupContacts}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl text-xs cursor-pointer disabled:opacity-50"
              >
                {addingGroupContacts ? "Loading..." : "Proceed"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full space-y-4 relative overflow-hidden">
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={{
                background:
                  "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
              }}
            />
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-950 text-sm">Select File</h3>
              <button
                onClick={() => {
                  setPendingFileData(null);
                  setShowUploadModal(false);
                }}
                className="text-slate-400 font-bold px-2 py-1 hover:bg-[#f3f7f5] rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <label className="block font-black text-slate-700 text-[10px] uppercase tracking-wider">
                UPLOAD FORMAT
              </label>
              <select
                value={uploadType}
                onChange={(e) => {
                  setUploadType(e.target.value);
                  setPendingFileData(null);
                }}
                className={`${inputBase} font-semibold`}
              >
                <option value="Single Number Column">
                  Single Number Column
                </option>
                <option value="Multiple Data Columns">
                  Multiple Data Columns
                </option>
              </select>

              <div className="bg-amber-50/75 border border-amber-200 rounded-xl p-3 text-[11px] text-slate-700 space-y-1">
                <div>
                  <span className="font-bold text-amber-900">
                    Single Number List:
                  </span>{" "}
                  File must contain only one column named{" "}
                  <span className="font-mono font-bold">number</span> with phone
                  numbers.
                </div>
                <div>
                  <span className="font-bold text-[#043629]">
                    Multiple Data Columns:
                  </span>{" "}
                  File can include multiple data columns and a{" "}
                  <span className="font-mono font-bold">number</span> column.
                </div>
              </div>

              <div className="border-2 border-dashed border-emerald-300 rounded-2xl p-6 text-center bg-[#f3f7f5] hover:bg-emerald-50/60 transition cursor-pointer relative">
                <input
                  type="file"
                  accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileSelect(e.target.files[0]);
                      e.target.value = "";
                    }
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <div className="text-[#043629] font-extrabold text-xs mb-1">
                  📁 Browse File
                </div>
                <div className="text-slate-500 text-[10px]">
                  Supports .csv, .xlsx, .xls files
                </div>
              </div>

              {pendingFileData && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="font-bold text-emerald-950">
                    {pendingFileData.fullFileName}
                  </div>
                  <div className="h-1.5 w-full bg-emerald-200 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-600 w-full" />
                  </div>
                  <div className="text-slate-700 font-mono text-[11px] pt-1 tabular-nums">
                    <span className="font-bold">Overall Totals:</span> Total
                    Rows: {pendingFileData.totalRows} | Duplicates:{" "}
                    {pendingFileData.duplicatesCount} | Unsubscribed:{" "}
                    {pendingFileData.unsubscribedCount}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => {
                  setPendingFileData(null);
                  setShowUploadModal(false);
                }}
                className="bg-[#f3f7f5] hover:bg-slate-100 text-slate-700 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer border border-slate-200"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!pendingFileData}
                onClick={handleProceedUploadedFile}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-5 py-2 rounded-xl text-xs cursor-pointer disabled:opacity-50"
              >
                Proceed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CampaignsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-500 font-semibold">
          Loading Campaigns...
        </div>
      }
    >
      <CampaignsContent />
    </Suspense>
  );
}