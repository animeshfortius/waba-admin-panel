import React, { useState, useEffect } from "react";

// Declare global FB object for TypeScript
declare global {
  interface Window {
    FB: any;
    fbAsyncInit: any;
  }
}

interface MetaSignupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onContinueWithFacebook?: (companyWebsite: string, companyName: string) => void;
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

export default function MetaSignupModal({
  isOpen,
  onClose,
  onContinueWithFacebook,
}: MetaSignupModalProps) {
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [companyName, setCompanyName] = useState("");

  useEffect(() => {
    // Initialize Facebook SDK
    window.fbAsyncInit = function () {
      window.FB.init({
        appId: "1920311502273206",
        cookie: true,
        xfbml: true,
        version: "v18.0",
      });
    };

    // Load Facebook SDK Script safely
    const loadFBSdk = () => {
      if (document.getElementById("facebook-jssdk")) return;
      const js = document.createElement("script");
      js.id = "facebook-jssdk";
      js.src = "https://connect.facebook.net/en_US/sdk.js";
      const fjs = document.getElementsByTagName("script")[0];
      if (fjs && fjs.parentNode) {
        fjs.parentNode.insertBefore(js, fjs);
      }
    };
    loadFBSdk();
  }, []);

  // Official Meta Embedded Signup SDK Handler for Solution Partners
  const handleFacebookSignup = () => {
    if (!window.FB) {
      alert("Facebook SDK is still loading. Please try again in a moment.");
      return;
    }

    onContinueWithFacebook?.(companyWebsite, companyName);
    onClose();

    window.FB.login(
      function (response: any) {
        if (response.authResponse) {
          const code =
            response.authResponse.code || response.authResponse.accessToken;
          const sessionInfo = response.authResponse.sessionInfo || {};

          const wabaId =
            sessionInfo.waba_id || sessionInfo.whatsapp_business_account_id;
          const phoneNumberId = sessionInfo.phone_number_id;
          const displayPhone = sessionInfo.display_phone_number;
          const metaDisplayName = sessionInfo.display_name || sessionInfo.name;

          fetch("/api/configuration/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              code,
              wabaId,
              phoneNumberId,
              displayPhone,
              website: companyWebsite,
              name: metaDisplayName || companyName,
            }),
          })
            .then((res) => res.json())
            .then((data) => {
              if (data.success) {
                alert(
                  "WhatsApp channel and credit line connected successfully!"
                );
                window.location.reload();
              } else {
                alert(
                  "Error: " + (data.error || "Failed to register channel")
                );
              }
            })
            .catch((err) => {
              console.error(err);
              alert("Error registering channel details.");
            });
        } else {
          alert("User cancelled login or did not fully authorize.");
        }
      },
      {
        config_id: "29289016107403485",
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {
            solutionID: "1660427402252843",
          },
          sessionInfoVersion: 3,
        },
      }
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center z-50 p-4 text-xs text-slate-900"
      style={UI_FONT}
    >
      <div
        className={`${CARD_CLASS} max-w-2xl w-full p-6 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto overflow-x-hidden`}
      >
        <div
          className="sticky top-0 -mx-6 -mt-6 mb-1 h-1 z-10"
          style={TOP_BAR_GRADIENT}
        />

        <div className="flex justify-between items-start gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              <span>Embedded Signup › Solution Partner</span>
            </div>
            <h2 className="text-base font-black text-slate-950 tracking-tight mt-0.5">
              Get started with WhatsApp&apos;s Business API
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-[#043629] font-black text-lg cursor-pointer"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <p className="text-slate-600 leading-relaxed">
          WhatsApp is one of the most popular communication applications in the
          world. WhatsApp is a Facebook company and requires a Facebook account
          and Facebook Business Manager to set up.
        </p>

        <div className="space-y-2">
          <h3 className="font-black text-[#043629] flex items-center gap-1.5 text-xs uppercase tracking-[0.06em]">
            <span>👈</span>
            <span>What you will need</span>
          </h3>
          <ul className="list-disc list-inside space-y-1 text-slate-600 pl-1">
            <li>Access to Facebook Business Manager</li>
            <li>A viable Phone Number for WhatsApp</li>
            <li>Your business&apos;s legal address and details</li>
            <li>Verify your Facebook Business</li>
            <li>Full access to the WhatsApp Business account</li>
            <li>The ID should belong to the business you manage</li>
            <li>FB user ID must manage templates, phone numbers, QR codes</li>
          </ul>
        </div>

        <div className="space-y-3 bg-[#f3f7f5] p-4 rounded-2xl border border-slate-200/85">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] w-36 shrink-0">
              Company Website:
            </label>
            <input
              type="text"
              placeholder="https://example.com"
              value={companyWebsite}
              onChange={(e) => setCompanyWebsite(e.target.value)}
              className="border border-slate-200 rounded-xl px-3.5 py-2 w-full sm:w-80 bg-white text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 transition"
              style={MONO_FONT}
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] w-36 shrink-0">
              Company Name:
            </label>
            <input
              type="text"
              placeholder="Company Name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="border border-slate-200 rounded-xl px-3.5 py-2 w-full sm:w-80 bg-white text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 transition"
            />
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <h3 className="font-black text-[#043629] flex items-center gap-1.5 text-xs uppercase tracking-[0.06em]">
            <span>👈</span>
            <span>
              To continue you need access to your Facebook business account,
              including:
            </span>
          </h3>
          <ul className="list-disc list-inside space-y-1 text-slate-600 pl-1">
            <li>
              Your company&apos;s{" "}
              <span className="text-emerald-800 font-bold">
                legal name and address
              </span>
            </li>
            <li>A display name and short description</li>
            <li>A valid email address</li>
            <li>A valid mobile number</li>
            <li>A business-owned phone number</li>
          </ul>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleFacebookSignup}
            className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-5 py-2.5 rounded-xl shadow-xs cursor-pointer text-xs flex items-center gap-2 transition"
          >
            <span>👤</span>
            <span>Continue with Facebook</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-extrabold px-5 py-2.5 rounded-xl cursor-pointer text-xs transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}