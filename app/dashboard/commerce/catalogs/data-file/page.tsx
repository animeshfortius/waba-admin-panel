"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CloudUpload, Download, Info, FileSpreadsheet, X } from "lucide-react";

interface CatalogOption {
  id: string;
  name: string;
  metaCatalogId: string;
}

const SAMPLE_CSV =
  "id,title,description,price,currency,image_link,link,availability,condition,brand\nSKU_101,Sample Product,Demo catalog item,499,INR,https://via.placeholder.com/600,https://waba.fortius.in.net,in stock,new,Fortius";

export default function CatalogDataFilePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [catalogs, setCatalogs] = useState<CatalogOption[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState("");
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/catalogs/sync", { cache: "no-store", credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.catalogs)) {
          setCatalogs(d.catalogs);
          if (d.catalogs[0]?.id) setSelectedCatalogId(d.catalogs[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError("");
    setFileName(file.name);
    setCsvText(await file.text());
  };

  const clearFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFileName("");
    setCsvText("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample_catalog_feed.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async () => {
    if (!selectedCatalogId || !csvText.trim()) {
      setError("Please select a catalog and upload a CSV/TSV file.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/catalogs/feeds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          catalogId: selectedCatalogId,
          fileName: fileName || "catalog_feed.csv",
          csvText,
        }),
      });
      const data = await res.json();
      if (data.success) {
        router.push("/dashboard/commerce/catalogs");
      } else {
        setError(data.error || "Feed upload failed.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cardBase =
    "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

  const rowCount = csvText.trim()
    ? Math.max(0, csvText.trim().split(/\r?\n/).length - 1)
    : 0;

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 space-y-4 text-xs text-slate-900"
      style={headingFont}
    >
      <div
        className={`${cardBase} px-5 py-4 relative overflow-hidden flex items-center gap-3`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <Link
          href="/dashboard/commerce/catalogs"
          className="w-8 h-8 rounded-xl bg-[#f3f7f5] border border-slate-200 flex items-center justify-center text-[#043629] hover:bg-emerald-50 transition pt-0.5"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="pt-0.5">
          <h1 className="text-base font-black text-slate-950 tracking-tight">
            Add products via Data file
          </h1>
          <div className="text-[11px] text-slate-500">
            WA Catalogue › Add products via Data file
          </div>
        </div>
      </div>

      <div className={`max-w-3xl mx-auto ${cardBase} p-6 space-y-5`}>
        <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200/90 px-4 py-3 text-xs text-[#043629] font-medium">
          <Info className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>
            Currently only Commerce Manager format is supported for data file upload.
          </span>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-extrabold text-[#043629]">
            Select Catalog
          </label>
          <select
            value={selectedCatalogId}
            onChange={(e) => setSelectedCatalogId(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
          >
            {catalogs.length === 0 ? (
              <option value="">No catalogues found</option>
            ) : (
              catalogs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.metaCatalogId})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-[#043629]">
              Choose how to upload your file
            </label>
            <button
              type="button"
              onClick={downloadSample}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-[#043629] hover:underline cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Sample Files</span>
            </button>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-emerald-300/90 bg-[#f3f7f5]/80 rounded-2xl p-10 text-center cursor-pointer hover:bg-emerald-50/70 hover:border-[#043629]/50 transition space-y-2.5"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-100/80 border border-emerald-200 flex items-center justify-center mx-auto">
              <CloudUpload className="w-6 h-6 text-[#043629]" />
            </div>
            <div className="text-xs font-extrabold text-slate-950">
              {fileName ? `Selected: ${fileName}` : "Drag and drop your file"}
            </div>
            <div className="text-[11px] text-slate-500">
              Or choose file from your device • CSV or TSV up to 100 MB
            </div>
            {fileName && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-bold text-[#043629] tabular-nums">
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>{rowCount} product row(s) detected</span>
                <button
                  type="button"
                  onClick={clearFile}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="Clear file"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,text/csv,text/tab-separated-values"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
          <Link
            href="/dashboard/commerce/catalogs"
            className="px-4 py-2 text-xs font-bold border border-slate-200 bg-[#f3f7f5] rounded-xl text-slate-700 hover:bg-emerald-50 transition"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="px-5 py-2 text-xs font-extrabold rounded-xl bg-[#043629] text-white hover:bg-[#064e3b] disabled:opacity-50 cursor-pointer transition"
          >
            {submitting ? "Uploading..." : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}