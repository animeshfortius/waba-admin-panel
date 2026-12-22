"use client";

import Link from "next/link";

export default function CommerceHubPage() {
  return (
    <div className="p-6 space-y-6 bg-gray-50/50 min-h-screen text-xs">
      <div className="bg-white p-4 rounded-2xl border shadow-xs">
        <div className="text-gray-400">WhatsApp Manager › Commerce</div>
        <h1 className="text-xl font-bold text-gray-800">eCommerce & Catalog Manager</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          href="/dashboard/commerce/catalogs"
          className="bg-white p-5 rounded-2xl border shadow-xs hover:border-emerald-400 transition flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
            🏪
          </div>
          <div>
            <div className="font-bold text-sm text-gray-800">Manage Catalog</div>
            <div className="text-gray-500 mt-0.5">
              Connect Meta Catalog, sync items, upload CSV data feeds
            </div>
          </div>
        </Link>

        <Link
          href="/dashboard/commerce/activity"
          className="bg-white p-5 rounded-2xl border shadow-xs hover:border-emerald-400 transition flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl">
            📊
          </div>
          <div>
            <div className="font-bold text-sm text-gray-800">Catalog Activity</div>
            <div className="text-gray-500 mt-0.5">
              Track WhatsApp cart orders, revenue & buyers
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}