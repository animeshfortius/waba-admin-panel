"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  Suspense,
} from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";

interface SchemaColumn {
  key: string;
  label: string;
  screenTitle?: string;
  optionsMap?: Record<string, string>;
  aliases: string[];
}

interface FlowRecord {
  id: string;
  metaFlowId?: string | null;
  name: string;
  status: string;
  wabaId?: string | null;
}

interface OnboardedNumberOption {
  id: string;
  wabaId: string;
  phoneNumberId?: string | null;
  displayPhone?: string;
  displayName?: string;
  label: string;
}

interface FlowResponseItem {
  id: string;
  flowId?: string | null;
  metaFlowId?: string | null;
  flowName?: string;
  templateName?: string;
  wabaNumber?: string;
  wabaId?: string | null;
  wabaDisplayName?: string;
  phoneNumberId?: string | null;
  customerPhone?: string;
  customerName?: string | null;
  rawJson?: string;
  parsedData?: Record<string, any> | string | null;
  revertCount?: number;
  lastRevertText?: string | null;
  lastRevertAt?: string | null;
  createdAt: string;
}

const DB_META_KEYS = new Set([
  "id",
  "flowid",
  "metaflowid",
  "wabaid",
  "phonenumberid",
  "customerphone",
  "customername",
  "flowname",
  "templatename",
  "createdat",
  "version",
]);

const FLOW_TRACE_KEYS = new Set(["screen", "flow_token"]);

function parseResponseObject(
  parsedData: FlowResponseItem["parsedData"],
  rawJson?: string
): Record<string, any> {
  if (parsedData && typeof parsedData === "object" && !Array.isArray(parsedData)) {
    return parsedData;
  }
  const candidates = [
    typeof parsedData === "string" ? parsedData : "",
    typeof rawJson === "string" ? rawJson : "",
  ];
  for (const raw of candidates) {
    let current = raw.trim();
    if (!current) continue;
    for (let i = 0; i < 3; i++) {
      try {
        const parsed = JSON.parse(current);
        if (typeof parsed === "string") {
          current = parsed.trim();
          continue;
        }
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
        break;
      } catch {
        break;
      }
    }
  }
  return {};
}

function formatKeyLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function extractFirstUrl(text: string): string | null {
  const match = String(text || "").match(
    /(https?:\/\/[^\s)]+|\/api\/uploads\/[^\s)]+|\/uploads\/[^\s)]+)/i
  );
  return match ? match[1] : null;
}

function formatFieldDisplayValue(val: unknown): string {
  if (val === undefined || val === null) return "";
  if (
    typeof val === "string" ||
    typeof val === "number" ||
    typeof val === "boolean"
  ) {
    return String(val);
  }
  if (Array.isArray(val)) {
    return val
      .map((item) => formatFieldDisplayValue(item))
      .filter(Boolean)
      .join(", ");
  }
  if (typeof val === "object") {
    const obj = val as Record<string, any>;
    const fileName = String(obj.fileName || obj.name || obj.title || "").trim();
    const url = String(obj.url || obj.fileUrl || obj.link || "").trim();
    if (fileName && url) return `${fileName} (${url})`;
    if (fileName) return fileName;
    if (url) return url;
    try {
      return JSON.stringify(obj);
    } catch {
      return "";
    }
  }
  return String(val);
}

