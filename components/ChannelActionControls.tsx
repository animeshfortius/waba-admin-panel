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
      <div className="flex items-center justify-end gap-1.5 flex-wrap">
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
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 transition cursor-pointer"
          title="Register Number"
        >
          {busyAction === "register" ? "..." : "Register"}
        </button>

        {/* Deregister (With Confirmation) */}
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => setConfirmDeregisterOpen(true)}
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 disabled:opacity-50 transition cursor-pointer"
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
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 disabled:opacity-50 transition cursor-pointer"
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
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-50 transition cursor-pointer"
          title="Credit Line"
        >
          {busyAction === "credit" ? "..." : "Credit Line"}
        </button>
      </div>

      {/* Confirmation Modal for Deregister */}
      {confirmDeregisterOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200 text-left">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">
                Confirm Deregister
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kya aap{" "}
                <span className="font-semibold text-slate-900">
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
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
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
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                Yes, Deregister
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightweight UI Preview / Status Modal */}
      {infoModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200 text-left">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">
                {infoModal.title}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {infoModal.message}
              </p>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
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