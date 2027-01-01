"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface OnboardedChannel {
  id: string;
  userId?: string | null;
  phoneNumberId: string;
  wabaId?: string | null;
  displayPhone?: string | null;
  displayName?: string | null;
}

interface QrCodeRecord {
  id: string;
  phoneNumberId: string;
  code: string;
  prefilledText: string;
  generateQrImg?: string | null;
  qrImageUrl?: string | null;
  deepLinkUrl?: string | null;
  createdAt?: string;
}

const QR_API = "/api/automation/qr-codes";
const CHANNELS_API = "/api/configuration/channels";

const TOP_ACCENT_STYLE = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

const HEADING_FONT_STYLE = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const CARD_SHELL =
  "bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

function normalizeChannel(raw: any): OnboardedChannel | null {
  if (!raw) return null;
  const cleanPhoneId = String(
    raw.phoneNumberId || raw.phone_number_id || ""
  )
    .replace("PHONE_", "")
    .trim();
  const displayPhone = String(
    raw.displayPhone || raw.display_phone_number || raw.phoneNumber || ""
  ).trim();
  const wabaId = String(
    raw.wabaId || raw.waba_id || raw.whatsappBusinessId || ""
  ).trim();
  const displayName = String(
    raw.displayName || raw.verifiedName || raw.verified_name || raw.name || ""
  ).trim();

  if (!cleanPhoneId && !displayPhone && !wabaId) return null;

  return {
    id: String(raw.id || cleanPhoneId || displayPhone || wabaId),
    userId: raw.userId || raw.user_id || null,
    phoneNumberId: cleanPhoneId,
    wabaId,
    displayPhone,
    displayName,
  };
}

function formatChannelLabel(ch: OnboardedChannel): string {
  const num = ch.displayPhone || "N/A";
  const waba = ch.wabaId || "N/A";
  const name = ch.displayName || "N/A";
  const phoneId = ch.phoneNumberId || "N/A";
  return `${num} — WABA ID: ${waba} | Display Name: ${name} (Phone ID: ${phoneId})`;
}

