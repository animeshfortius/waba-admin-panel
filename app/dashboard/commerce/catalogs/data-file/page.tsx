"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CloudUpload, Download, Info } from "lucide-react";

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

  return (
    <div className="min-h-screen bg-[#f4f7f6] p-5 space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5">
        <Link
          href="/dashboard/commerce/catalogs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Add products via Data file</span>
        </Link>
        <div className="text-[11px] text-slate-400 mt-0.5">
          WA Catalogue › Add products via Data file
        </div>
      </div>

      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-800">
          <Info className="w-4 h-4 shrink-0" />
          <span>Currently only Commerce Manager format is supported for data file upload.</span>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">Select Catalog</label>
          <select
            value={selectedCatalogId}
            onChange={(e) => setSelectedCatalogId(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs bg-white"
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
            <label className="text-xs font-semibold text-slate-700">
              Choose how to upload your file
            </label>
            <button
              type="button"
              onClick={downloadSample}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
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
            className="border-2 border-dashed border-emerald-200 bg-emerald-50/30 rounded-xl p-10 text-center cursor-pointer hover:bg-emerald-50/60 transition space-y-2"
          >
            <CloudUpload className="w-8 h-8 text-emerald-600 mx-auto" />
            <div className="text-xs font-semibold text-slate-800">
              {fileName ? `Selected: ${fileName}` : "Drag and drop your file"}
            </div>
            <div className="text-[11px] text-slate-400">
              Or choose file from your device • CSV or TSV up to 100 MB
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,text/csv,text/tab-separated-values"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
        </div>

        {error && <div className="text-xs text-red-600">{error}</div>}

        <div className="flex justify-end gap-2.5 pt-2">
          <Link
            href="/dashboard/commerce/catalogs"
            className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg text-slate-700"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#10b981] text-white hover:bg-[#059669] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Uploading..." : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}