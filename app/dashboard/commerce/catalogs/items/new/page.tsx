"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Upload } from "lucide-react";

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

  return (
    <div className="min-h-screen bg-[#f4f7f6] p-5 space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex items-center justify-between gap-3">
        <div>
          <Link
            href="/dashboard/commerce/catalogs"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Add Catalog Item</span>
          </Link>
          <div className="text-[11px] text-slate-400 mt-0.5">
            WA Catalogue › Add Catalog Item
          </div>
        </div>

        <select
          value={selectedCatalogId}
          onChange={(e) => setSelectedCatalogId(e.target.value)}
          className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white min-w-[200px]"
        >
          <option value="">Select catalog</option>
          {catalogs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.metaCatalogId})
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode("items")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === "items"
                ? "bg-blue-50 text-blue-700 border border-blue-200"
                : "text-slate-600 border border-slate-200"
            }`}
          >
            Items ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => setMode("variants")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === "variants"
                ? "bg-blue-50 text-blue-700 border border-blue-200"
                : "text-slate-600 border border-slate-200"
            }`}
          >
            Variants (0)
          </button>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="p-2.5 min-w-[140px]">Media</th>
                <th className="p-2.5 min-w-[160px]">Title</th>
                <th className="p-2.5 min-w-[180px]">Description</th>
                <th className="p-2.5 min-w-[160px]">Link</th>
                <th className="p-2.5 min-w-[130px]">Price</th>
                <th className="p-2.5 min-w-[110px]">Sale price <span className="text-slate-400">Optional</span></th>
                <th className="p-2.5 min-w-[100px]">Condition</th>
                <th className="p-2.5 min-w-[100px]">Availability</th>
                <th className="p-2.5 min-w-[90px]">Status</th>
                <th className="p-2.5 min-w-[110px]">Brand <span className="text-slate-400">Opt</span></th>
                <th className="p-2.5 min-w-[120px]">Content ID <span className="text-slate-400">Opt</span></th>
                <th className="p-2.5 min-w-[100px]">Colour <span className="text-slate-400">Optional</span></th>
                <th className="p-2.5 min-w-[110px]">Gender <span className="text-slate-400">Optional</span></th>
                <th className="p-2.5 min-w-[100px]">Material <span className="text-slate-400">Optional</span></th>
                <th className="p-2.5 min-w-[100px]">Pattern <span className="text-slate-400">Optional</span></th>
                <th className="p-2.5 min-w-[95px]">Size <span className="text-slate-400">Optional</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td className="p-2">
                    <input
                      value={r.mediaUrl}
                      onChange={(e) => updateRow(i, { mediaUrl: e.target.value })}
                      placeholder="https://...jpg"
                      className="w-full border border-dashed border-rose-300 rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.title}
                      onChange={(e) => updateRow(i, { title: e.target.value })}
                      placeholder="Enter a short title"
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.description}
                      onChange={(e) => updateRow(i, { description: e.target.value })}
                      placeholder="Describe features"
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.link}
                      onChange={(e) => updateRow(i, { link: e.target.value })}
                      placeholder="https://example.com/item"
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <div className="flex border rounded overflow-hidden">
                      <span className="px-2 py-1.5 bg-slate-50 border-r text-slate-500">INR</span>
                      <input
                        type="number"
                        value={r.price}
                        onChange={(e) => updateRow(i, { price: e.target.value })}
                        placeholder="0.00"
                        className="w-full px-2 py-1.5 outline-none"
                      />
                    </div>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={r.salePrice}
                      onChange={(e) => updateRow(i, { salePrice: e.target.value })}
                      placeholder="0.00"
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={r.condition}
                      onChange={(e) => updateRow(i, { condition: e.target.value })}
                      className="w-full border rounded px-2 py-1.5 bg-white"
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
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                        r.inStock ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {r.inStock ? "In stock" : "Out"}
                    </button>
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      onClick={() => updateRow(i, { active: !r.active })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                        r.active ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"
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
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.retailerId}
                      onChange={(e) => updateRow(i, { retailerId: e.target.value })}
                      className="w-full border rounded px-2 py-1.5 font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.color}
                      onChange={(e) => updateRow(i, { color: e.target.value })}
                      placeholder="Colour"
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={r.gender}
                      onChange={(e) => updateRow(i, { gender: e.target.value })}
                      className="w-full border rounded px-2 py-1.5 bg-white"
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
                      onChange={(e) => updateRow(i, { material: e.target.value })}
                      placeholder="Material"
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.pattern}
                      onChange={(e) => updateRow(i, { pattern: e.target.value })}
                      placeholder="Pattern"
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      value={r.size}
                      onChange={(e) => updateRow(i, { size: e.target.value })}
                      placeholder="Size"
                      className="w-full border rounded px-2 py-1.5"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {error && <div className="text-xs text-red-600">{error}</div>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setRows((r) => [...r, newRow()])}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New item</span>
          </button>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/commerce/catalogs"
              className="px-4 py-2 text-xs border rounded-lg text-slate-700"
            >
              Cancel
            </Link>
            <button
              type="button"
              onClick={handleUpload}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#10b981] text-white hover:bg-[#059669] cursor-pointer"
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