"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface WabaNumberOption {
  id: string;
  phoneNumberId: string;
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

export default function QrCodePage() {
  const [numbers, setNumbers] = useState<WabaNumberOption[]>([]);
  const [selectedPhoneId, setSelectedPhoneId] = useState<string>("");
  const [loadingNumbers, setLoadingNumbers] = useState<boolean>(true);

  const [prefilledText, setPrefilledText] = useState<string>(
    "Hi, mujhe aapki services ke baare mein jaankari chahiye."
  );
  const [generateQrImg, setGenerateQrImg] = useState<"PNG" | "SVG">("PNG");

  const [qrList, setQrList] = useState<QrCodeRecord[]>([]);
  const [loadingQrs, setLoadingQrs] = useState<boolean>(false);
  const [creatingQr, setCreatingQr] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string>("");

  // Load onboarded WABA numbers scoped to current user/tenant
  const loadOnboardedNumbers = useCallback(async () => {
    setLoadingNumbers(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/waba/accounts", {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      const list: WabaNumberOption[] = Array.isArray(data?.accounts)
        ? data.accounts
        : Array.isArray(data?.wabaAccounts)
        ? data.wabaAccounts
        : Array.isArray(data?.numbers)
        ? data.numbers
        : [];

      setNumbers(list);
      if (list.length > 0) {
        const firstCleanId = String(list[0].phoneNumberId || "")
          .replace("PHONE_", "")
          .trim();
        setSelectedPhoneId((prev) => prev || firstCleanId);
      }
    } catch {
      setErrorMsg("Onboarded WhatsApp numbers load nahi ho sake.");
    } finally {
      setLoadingNumbers(false);
    }
  }, []);

  // Load QR codes from /api/chatbot/qr
  const loadQrCodes = useCallback(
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
        const data = await res.json();

        if (!res.ok || !data?.success) {
          setErrorMsg(data?.error || "QR codes load nahi ho sake.");
          setQrList([]);
          return;
        }

        setQrList(Array.isArray(data.qrCodes) ? data.qrCodes : []);
        if (syncFromMeta) {
          setSuccessMsg("Meta se QR codes sync ho gaye.");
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
    loadOnboardedNumbers();
  }, [loadOnboardedNumbers]);

  useEffect(() => {
    if (!loadingNumbers) {
      loadQrCodes(selectedPhoneId || undefined, false);
    }
  }, [loadingNumbers, selectedPhoneId, loadQrCodes]);

  const handleCreateQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!prefilledText.trim()) {
      setErrorMsg("Prefilled message zaroori hai.");
      return;
    }

    setCreatingQr(true);
    try {
      const res = await fetch("/api/chatbot/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          phoneNumberId: selectedPhoneId || undefined,
          prefilledText: prefilledText.trim(),
          generateQrImg,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "QR code create nahi ho saka.");
        return;
      }

      if (data.qrCode) {
        setQrList((prev) => [data.qrCode, ...prev]);
      } else {
        await loadQrCodes(selectedPhoneId || undefined, false);
      }
      setSuccessMsg("Naya WhatsApp QR code generate aur save ho gaya.");
    } catch {
      setErrorMsg("Network error while creating QR code.");
    } finally {
      setCreatingQr(false);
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
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-medium text-slate-400">
            Dashboard › Automation › QR Code
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            4. WhatsApp QR Code
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Sirf aapke account/scope ke onboarded WhatsApp number ka QR code banega.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loadingQrs}
            onClick={() => loadQrCodes(selectedPhoneId || undefined, true)}
            className="border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
          >
            {loadingQrs ? "Syncing..." : "🔄 Sync Meta QR"}
          </button>
          <Link
            href="/dashboard/chatbot"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Create QR Form */}
        <form
          onSubmit={handleCreateQr}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4"
        >
          <h2 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
            Generate New QR Code
          </h2>

          <div className="space-y-1.5">
            <label className="block font-bold text-slate-800">
              Onboarded WhatsApp Number
            </label>
            {loadingNumbers ? (
              <div className="text-slate-400 py-2">Numbers load ho rahe hain...</div>
            ) : numbers.length > 0 ? (
              <select
                value={selectedPhoneId}
                onChange={(e) => setSelectedPhoneId(e.target.value)}
                className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold text-slate-800"
              >
                {numbers.map((acc) => {
                  const cleanId = String(acc.phoneNumberId || "")
                    .replace("PHONE_", "")
                    .trim();
                  return (
                    <option key={acc.id} value={cleanId}>
                      {acc.displayName || acc.displayPhone || cleanId}{" "}
                      {acc.displayPhone ? `(${acc.displayPhone})` : ""}
                    </option>
                  );
                })}
              </select>
            ) : (
              <input
                type="text"
                value={selectedPhoneId}
                onChange={(e) => setSelectedPhoneId(e.target.value)}
                placeholder="Phone Number ID (optional if default onboarded)"
                className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 font-mono text-xs"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block font-bold text-slate-800">
              QR Image Format
            </label>
            <select
              value={generateQrImg}
              onChange={(e) =>
                setGenerateQrImg(e.target.value === "SVG" ? "SVG" : "PNG")
              }
              className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 font-semibold text-slate-800"
            >
              <option value="PNG">PNG</option>
              <option value="SVG">SVG</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block font-bold text-slate-800">
              Prefilled Message *
            </label>
            <textarea
              rows={3}
              value={prefilledText}
              onChange={(e) => setPrefilledText(e.target.value)}
              placeholder="Customer QR scan kare to kya message pehle se likha aaye?"
              className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={creatingQr}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl cursor-pointer disabled:opacity-50"
          >
            {creatingQr ? "Generating..." : "Create QR Code"}
          </button>
        </form>

        {/* Right: Generated & Synced QR Codes */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="font-bold text-sm text-slate-900">
              Your QR Codes ({qrList.length})
            </h2>
            {selectedPhoneId && (
              <span className="text-[11px] font-mono text-slate-400">
                Phone ID: {selectedPhoneId}
              </span>
            )}
          </div>

          {loadingQrs ? (
            <div className="py-10 text-center text-slate-400">
              QR codes load ho rahe hain...
            </div>
          ) : qrList.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              Is number ke liye koi QR code nahi mila. Left side se create karein ya Sync Meta QR dabayein.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
      </div>
    </div>
  );
}