function renderFormattedValueNode(text: string) {
  const clean = String(text || "");
  const url = extractFirstUrl(clean);
  if (!url) {
    return <span>{clean}</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span>{clean}</span>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-emerald-700 hover:text-[#043629] underline font-bold text-[10px]"
      >
        Open Link ↗
      </a>
    </span>
  );
}

function formatRawJsonForModal(
  raw?: string,
  fallbackObj?: Record<string, any>
): string {
  const source = raw || JSON.stringify(fallbackObj || {}, null, 2);
  let current = String(source || "").trim();
  for (let i = 0; i < 3; i++) {
    try {
      const parsed = JSON.parse(current);
      if (typeof parsed === "string") {
        current = parsed.trim();
        continue;
      }
      return JSON.stringify(parsed, null, 2);
    } catch {
      return current;
    }
  }
  return current;
}

function escapeXml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function downloadExcelReportFile(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: string[][]
) {
  const headerXml = `<Row ss:StyleID="Header">${headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join("")}</Row>`;

  const bodyXml = rows
    .map(
      (row) =>
        `<Row>${row
          .map(
            (cell) =>
              `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`
          )
          .join("")}</Row>`
    )
    .join("\n");

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center" ss:WrapText="1"/>
   <Font ss:FontName="Calibri" ss:Size="11"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#043629" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${escapeXml(sheetName.slice(0, 30) || "Flow Report")}">
  <Table>
   ${headerXml}
   ${bodyXml}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob(["\uFEFF", workbookXml], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

function FlowReportContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialFlowId = searchParams.get("flowId") || "";
  const initialMetaFlowId = searchParams.get("metaFlowId") || "";
  const initialWabaId = searchParams.get("wabaId") || "";

  const [onboardedNumbers, setOnboardedNumbers] = useState<
    OnboardedNumberOption[]
  >([]);
  const [selectedNumberKey, setSelectedNumberKey] = useState<string>("");
  const [flows, setFlows] = useState<FlowRecord[]>([]);
  const [selectedFlow, setSelectedFlow] = useState<FlowRecord | null>(null);
  const [schemaColumns, setSchemaColumns] = useState<SchemaColumn[]>([]);
  const [activeFlowId, setActiveFlowId] = useState<string>(initialFlowId);
  const [responses, setResponses] = useState<FlowResponseItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(false);
  const [searchText, setSearchText] = useState<string>("");
  const [revertFilter, setRevertFilter] = useState<
    "ALL" | "REVERTED" | "PENDING"
  >("ALL");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const [jsonModalOpen, setJsonModalOpen] = useState<boolean>(false);
  const [jsonModalTitle, setJsonModalTitle] = useState<string>("");
  const [jsonModalBody, setJsonModalBody] = useState<string>("");
  const [copiedJson, setCopiedJson] = useState<boolean>(false);

  const activeFlowIdRef = useRef<string>(activeFlowId);
  activeFlowIdRef.current = activeFlowId;

  const selectedNumberKeyRef = useRef<string>(selectedNumberKey);
  selectedNumberKeyRef.current = selectedNumberKey;

  const onboardedNumbersRef = useRef<OnboardedNumberOption[]>(onboardedNumbers);
  onboardedNumbersRef.current = onboardedNumbers;

  const cardBase =
    "bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

  const activeNumberObj = useMemo(() => {
    if (!selectedNumberKey) return null;
    return (
      onboardedNumbers.find(
        (n) => (n.phoneNumberId || n.wabaId || n.id) === selectedNumberKey
      ) || null
    );
  }, [onboardedNumbers, selectedNumberKey]);

  const loadReport = useCallback(
    async (opts?: { flowId?: string; numberKey?: string; silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      setErrorMsg("");
      try {
        const params = new URLSearchParams();
        const fId =
          opts?.flowId !== undefined ? opts.flowId : activeFlowIdRef.current;
        const nKey =
          opts?.numberKey !== undefined
            ? opts.numberKey
            : selectedNumberKeyRef.current;

        const chosenNumber = nKey
          ? onboardedNumbersRef.current.find(
              (n) => (n.phoneNumberId || n.wabaId || n.id) === nKey
            )
          : null;

        if (fId) params.set("flowId", fId);
        else if (initialMetaFlowId) params.set("metaFlowId", initialMetaFlowId);

        if (chosenNumber?.wabaId) {
          params.set("wabaId", chosenNumber.wabaId);
        } else if (!nKey && initialWabaId) {
          params.set("wabaId", initialWabaId);
        }

        if (chosenNumber?.phoneNumberId) {
          params.set("phoneNumberId", chosenNumber.phoneNumberId);
        }

        const res = await fetch(
          `/api/automation/flows/report?${params.toString()}`,
          { cache: "no-store", credentials: "include" }
        );
        const data = await res.json();
        if (!res.ok || !data?.success) {
          setErrorMsg(data?.error || "Failed to load flow report.");
          return;
        }

        const numbersList: OnboardedNumberOption[] = Array.isArray(
          data.onboardedNumbers
        )
          ? data.onboardedNumbers
          : [];
        setOnboardedNumbers(numbersList);
        onboardedNumbersRef.current = numbersList;

        if (
          !nKey &&
          opts?.numberKey === undefined &&
          initialWabaId &&
          numbersList.length > 0
        ) {
          const matchedInitial = numbersList.find(
            (n) => String(n.wabaId || "").trim() === initialWabaId.trim()
          );
          if (matchedInitial) {
            const matchedKey =
              matchedInitial.phoneNumberId ||
              matchedInitial.wabaId ||
              matchedInitial.id;
            setSelectedNumberKey(matchedKey);
            selectedNumberKeyRef.current = matchedKey;
          }
        }

        setFlows(Array.isArray(data.flows) ? data.flows : []);
        setSelectedFlow(data.selectedFlow || null);
        setSchemaColumns(
          Array.isArray(data.schemaColumns) ? data.schemaColumns : []
        );

        if (!fId && data.selectedFlow?.id) {
          setActiveFlowId(data.selectedFlow.id);
          activeFlowIdRef.current = data.selectedFlow.id;
        }

        setResponses(Array.isArray(data.responses) ? data.responses : []);
      } catch {
        setErrorMsg("Network error while loading flow report.");
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [initialMetaFlowId, initialWabaId]
  );

  useEffect(() => {
    setActiveFlowId(initialFlowId);
    activeFlowIdRef.current = initialFlowId;

    if (!initialWabaId) {
      setSelectedNumberKey("");
      selectedNumberKeyRef.current = "";
    } else if (onboardedNumbersRef.current.length > 0) {
      const matched = onboardedNumbersRef.current.find(
        (n) => String(n.wabaId || "").trim() === initialWabaId.trim()
      );
      if (matched) {
        const key = matched.phoneNumberId || matched.wabaId || matched.id;
        setSelectedNumberKey(key);
        selectedNumberKeyRef.current = key;
      }
    }

    loadReport({
      flowId: initialFlowId,
      numberKey: initialWabaId ? undefined : "",
      silent: false,
    });
  }, [initialFlowId, initialMetaFlowId, initialWabaId, loadReport]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      loadReport({ silent: true });
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh, loadReport]);

  const parsedResponsesMap = useMemo(() => {
    const map = new Map<string, Record<string, any>>();
    for (const r of responses) {
      map.set(r.id, parseResponseObject(r.parsedData, r.rawJson));
    }
    return map;
  }, [responses]);

  const reportColumns = useMemo(() => {
    const cols: SchemaColumn[] = [...schemaColumns];
    const seen = new Set(cols.map((c) => c.key.toLowerCase()));

    for (const r of responses) {
      const obj = parsedResponsesMap.get(r.id) || {};
      for (const k of Object.keys(obj)) {
        const lk = k.toLowerCase();
        if (DB_META_KEYS.has(lk) || FLOW_TRACE_KEYS.has(lk)) continue;
        const alreadyCovered = cols.some((c) =>
          c.aliases.some((a) => a.toLowerCase() === lk)
        );
        if (!alreadyCovered && !seen.has(lk)) {
          seen.add(lk);
          cols.push({
            key: k,
            label: formatKeyLabel(k),
            aliases: [k],
          });
        }
      }
    }

    return cols;
  }, [schemaColumns, responses, parsedResponsesMap]);

  const getFilledValue = (
    parsedObj: Record<string, any>,
    col: SchemaColumn
  ): string => {
    for (const alias of col.aliases) {
      const formatted = formatFieldDisplayValue(parsedObj[alias]).trim();
      if (formatted !== "") {
        return formatted;
      }
    }

    const lowerAliases = col.aliases
      .map((a) => a.toLowerCase())
      .filter(Boolean);
    for (const [k, val] of Object.entries(parsedObj)) {
      const formatted = formatFieldDisplayValue(val).trim();
      if (formatted === "") {
        continue;
      }
      const lk = k.toLowerCase();
      if (
        lowerAliases.some(
          (al) =>
            lk === al ||
            lk.endsWith(`_${al}`) ||
            lk.startsWith(`${al}_`)
        )
      ) {
        return formatted;
      }
    }

    return "-";
  };

  const getCustomerEntries = (
    parsedObj: Record<string, any>
  ): { field: string; value: string; isTrace: boolean }[] => {
    const entries: { field: string; value: string; isTrace: boolean }[] = [];
    const usedKeys = new Set<string>();

    for (const col of reportColumns) {
      const val = getFilledValue(parsedObj, col);
      if (val !== "-") {
        entries.push({ field: col.label, value: val, isTrace: false });
        for (const a of col.aliases) usedKeys.add(a.toLowerCase());
      }
    }

    for (const [k, v] of Object.entries(parsedObj)) {
      const lk = k.toLowerCase();
      if (DB_META_KEYS.has(lk)) continue;
      if (usedKeys.has(lk)) continue;
      const formatted = formatFieldDisplayValue(v).trim();
      if (formatted === "") continue;
      entries.push({
        field: formatKeyLabel(k),
        value: formatted,
        isTrace: FLOW_TRACE_KEYS.has(lk),
      });
    }

    return entries;
  };

  const resolveRowWabaNumber = useCallback(
    (r: FlowResponseItem) => {
      if (r.wabaNumber && r.wabaNumber !== "-") return r.wabaNumber;
      const match = onboardedNumbers.find(
        (n) =>
          (r.phoneNumberId && n.phoneNumberId === r.phoneNumberId) ||
          (r.wabaId && n.wabaId === r.wabaId)
      );
      return match?.displayPhone || activeNumberObj?.displayPhone || "-";
    },
    [onboardedNumbers, activeNumberObj]
  );

  const resolveRowWabaId = useCallback(
    (r: FlowResponseItem) => {
      if (r.wabaId && r.wabaId !== "-") return r.wabaId;
      const match = onboardedNumbers.find(
        (n) =>
          (r.phoneNumberId && n.phoneNumberId === r.phoneNumberId) ||
          (r.wabaId && n.wabaId === r.wabaId)
      );
      return match?.wabaId || activeNumberObj?.wabaId || initialWabaId || "-";
    },
    [onboardedNumbers, activeNumberObj, initialWabaId]
  );

  const filteredResponses = useMemo(() => {
    return responses.filter((r) => {
      const q = searchText.trim().toLowerCase();
      const obj = parsedResponsesMap.get(r.id) || {};

      const matchesSearch =
        !q ||
        String(r.flowName || "").toLowerCase().includes(q) ||
        String(r.templateName || "").toLowerCase().includes(q) ||
        String(r.customerPhone || "").toLowerCase().includes(q) ||
        String(resolveRowWabaNumber(r)).toLowerCase().includes(q) ||
        String(resolveRowWabaId(r)).toLowerCase().includes(q) ||
        String(r.lastRevertText || "").toLowerCase().includes(q) ||
        Object.values(obj).some((v) =>
          formatFieldDisplayValue(v).toLowerCase().includes(q)
        );

      const hasRevert = Boolean(r.lastRevertText);
      const matchesRevert =
        revertFilter === "ALL" ||
        (revertFilter === "REVERTED" && hasRevert) ||
        (revertFilter === "PENDING" && !hasRevert);

      return matchesSearch && matchesRevert;
    });
  }, [
    responses,
    parsedResponsesMap,
    searchText,
    revertFilter,
    resolveRowWabaNumber,
    resolveRowWabaId,
  ]);

  const totalSubmissions = responses.length;
  const revertedCount = responses.filter((r) => Boolean(r.lastRevertText)).length;
  const pendingRevertCount = totalSubmissions - revertedCount;

  const buildExportDataset = () => {
    const headers = [
      "Sr No",
      "WABA Number",
      "WABA ID",
      "Flow Name",
      "Published Template",
      "Customer Number",
      "Customer Input & Selected Options",
      ...reportColumns.map((c) => c.label),
      "Submitted At",
      "Customer Revert",
      "Revert Time",
    ];

    const rows = filteredResponses.map((r, index) => {
      const parsedObj = parsedResponsesMap.get(r.id) || {};
      const entries = getCustomerEntries(parsedObj);
      const summaryText =
        entries.length > 0
          ? entries.map((e) => `${e.field}: ${e.value}`).join(" | ")
          : "No form fields captured";
      const filledCols = reportColumns.map((col) =>
        getFilledValue(parsedObj, col)
      );

      return [
        String(index + 1),
        resolveRowWabaNumber(r),
        resolveRowWabaId(r),
        r.flowName || selectedFlow?.name || "WhatsApp Flow",
        r.templateName || "Flow Template",
        r.customerPhone || "-",
        summaryText,
        ...filledCols,
        new Date(r.createdAt).toLocaleString(),
        r.lastRevertText || "No revert yet",
        r.lastRevertAt ? new Date(r.lastRevertAt).toLocaleString() : "-",
      ];
    });

    return { headers, rows };
  };

  const handleDownloadExcel = () => {
    if (filteredResponses.length === 0) return;
    const { headers, rows } = buildExportDataset();
    const safeName = (selectedFlow?.name || "WhatsApp_Flow").replace(
      /[^a-zA-Z0-9_-]+/g,
      "_"
    );
    downloadExcelReportFile(
      `${safeName}_Report.xls`,
      selectedFlow?.name || "Flow Report",
      headers,
      rows
    );
  };

  const handleDownloadCsv = () => {
    if (filteredResponses.length === 0) return;
    const { headers, rows } = buildExportDataset();
    const escapeCsv = (val: unknown) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const csv = [
      headers.map(escapeCsv).join(","),
      ...rows.map((r) => r.map(escapeCsv).join(",")),
    ].join("\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = (selectedFlow?.name || "WhatsApp_Flow").replace(
      /[^a-zA-Z0-9_-]+/g,
      "_"
    );
    a.download = `${safeName}_Report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAllJson = () => {
    if (filteredResponses.length === 0) return;
    const payload = filteredResponses.map((r) => ({
      id: r.id,
      wabaNumber: resolveRowWabaNumber(r),
      wabaId: resolveRowWabaId(r),
      flowName: r.flowName,
      templateName: r.templateName,
      customerPhone: r.customerPhone,
      submittedAt: r.createdAt,
      customerInputsAndOptions: parsedResponsesMap.get(r.id) || {},
      customerRevert: r.lastRevertText || null,
      revertAt: r.lastRevertAt || null,
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = (selectedFlow?.name || "WhatsApp_Flow").replace(
      /[^a-zA-Z0-9_-]+/g,
      "_"
    );
    a.download = `${safeName}_Responses.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="w-full max-w-none min-w-0 min-h-screen bg-[#f3f7f5] text-xs text-slate-900"
      style={headingFont}
    >
      <header className="sticky top-0 z-30 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur relative overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="flex w-full flex-col gap-3 px-4 py-3.5 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              <Link href="/dashboard" className="hover:text-[#043629]">
                Dashboard
              </Link>
              <span>›</span>
              <Link href="/dashboard/automation" className="hover:text-[#043629]">
                Automation
              </Link>
              <span>›</span>
              <Link
                href="/dashboard/automation/flows"
                className="hover:text-[#043629]"
              >
                WhatsApp Flows
              </Link>
              <span>›</span>
              <span className="text-[#043629]">Flow Report</span>
            </div>
            <h1 className="mt-1 text-lg sm:text-xl font-black tracking-tight text-slate-950">
              WhatsApp Flow Detailed Report
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-500">
              WABA Number, WABA ID, customer ne kis field/option mein kya likha/chuna aur customer revert — Excel, CSV ya API JSON mein download karein.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold font-mono text-emerald-800 tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              {filteredResponses.length} Responses
            </span>
            <button
              type="button"
              onClick={handleDownloadExcel}
              disabled={filteredResponses.length === 0}
              className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
            >
              Download Excel
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={filteredResponses.length === 0}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
            >
              Download CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadAllJson}
              disabled={filteredResponses.length === 0}
              className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-800 font-extrabold px-3 py-2 rounded-xl cursor-pointer disabled:opacity-50"
            >
              API JSON
            </button>
            <button
              type="button"
              onClick={() => setAutoRefresh((prev) => !prev)}
              className={`border font-extrabold px-3 py-2 rounded-xl cursor-pointer ${
                autoRefresh
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {autoRefresh ? "Auto-Refresh: ON" : "Auto-Refresh: OFF"}
            </button>
            <button
              type="button"
              onClick={() => loadReport({ silent: false })}
              disabled={loading}
              className="border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#043629] font-extrabold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
            <Link
              href="/dashboard/automation/flows"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-[#f3f7f5] px-3.5 py-2 text-xs font-extrabold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-950"
            >
              ← Back to Flows
            </Link>
          </div>
        </div>
      </header>

      <div className="space-y-4 w-full max-w-none px-4 py-5 sm:px-6">
        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 font-bold">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className={`${cardBase} p-4 transition hover:-translate-y-0.5 hover:border-emerald-400`}>
            <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
              Total Flow Responses
            </div>
            <div className="text-2xl font-black text-slate-950 mt-1 tabular-nums">
              {totalSubmissions}
            </div>
          </div>
          <div className={`${cardBase} p-4 transition hover:-translate-y-0.5 hover:border-emerald-400`}>
            <div className="text-[10px] font-black text-emerald-700 uppercase tracking-wider">
              Customer Reverted
            </div>
            <div className="text-2xl font-black text-[#043629] mt-1 tabular-nums">
              {revertedCount}
            </div>
          </div>
          <div className={`${cardBase} p-4 transition hover:-translate-y-0.5 hover:border-emerald-400`}>
            <div className="text-[10px] font-black text-amber-700 uppercase tracking-wider">
              Awaiting Revert
            </div>
            <div className="text-2xl font-black text-amber-700 mt-1 tabular-nums">
              {pendingRevertCount}
            </div>
          </div>
        </div>

        <div className={`${cardBase} p-5 space-y-4 relative overflow-hidden`}>
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{
              background:
                "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
            }}
          />
          <div className="flex flex-wrap items-end justify-between gap-3 pt-0.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">
                  Onboarded Numbers (This Account)
                </label>
                <select
                  value={selectedNumberKey}
                  onChange={(e) => {
                    const nextKey = e.target.value;
                    setSelectedNumberKey(nextKey);
                    selectedNumberKeyRef.current = nextKey;
                    setActiveFlowId("");
                    activeFlowIdRef.current = "";
                    loadReport({ flowId: "", numberKey: nextKey, silent: false });
                  }}
                  className="border border-slate-200 rounded-xl px-3.5 py-2 bg-[#f3f7f5] font-bold text-slate-800 min-w-[260px] focus:bg-white focus:outline-none focus:border-emerald-600"
                >
                  <option value="">All Onboarded Numbers</option>
                  {onboardedNumbers.map((num) => {
                    const key = num.phoneNumberId || num.wabaId || num.id;
                    return (
                      <option key={key} value={key}>
                        {num.label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">
                  Select WhatsApp Flow
                </label>
                <select
                  value={activeFlowId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setActiveFlowId(nextId);
                    activeFlowIdRef.current = nextId;
                    router.replace(
                      `/dashboard/automation/flows/report${
                        nextId ? `?flowId=${encodeURIComponent(nextId)}` : ""
                      }${
                        activeNumberObj?.wabaId
                          ? `${nextId ? "&" : "?"}wabaId=${encodeURIComponent(
                              activeNumberObj.wabaId
                            )}`
                          : ""
                      }`
                    );
                    loadReport({
                      flowId: nextId,
                      numberKey: selectedNumberKeyRef.current,
                      silent: false,
                    });
                  }}
                  className="border border-slate-200 rounded-xl px-3.5 py-2 bg-[#f3f7f5] font-bold text-slate-800 min-w-[220px] focus:bg-white focus:outline-none focus:border-emerald-600"
                >
                  {flows.length === 0 ? (
                    <option value="">No Flows Found</option>
                  ) : (
                    flows.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.status})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">
                  Search Filled Details / WABA / Revert
                </label>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Name, option, number, revert..."
                  className="border border-slate-200 rounded-xl px-3.5 py-2 w-60 bg-[#f3f7f5] text-slate-800 focus:bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">
                  Revert Filter
                </label>
                <select
                  value={revertFilter}
                  onChange={(e) =>
                    setRevertFilter(
                      e.target.value as "ALL" | "REVERTED" | "PENDING"
                    )
                  }
                  className="border border-slate-200 rounded-xl px-3.5 py-2 bg-[#f3f7f5] font-bold text-slate-700 focus:bg-white focus:outline-none focus:border-emerald-600"
                >
                  <option value="ALL">All Submissions</option>
                  <option value="REVERTED">Reverted Only</option>
                  <option value="PENDING">No Revert Yet</option>
                </select>
              </div>
            </div>

            {selectedFlow && (
              <div className="text-[11px] font-extrabold text-[#043629] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                Flow: {selectedFlow.name}
              </div>
            )}
          </div>

          {loading && responses.length === 0 ? (
            <div className="py-12 text-center font-semibold text-slate-400">
              Loading flow report...
            </div>
          ) : filteredResponses.length === 0 ? (
            <div className="py-12 text-center font-medium text-slate-400">
              No responses found for this flow yet.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-[#f3f7f5] text-[#043629] border-b border-slate-200">
                    <th className="py-2.5 px-3 font-black">#</th>
                    <th className="py-2.5 px-3 font-black">WABA Number &amp; ID</th>
                    <th className="py-2.5 px-3 font-black">Flow &amp; Template</th>
                    <th className="py-2.5 px-3 font-black">Sender Number</th>
                    <th className="py-2.5 px-3 font-black">
                      Customer Filled Inputs / Selected Options
                    </th>
                    {reportColumns.map((col) => (
                      <th key={col.key} className="py-2.5 px-3 font-black">
                        {col.label}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 font-black">Submitted At</th>
                    <th className="py-2.5 px-3 font-black">Customer Revert</th>
                    <th className="py-2.5 px-3 font-black text-right">API / JSON</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 bg-white">
                  {filteredResponses.map((r, idx) => {
                    const parsedObj = parsedResponsesMap.get(r.id) || {};
                    const rawFormatted = formatRawJsonForModal(
                      r.rawJson,
                      parsedObj
                    );
                    const wabaNum = resolveRowWabaNumber(r);
                    const wabaCode = resolveRowWabaId(r);
                    const entries = getCustomerEntries(parsedObj);
                    const hasFormInputs = entries.some((e) => !e.isTrace);

                    return (
                      <tr key={r.id} className="hover:bg-emerald-50/35 align-top">
                        <td className="py-2.5 px-3 font-bold text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-bold text-slate-950 font-mono">
                            {wabaNum}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            WABA ID: {wabaCode}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-bold text-slate-950">
                            {r.flowName || selectedFlow?.name || "WhatsApp Flow"}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Template: {r.templateName || "Flow Template"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {r.customerPhone || "-"}
                        </td>
                        <td className="py-2.5 px-3 min-w-[240px] max-w-[320px]">
                          {entries.length > 0 ? (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap gap-1.5">
                                {entries.map((item, i) => (
                                  <span
                                    key={i}
                                    className={`inline-block border rounded-lg px-2 py-1 text-[10px] ${
                                      item.isTrace
                                        ? "bg-amber-50 border-amber-200 text-amber-900"
                                        : "bg-emerald-50 border-emerald-200 text-[#043629]"
                                    }`}
                                  >
                                    <span className="font-bold opacity-80">
                                      {item.field}:
                                    </span>{" "}
                                    <span className="font-semibold">
                                      {renderFormattedValueNode(item.value)}
                                    </span>
                                  </span>
                                ))}
                              </div>
                              {!hasFormInputs && (
                                <div className="text-[10px] text-amber-700 font-medium">
                                  Flow footer payload mein form fields attach nahi hain — sirf screen/token aaya hai.
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">
                              No field data captured
                            </span>
                          )}
                        </td>
                        {reportColumns.map((col) => (
                          <td
                            key={col.key}
                            className="py-2.5 px-3 font-semibold text-slate-800 max-w-[200px] break-words"
                          >
                            {renderFormattedValueNode(
                              getFilledValue(parsedObj, col)
                            )}
                          </td>
                        ))}
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap tabular-nums">
                          {new Date(r.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 max-w-[240px]">
                          {r.lastRevertText ? (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 text-emerald-950 space-y-1">
                              <div className="font-semibold break-words">
                                {r.lastRevertText}
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[10px] text-emerald-700">
                                <span className="tabular-nums">
                                  {r.lastRevertAt
                                    ? new Date(r.lastRevertAt).toLocaleString()
                                    : ""}
                                </span>
                                <Link
                                  href={`/dashboard/chats?phone=${encodeURIComponent(
                                    r.customerPhone || ""
                                  )}`}
                                  className="font-bold underline hover:text-[#043629]"
                                >
                                  Open Chat ({r.revertCount || 1})
                                </Link>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">No revert yet</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setCopiedJson(false);
                              setJsonModalTitle(
                                `API Payload JSON — ${r.customerPhone || r.id}`
                              );
                              setJsonModalBody(rawFormatted);
                              setJsonModalOpen(true);
                            }}
                            className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 hover:border-emerald-300 text-[#043629] font-extrabold px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            JSON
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
      </div>

      {jsonModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden relative">
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={{
                background:
                  "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
              }}
            />
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950">
                {jsonModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-3">
              <pre className="bg-[#043629] text-emerald-200 rounded-xl p-4 text-[11px] font-mono max-h-[380px] overflow-auto">
                {jsonModalBody}
              </pre>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(jsonModalBody);
                      setCopiedJson(true);
                      setTimeout(() => setCopiedJson(false), 2000);
                    } catch {
                      setErrorMsg("Clipboard copy failed. Please copy manually.");
                    }
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
                >
                  {copiedJson ? "Copied ✓" : "Copy JSON"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([jsonModalBody], {
                      type: "application/json;charset=utf-8;",
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    const safeName = (
                      selectedFlow?.name || "WhatsApp_Flow"
                    ).replace(/[^a-zA-Z0-9_-]+/g, "_");
                    a.download = `${safeName}_response_${Date.now()}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-800 font-extrabold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Download .json
                </button>
                <button
                  type="button"
                  onClick={() => setJsonModalOpen(false)}
                  className="border border-slate-200 bg-white hover:bg-[#f3f7f5] text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppFlowReportPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-slate-400">
          Loading Flow Report...
        </div>
      }
    >
      <FlowReportContent />
    </Suspense>
  );
}