export default function QrCodePage() {
  const [channels, setChannels] = useState<OnboardedChannel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState<boolean>(false);

  const [qrList, setQrList] = useState<QrCodeRecord[]>([]);
  const [loadingQrs, setLoadingQrs] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string>("");

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalChannelPhoneId, setModalChannelPhoneId] = useState<string>("");
  const [modalQrType, setModalQrType] = useState<"PNG" | "SVG">("PNG");
  const [modalMessageText, setModalMessageText] = useState<string>("");
  const [savingQr, setSavingQr] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string>("");

  const fetchAccountChannels = useCallback(async (): Promise<OnboardedChannel[]> => {
    setLoadingChannels(true);
    try {
      // 1) First get scoped onboardedChannels directly from current logged-in account QR route
      const qrRes = await fetch(QR_API, {
        cache: "no-store",
        credentials: "include",
      });
      if (qrRes.ok) {
        const qrData = await qrRes.json();
        if (Array.isArray(qrData?.onboardedChannels)) {
          const scoped = qrData.onboardedChannels
            .map(normalizeChannel)
            .filter(Boolean) as OnboardedChannel[];
          setChannels(scoped);
          return scoped;
        }
      }

      // 2) Fallback to /api/configuration/channels if needed
      const chRes = await fetch(CHANNELS_API, {
        cache: "no-store",
        credentials: "include",
      });
      if (chRes.ok) {
        const chData = await chRes.json();
        const rawList = Array.isArray(chData?.channels)
          ? chData.channels
          : Array.isArray(chData?.accounts)
          ? chData.accounts
          : [];
        const normalized = rawList
          .map(normalizeChannel)
          .filter(Boolean) as OnboardedChannel[];
        setChannels(normalized);
        return normalized;
      }

      setChannels([]);
      return [];
    } catch {
      setChannels([]);
      return [];
    } finally {
      setLoadingChannels(false);
    }
  }, []);

  const fetchQrCodes = useCallback(async (syncFromMeta = false) => {
    setLoadingQrs(true);
    setErrorMsg("");
    try {
      const query = syncFromMeta ? "?sync=true" : "";
      const res = await fetch(`${QR_API}${query}`, {
        cache: "no-store",
        credentials: "include",
      });
      const text = await res.text();
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || `QR API response error (${res.status}).`);
        setQrList([]);
        return;
      }

      if (Array.isArray(data.onboardedChannels)) {
        const scoped = data.onboardedChannels
          .map(normalizeChannel)
          .filter(Boolean) as OnboardedChannel[];
        setChannels(scoped);
      }

      setQrList(Array.isArray(data.qrCodes) ? data.qrCodes : []);
      if (syncFromMeta) {
        setSuccessMsg("Meta QR codes synced successfully.");
      }
    } catch {
      setErrorMsg("Network error while fetching QR codes.");
    } finally {
      setLoadingQrs(false);
    }
  }, []);

  useEffect(() => {
    fetchQrCodes(false);
    fetchAccountChannels();
  }, [fetchQrCodes, fetchAccountChannels]);

  const handleOpenAddModal = async () => {
    setModalError("");
    setModalMessageText("");
    setModalQrType("PNG");
    setIsModalOpen(true);

    const list = await fetchAccountChannels();
    if (list.length > 0) {
      setModalChannelPhoneId((prev) =>
        list.some((item) => item.phoneNumberId === prev)
          ? prev
          : list[0].phoneNumberId
      );
    } else {
      setModalChannelPhoneId("");
    }
  };

  const handleSaveQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError("");
    setErrorMsg("");
    setSuccessMsg("");

    if (!modalChannelPhoneId) {
      setModalError("Please select your onboarded channel.");
      return;
    }

    if (!modalMessageText.trim()) {
      setModalError("Please enter message text.");
      return;
    }

    setSavingQr(true);
    try {
      const res = await fetch(QR_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          phoneNumberId: modalChannelPhoneId,
          prefilledText: modalMessageText.trim(),
          generateQrImg: modalQrType,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setModalError(data?.error || "Failed to create QR code.");
        return;
      }

      setIsModalOpen(false);
      setSuccessMsg("QR code created successfully.");

      if (data.qrCode) {
        setQrList((prev) => [data.qrCode, ...prev]);
      } else {
        await fetchQrCodes(false);
      }
    } catch {
      setModalError("Network error while creating QR code.");
    } finally {
      setSavingQr(false);
    }
  };

  const handleCopyLink = async (id: string, link?: string | null) => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(id);
      setTimeout(() => setCopiedId(""), 2000);
    } catch {
      setErrorMsg("Failed to copy link.");
    }
  };

  return (
    <div
      className="w-full max-w-none min-w-0 min-h-screen bg-[#f3f7f5] text-xs text-slate-900"
      style={HEADING_FONT_STYLE}
    >
      <header className="sticky top-0 z-30 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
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
              <span className="text-[#043629]">QR Code</span>
            </div>
            <h1 className="mt-1 text-lg sm:text-xl font-black tracking-tight text-slate-950">
              4. WhatsApp QR Code
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-500">
              QR codes will be generated only for the onboarded numbers in your logged-in account.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold font-mono text-emerald-800 tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              {qrList.length} QR Codes
            </span>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <span>+ Add QRCode</span>
            </button>

            <button
              type="button"
              disabled={loadingQrs}
              onClick={() => fetchQrCodes(true)}
              className="border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#043629] font-extrabold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
            >
              {loadingQrs ? "Syncing..." : "🔄 Sync Meta QR"}
            </button>

            <Link
              href="/dashboard/automation"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-[#f3f7f5] px-3.5 py-2 text-xs font-extrabold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-950"
            >
              ← Back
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

        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 font-bold">
            {successMsg}
          </div>
        )}

        <div className={`${CARD_SHELL} p-5 space-y-4 relative overflow-hidden`}>
          <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 pt-0.5">
            <h2 className="font-black text-sm text-slate-950 tabular-nums">
              QR Codes ({qrList.length})
            </h2>
          </div>

          {loadingQrs ? (
            <div className="py-10 text-center font-semibold text-slate-400">
              Loading QR codes...
            </div>
          ) : qrList.length === 0 ? (
            <div className="py-12 text-center text-slate-500 space-y-2.5 border border-dashed border-slate-200 rounded-2xl bg-[#f3f7f5]/60">
              <div className="font-medium">
                No QR codes found for this account yet.
              </div>
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
              >
                + Add QRCode
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {qrList.map((qr) => (
                <div
                  key={qr.id}
                  className="border border-slate-200/90 hover:-translate-y-0.5 hover:border-emerald-400 transition rounded-2xl p-4 bg-white shadow-[0_6px_18px_rgba(4,54,41,0.03)] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#043629] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        {qr.code}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {qr.phoneNumberId}
                      </span>
                    </div>

                    {qr.qrImageUrl && (
                      <div className="bg-[#f3f7f5] border border-slate-200 rounded-xl p-2.5 flex items-center justify-center">
                        <img
                          src={qr.qrImageUrl}
                          alt={qr.code}
                          className="w-36 h-36 object-contain"
                        />
                      </div>
                    )}

                    <div className="text-xs font-semibold text-slate-800 break-words">
                      “{qr.prefilledText}”
                    </div>

                    {qr.deepLinkUrl && (
                      <div className="text-[10px] font-mono text-slate-600 break-all bg-[#f3f7f5] border border-slate-200 rounded-xl p-2">
                        {qr.deepLinkUrl}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {qr.deepLinkUrl && (
                      <button
                        type="button"
                        onClick={() => handleCopyLink(qr.id, qr.deepLinkUrl)}
                        className="flex-1 border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 hover:border-emerald-300 text-[#043629] font-extrabold py-1.5 px-2.5 rounded-xl cursor-pointer text-[11px]"
                      >
                        {copiedId === qr.id ? "✓ Copied" : "Copy Link"}
                      </button>
                    )}
                    {qr.qrImageUrl && (
                      <a
                        href={qr.qrImageUrl}
                        download={`${qr.code}.${
                          (qr.generateQrImg || "PNG").toLowerCase() === "svg"
                            ? "svg"
                            : "png"
                        }`}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-1.5 px-3 rounded-xl text-[11px]"
                      >
                        Download
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden relative">
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950">
                Add/Edit QR Code
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-base cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQr} className="p-5 space-y-4">
              {modalError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-3 py-2 text-[11px] font-bold">
                  {modalError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Channels
                </label>
                <select
                  value={modalChannelPhoneId}
                  onChange={(e) => setModalChannelPhoneId(e.target.value)}
                  className="w-full border border-emerald-500 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="">
                    {loadingChannels
                      ? "Loading channels..."
                      : channels.length === 0
                      ? "No onboarded channel in this account"
                      : "Select Channel"}
                  </option>
                  {channels.map((ch) => (
                    <option key={ch.id} value={ch.phoneNumberId}>
                      {formatChannelLabel(ch)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  QR Type
                </label>
                <select
                  value={modalQrType}
                  onChange={(e) =>
                    setModalQrType(e.target.value === "SVG" ? "SVG" : "PNG")
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white font-semibold text-slate-800 focus:outline-none focus:border-emerald-600"
                >
                  <option value="PNG">PNG</option>
                  <option value="SVG">SVG</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Message Text
                </label>
                <input
                  type="text"
                  value={modalMessageText}
                  onChange={(e) => setModalMessageText(e.target.value)}
                  placeholder="Enter Text"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white text-slate-800 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={savingQr || channels.length === 0}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {savingQr ? "Saving..." : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="border border-slate-200 bg-[#f3f7f5] hover:bg-white text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Close
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}