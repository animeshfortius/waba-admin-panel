"use client";

import React, { useState } from "react";

export interface ChannelRowItem {
  id: string;
  phoneNumberId?: string;
  wabaId?: string;
  displayPhone?: string;
  displayName?: string;
  businessId?: string;
  status?: string;
}

interface ChannelActionControlsProps {
  channel: ChannelRowItem;
  onRegisterClick?: (channel: ChannelRowItem) => void | Promise<void>;
  onDeregisterConfirm?: (channel: ChannelRowItem) => void | Promise<void>;
  onGetDetailsClick?: (channel: ChannelRowItem) => void | Promise<void>;
  onCreditLineClick?: (channel: ChannelRowItem) => void | Promise<void>;
}

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

export default function ChannelActionControls({
  channel,
  onRegisterClick,
  onDeregisterConfirm,
  onGetDetailsClick,
  onCreditLineClick,
}: ChannelActionControlsProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmDeregisterOpen, setConfirmDeregisterOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const runAction = async (
    key: string,
    handler?: (ch: ChannelRowItem) => void | Promise<void>,
    fallbackTitle?: string,
    fallbackMessage?: string
  ) => {
    setBusyAction(key);
    try {
      if (handler) {
        await handler(channel);
      } else if (fallbackTitle && fallbackMessage) {
        setInfoModal({ title: fallbackTitle, message: fallbackMessage });
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      <div
        className="flex items-center justify-end gap-1.5 flex-wrap text-xs"
        style={UI_FONT}
      >
        {/* Existing Register Trigger */}
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              "register",
              onRegisterClick,
              "Register API",
              `Register action ready for ${channel.displayName || channel.displayPhone || channel.id}.`
            )
          }
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-emerald-50 text-[#043629] border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 transition cursor-pointer"
          title="Register Number"
        >
          {busyAction === "register" ? "..." : "Register"}
        </button>

        {/* Deregister (With Confirmation) */}
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => setConfirmDeregisterOpen(true)}
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 disabled:opacity-50 transition cursor-pointer"
          title="Deregister Number"
        >
          {busyAction === "deregister" ? "..." : "Deregister"}
        </button>

        {/* Get Business ID & Display Name Details */}
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              "details",
              onGetDetailsClick,
              "Channel Details",
              `Business ID: ${channel.businessId || "Pending sync"} | Display Name: ${channel.displayName || "Pending sync"}`
            )
          }
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-[#f3f7f5] text-[#043629] border border-slate-200 hover:bg-emerald-50 disabled:opacity-50 transition cursor-pointer"
          title="Get Business ID & Display Name"
        >
          {busyAction === "details" ? "..." : "Get Details"}
        </button>

        {/* Credit Line */}
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              "credit",
              onCreditLineClick,
              "Credit Line",
              `Credit Line action ready for WABA ID: ${channel.wabaId || channel.id}.`
            )
          }
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-50 transition cursor-pointer"
          title="Credit Line"
        >
          {busyAction === "credit" ? "..." : "Credit Line"}
        </button>
      </div>

      {/* Confirmation Modal for Deregister */}
      {confirmDeregisterOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          style={UI_FONT}
        >
          <div
            className={`${CARD_CLASS} max-w-md w-full p-5 space-y-4 shadow-2xl text-left relative overflow-hidden`}
          >
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={TOP_BAR_GRADIENT}
            />
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-rose-700">
                <span className="inline-flex h-2 w-2 rounded-full bg-rose-500" />
                <span>Channel › Deregister</span>
              </div>
              <h3 className="text-sm font-black text-slate-950">
                Confirm Deregister
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kya aap{" "}
                <span
                  className="font-bold text-[#043629]"
                  style={MONO_FONT}
                >
                  {channel.displayName || channel.displayPhone || channel.id}
                </span>{" "}
                ko WhatsApp Cloud API se deregister karna chahte hain? Yeh sirf
                aapke confirm karne par hi chalega.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmDeregisterOpen(false)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#f3f7f5] border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmDeregisterOpen(false);
                  await runAction(
                    "deregister",
                    onDeregisterConfirm,
                    "Deregister Ready",
                    `Deregister confirmation recorded for ${channel.displayPhone || channel.id}.`
                  );
                }}
                className="px-4 py-1.5 rounded-xl text-xs font-extrabold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                Yes, Deregister
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightweight UI Preview / Status Modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          style={UI_FONT}
        >
          <div
            className={`${CARD_CLASS} max-w-md w-full p-5 space-y-4 shadow-2xl text-left relative overflow-hidden`}
          >
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={TOP_BAR_GRADIENT}
            />
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                <span>Channel › Info</span>
              </div>
              <h3 className="text-sm font-black text-slate-950">
                {infoModal.title}
              </h3>
              <p
                className="text-xs text-slate-600 leading-relaxed"
                style={MONO_FONT}
              >
                {infoModal.message}
              </p>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-4 py-1.5 rounded-xl text-xs font-extrabold bg-[#043629] text-white hover:bg-[#064e3b] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}