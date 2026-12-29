"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Upload, Trash2 } from "lucide-react";

interface CatalogOption {
  id: string;
  name: string;
  metaCatalogId: string;
}

interface GridRow {
  id: string;
  mediaUrl: string;
  title: string;
  description: string;
  link: string;
  price: string;
  salePrice: string;
  condition: string;
  inStock: boolean;
  active: boolean;
  brand: string;
  retailerId: string;
  color: string;
  gender: string;
  material: string;
  pattern: string;
  size: string;
}

const newRow = (): GridRow => ({
  id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  mediaUrl: "",
  title: "",
  description: "",
  link: "",
  price: "",
  salePrice: "",
  condition: "New",
  inStock: true,
  active: true,
  brand: "",
  retailerId: `SKU_${Date.now().toString().slice(-5)}`,
  color: "",
  gender: "",
  material: "",
  pattern: "",
  size: "",
});

export default function AddCatalogItemsGridPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"items" | "variants">("items");
  const [catalogs, setCatalogs] = useState<CatalogOption[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState("");
  const [rows, setRows] = useState<GridRow[]>([newRow()]);
  const [saving, setSaving] = useState(false);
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

  const updateRow = (idx: number, patch: Partial<GridRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRow = (idx: number) => {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleUpload = async () => {
    const cat = catalogs.find((c) => c.id === selectedCatalogId);
    if (!cat) {
      setError("Please select a catalog first.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      let okCount = 0;
      for (const r of rows) {
        if (!r.title.trim() || !r.price.trim()) continue;
        const res = await fetch("/api/catalogs/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            catalogId: cat.id,
            metaCatalogId: cat.metaCatalogId,
            retailerId: r.retailerId.trim(),
            title: r.title.trim(),
            description: [
              r.description.trim(),
              r.color && `Color: ${r.color}`,
              r.gender && `Gender: ${r.gender}`,
              r.material && `Material: ${r.material}`,
              r.pattern && `Pattern: ${r.pattern}`,
              r.size && `Size: ${r.size}`,
            ]
              .filter(Boolean)
              .join(" | "),
            price: Number(r.price),
            salePrice: r.salePrice ? Number(r.salePrice) : null,
            currency: "INR",
            imageUrl: r.mediaUrl.trim() || "https://via.placeholder.com/600",
            productUrl: r.link.trim() || "https://waba.fortius.in.net",
            brand: r.brand.trim() || "Fortius",
            condition: r.condition.toLowerCase(),
            availability: r.inStock ? "in stock" : "out of stock",
            visibility: r.active ? "published" : "staging",
          }),
        });
        const data = await res.json();
        if (data.success) okCount++;
      }
      if (okCount > 0) {
        router.push("/dashboard/commerce/catalogs");
      } else {
        setError("Enter at least one valid product title and price.");
      }
    } finally {
      setSaving(false);
    }
  };

  const cardBase =
    "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };
  const cellInput =
    "w-full border border-slate-200 rounded-lg px-2 py-1.5 bg-[#f3f7f5]/70 text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600";

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 space-y-4 text-xs text-slate-900"
      style={headingFont}
    >
      <div
        className={`${cardBase} px-5 py-4 flex flex-wrap items-center justify-between gap-3 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="flex items-center gap-3 pt-0.5">
          <Link
            href="/dashboard/commerce/catalogs"
            className="w-8 h-8 rounded-xl bg-[#f3f7f5] border border-slate-200 flex items-center justify-center text-[#043629] hover:bg-emerald-50 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-base font-black text-slate-950 tracking-tight">
              Add Catalog Item
            </h1>
            <div className="text-[11px] text-slate-500">
              WA Catalogue › Add Catalog Item
            </div>
          </div>
        </div>

        <select
          value={selectedCatalogId}
          onChange={(e) => setSelectedCatalogId(e.target.value)}
          className="text-xs font-semibold border border-slate-200 rounded-xl px-3.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 min-w-[220px] pt-2"
        >
          <option value="">Select catalog</option>
          {catalogs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.metaCatalogId})
            </option>
          ))}
        </select>
      </div>

      <div className={`${cardBase} p-4 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("items")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                mode === "items"
                  ? "bg-[#043629] text-white"
                  : "bg-[#f3f7f5] text-slate-700 border border-slate-200 hover:bg-emerald-50"
              }`}
            >
              Items ({rows.length})
            </button>
            <button
              type="button"
              onClick={() => setMode("variants")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                mode === "variants"
                  ? "bg-[#043629] text-white"
                  : "bg-[#f3f7f5] text-slate-700 border border-slate-200 hover:bg-emerald-50"
              }`}
            >
              Variants (0)
            </button>
          </div>
          <span className="text-[11px] text-slate-500">
            Scroll horizontally to fill optional attributes
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#f3f7f5] border-b border-slate-200 text-[#043629]">
              <tr>
                <th className="p-2.5 font-extrabold min-w-[145px]">Media</th>
                <th className="p-2.5 font-extrabold min-w-[165px]">Title</th>
                <th className="p-2.5 font-extrabold min-w-[185px]">
                  Description
                </th>
                <th className="p-2.5 font-extrabold min-w-[165px]">Link</th>
                <th className="p-2.5 font-extrabold min-w-[135px]">Price</th>
                <th className="p-2.5 font-extrabold min-w-[115px]">
                  Sale price{" "}
                  <span className="text-slate-400 font-normal">Optional</span>
                </th>
                <th className="p-2.5 font-extrabold min-w-[105px]">
                  Condition
                </th>
                <th className="p-2.5 font-extrabold min-w-[105px]">
                  Availability
                </th>
                <th className="p-2.5 font-extrabold min-w-[95px]">Status</th>
                <th className="p-2.5 font-extrabold min-w-[115px]">
                  Brand <span className="text-slate-400 font-normal">Opt</span>
                </th>
                <th className="p-2.5 font-extrabold min-w-[125px]">
                  Content ID{" "}
                  <span className="text-slate-400 font-normal">Opt</span>
                </th>
                <th className="p-2.5 font-extrabold min-w-[105px]">
                  Colour{" "}
                  <span className="text-slate-400 font-normal">Optional</span>
                </th>
                <th className="p-2.5 font-extrabold min-w-[115px]">
                  Gender{" "}
                  <span className="text-slate-400 font-normal">Optional</span>
                </th>
                <th className="p-2.5 font-extrabold min-w-[105px]">
                  Material{" "}
                  <span className="text-slate-400 font-normal">Optional</span>
                </th>
                <th className="p-2.5 font-extrabold min-w-[105px]">
                  Pattern{" "}
                  <span className="text-slate-400 font-normal">Optional</span>
                </th>
                <th className="p-2.5 font-extrabold min-w-[95px]">
                  Size{" "}
                  <span className="text-slate-400 font-normal">Optional</span>
                </th>
                <th className="p-2.5 font-extrabold w-10 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.map((r, i) => (
                <tr key={r.id} className="hover:bg-[#f3f7f5]/40">
                  <td className="p-2">
                    <input
                      value={r.mediaUrl}
                      onChange={(e) =>
                        updateRow(i, { mediaUrl: e.target.value })
                      }
                      placeholder="https://...jpg"
                      className="w-full border border-dashed border-rose-300 rounded-lg px-2 py-1.5 bg-rose-50/30 focus:bg-white focus:outline-none focus:border-emerald-600"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.title}
                      onChange={(e) => updateRow(i, { title: e.target.value })}
                      placeholder="Enter a short title"
                      className={cellInput}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.description}
                      onChange={(e) =>
                        updateRow(i, { description: e.target.value })
                      }
                      placeholder="Describe features"
                      className={cellInput}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.link}
                      onChange={(e) => updateRow(i, { link: e.target.value })}
                      placeholder="https://example.com/item"
                      className={cellInput}
                    />
                  </td>
                  <td className="p-2">
                    <div className="flex border border-slate-200 rounded-lg overflow-hidden bg-[#f3f7f5]/70 focus-within:border-emerald-600 focus-within:bg-white">
                      <span className="px-2 py-1.5 bg-[#f3f7f5] border-r border-slate-200 text-[#043629] font-bold">
                        INR
                      </span>
                      <input
                        type="number"
                        value={r.price}
                        onChange={(e) =>
                          updateRow(i, { price: e.target.value })
                        }
                        placeholder="0.00"
                        className="w-full px-2 py-1.5 outline-none bg-transparent tabular-nums"
                      />
                    </div>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={r.salePrice}
                      onChange={(e) =>
                        updateRow(i, { salePrice: e.target.value })
                      }
                      placeholder="0.00"
                      className={`${cellInput} tabular-nums`}
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={r.condition}
                      onChange={(e) =>
                        updateRow(i, { condition: e.target.value })
                      }
                      className={`${cellInput} bg-white`}
                    >
                      <option>New</option>
                      <option>Refurbished</option>
                      <option>Used</option>
                    </select>
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      onClick={() => updateRow(i, { inStock: !r.inStock })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition ${
                        r.inStock
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {r.inStock ? "In stock" : "Out"}
                    </button>
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      onClick={() => updateRow(i, { active: !r.active })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition ${
                        r.active
                          ? "bg-[#043629] text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {r.active ? "Active" : "Hidden"}
                    </button>
                  </td>
                  <td className="p-2">
                    <input
                      value={r.brand}
                      onChange={(e) => updateRow(i, { brand: e.target.value })}
                      placeholder="Brand"
                      className={cellInput}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.retailerId}
                      onChange={(e) =>
                        updateRow(i, { retailerId: e.target.value })
                      }
                      className={`${cellInput} font-mono`}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.color}
                      onChange={(e) => updateRow(i, { color: e.target.value })}
                      placeholder="Colour"
                      className={cellInput}
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={r.gender}
                      onChange={(e) =>
                        updateRow(i, { gender: e.target.value })
                      }
                      className={`${cellInput} bg-white`}
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Unisex">Unisex</option>
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      value={r.material}
                      onChange={(e) =>
                        updateRow(i, { material: e.target.value })
                      }
                      placeholder="Material"
                      className={cellInput}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.pattern}
                      onChange={(e) =>
                        updateRow(i, { pattern: e.target.value })
                      }
                      placeholder="Pattern"
                      className={cellInput}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.size}
                      onChange={(e) => updateRow(i, { size: e.target.value })}
                      placeholder="Size"
                      className={cellInput}
                    />
                  </td>
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      disabled={rows.length <= 1}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                      title="Remove row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setRows((r) => [...r, newRow()])}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-[#043629] border border-emerald-200 hover:bg-emerald-100 text-xs font-extrabold cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New item</span>
          </button>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/commerce/catalogs"
              className="px-4 py-2 text-xs font-bold border border-slate-200 bg-[#f3f7f5] rounded-xl text-slate-700 hover:bg-emerald-50 transition"
            >
              Cancel
            </Link>
            <button
              type="button"
              onClick={handleUpload}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-[#043629] text-white hover:bg-[#064e3b] disabled:opacity-50 cursor-pointer transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{saving ? "Uploading..." : "Upload items"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}