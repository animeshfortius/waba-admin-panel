"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface OnboardedChannel {
  id: string;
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

  if (!cleanPhoneId && !displayPhone) return null;

  return {
    id: String(raw.id || cleanPhoneId || displayPhone),
    phoneNumberId: cleanPhoneId,
    wabaId,
    displayPhone,
    displayName,
  };
}

function formatChannelLabel(ch: OnboardedChannel): string {
  const num = ch.displayPhone || "No Number";
  const waba = ch.wabaId || "N/A";
  const phoneId = ch.phoneNumberId || "N/A";
  const name = ch.displayName || "Unnamed";
  return `${num} — WABA ID: ${waba} | Phone ID: ${phoneId} | ${name}`;
}

export default function QrCodePage() {
  const [channels, setChannels] = useState<OnboardedChannel[]>([]);
  const [selectedChannelPhoneId, setSelectedChannelPhoneId] =
    useState<string>("");
  const [loadingChannels, setLoadingChannels] = useState<boolean>(true);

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

  const fetchOnboardedChannels = useCallback(
    async (): Promise<OnboardedChannel[]> => {
      setLoadingChannels(true);
      try {
        const endpoints = [
          "/api/waba/accounts",
          "/api/whatsapp/accounts",
          "/api/waba",
        ];

        for (const url of endpoints) {
          try {
            const res = await fetch(url, {
              cache: "no-store",
              credentials: "include",
            });
            if (!res.ok) continue;
            const data = await res.json();
            const rawList = Array.isArray(data?.accounts)
              ? data.accounts
              : Array.isArray(data?.wabaAccounts)
              ? data.wabaAccounts
              : Array.isArray(data?.channels)
              ? data.channels
              : Array.isArray(data?.numbers)
              ? data.numbers
              : [];

            const normalized = rawList
              .map(normalizeChannel)
              .filter(Boolean) as OnboardedChannel[];

            if (normalized.length > 0) {
              setChannels(normalized);
              setSelectedChannelPhoneId(
                (prev) => prev || normalized[0].phoneNumberId
              );
              return normalized;
            }
          } catch {
            // Try next fallback endpoint
          }
        }

        return [];
      } finally {
        setLoadingChannels(false);
      }
    },
    []
  );

  const fetchQrCodes = useCallback(
    async (phoneId?: string, syncFromMeta = false) => {
      setLoadingQrs(true);
      setErrorMsg("");
      try {
        const params = new URLSearchParams();
        if (phoneId) params.set("phoneNumberId", phoneId);
        if (syncFromMeta) params.set("sync", "true");

        const query = params.toString() ? `?${params.toString()}` : "";
        const res = await fetch(`/api/chatbot/qr${query}`, {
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
          setErrorMsg(
            data?.error ||
              `QR API response error (${res.status}). Kripya check karein.`
          );
          setQrList([]);
          return;
        }

        if (
          Array.isArray(data.onboardedChannels) &&
          data.onboardedChannels.length > 0
        ) {
          const normalized = data.onboardedChannels
            .map(normalizeChannel)
            .filter(Boolean) as OnboardedChannel[];
          if (normalized.length > 0) {
            setChannels(normalized);
            setSelectedChannelPhoneId(
              (prev) => prev || normalized[0].phoneNumberId
            );
          }
        }

        setQrList(Array.isArray(data.qrCodes) ? data.qrCodes : []);
        if (syncFromMeta) {
          setSuccessMsg("Meta QR codes sync ho gaye.");
        }
      } catch {
        setErrorMsg("Network error while fetching QR codes.");
      } finally {
        setLoadingQrs(false);
      }
    },
    []
  );

  useEffect(() => {
    (async () => {
      const loadedChannels = await fetchOnboardedChannels();
      const firstId = loadedChannels[0]?.phoneNumberId || undefined;
      await fetchQrCodes(firstId, false);
    })();
  }, [fetchOnboardedChannels, fetchQrCodes]);

  const openAddQrModal = async () => {
    setModalError("");
    setModalMessageText("");
    setModalQrType("PNG");

    let currentChannels = channels;
    if (currentChannels.length === 0) {
      currentChannels = await fetchOnboardedChannels();
    }

    setModalChannelPhoneId(
      selectedChannelPhoneId || currentChannels[0]?.phoneNumberId || ""
    );
    setIsModalOpen(true);
  };

  const handleSaveQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError("");
    setErrorMsg("");
    setSuccessMsg("");

    if (!modalChannelPhoneId) {
      setModalError("Please select an onboarded channel.");
      return;
    }

    if (!modalMessageText.trim()) {
      setModalError("Please enter message text.");
      return;
    }

    setSavingQr(true);
    try {
      const res = await fetch("/api/chatbot/qr", {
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
        setModalError(data?.error || "QR code save nahi ho saka.");
        return;
      }

      setIsModalOpen(false);
      setSelectedChannelPhoneId(modalChannelPhoneId);
      setSuccessMsg("QR code successfully create ho gaya.");

      if (data.qrCode) {
        setQrList((prev) => [data.qrCode, ...prev]);
      } else {
        await fetchQrCodes(modalChannelPhoneId, false);
      }
    } catch {
      setModalError("Network error while saving QR code.");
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
      setErrorMsg("Link copy nahi ho saka.");
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto text-xs font-sans">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-medium text-slate-400">
            Dashboard › Automation › QR Code
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            4. WhatsApp QR Code
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Sirf aapke account/scope ke onboarded numbers ka QR code banega.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddQrModal}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer shadow-2xs flex items-center gap-1.5"
          >
            <span>+ Add QRCode</span>
          </button>

          <button
            type="button"
            disabled={loadingQrs}
            onClick={() =>
              fetchQrCodes(selectedChannelPhoneId || undefined, true)
            }
            className="border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
          >
            {loadingQrs ? "Syncing..." : "🔄 Sync Meta QR"}
          </button>

          <Link
            href="/dashboard/automation"
            className="border border-slate-200 px-3.5 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-50"
          >
            ← Back
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 font-medium">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 font-medium">
          {successMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="font-bold text-slate-800">
          Onboarded Channels ({channels.length})
        </div>

        {loadingChannels ? (
          <div className="text-slate-400">Channels fetch ho rahe hain...</div>
        ) : channels.length > 0 ? (
          <select
            value={selectedChannelPhoneId}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedChannelPhoneId(val);
              fetchQrCodes(val || undefined, false);
            }}
            className="border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 font-semibold text-slate-800 max-w-full"
          >
            {channels.map((ch) => (
              <option key={ch.id} value={ch.phoneNumberId}>
                {formatChannelLabel(ch)}
              </option>
            ))}
          </select>
        ) : (
          <div className="text-amber-700 font-medium">
            Koi onboarded channel nahi mila.
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h2 className="font-bold text-sm text-slate-900">
            QR Codes ({qrList.length})
          </h2>
          {selectedChannelPhoneId && (
            <span className="text-[11px] font-mono text-slate-400">
              Phone ID: {selectedChannelPhoneId}
            </span>
          )}
        </div>

        {loadingQrs ? (
          <div className="py-10 text-center text-slate-400">
            QR codes load ho rahe hain...
          </div>
        ) : qrList.length === 0 ? (
          <div className="py-10 text-center text-slate-400 space-y-2">
            <div>Abhi is channel ka koi QR code nahi hai.</div>
            <button
              type="button"
              onClick={openAddQrModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
            >
              + Add QRCode
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {qrList.map((qr) => (
              <div
                key={qr.id}
                className="border border-slate-200/90 rounded-2xl p-4 bg-slate-50/40 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                      {qr.code}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {qr.phoneNumberId}
                    </span>
                  </div>

                  {qr.qrImageUrl && (
                    <div className="bg-white border border-slate-200 rounded-xl p-2 flex items-center justify-center">
                      <img
                        src={qr.qrImageUrl}
                        alt={qr.code}
                        className="w-36 h-36 object-contain"
                      />
                    </div>
                  )}

                  <div className="text-xs font-medium text-slate-800 break-words">
                    “{qr.prefilledText}”
                  </div>

                  {qr.deepLinkUrl && (
                    <div className="text-[10px] font-mono text-slate-500 break-all bg-white border border-slate-200 rounded-lg p-2">
                      {qr.deepLinkUrl}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {qr.deepLinkUrl && (
                    <button
                      type="button"
                      onClick={() => handleCopyLink(qr.id, qr.deepLinkUrl)}
                      className="flex-1 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold py-1.5 px-2.5 rounded-xl cursor-pointer text-[11px]"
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
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-3 rounded-xl text-[11px]"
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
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
                <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-3 py-2 text-[11px] font-medium">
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
                  className="w-full border-2 border-emerald-500 rounded-xl p-2.5 bg-white font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="">Select Channel</option>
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
                  className="w-full border border-slate-300 rounded-xl p-2.5 bg-white font-semibold text-slate-800 focus:outline-none"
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
                  className="w-full border border-slate-300 rounded-xl p-2.5 bg-white text-slate-800 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={savingQr}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {savingQr ? "Saving..." : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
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