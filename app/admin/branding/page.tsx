"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface ResellerAccount {
  id: string;
  name?: string | null;
  username?: string | null;
  email: string;
  phone?: string | null;
  role: string;
  whiteLabelConfig?: any;
}

interface NotificationSettingsState {
  notifyCustomerViaEmail: boolean;
  notifyCustomerViaSms: boolean;
  notifyMeViaEmail: boolean;
  sendPasswordViaSms: boolean;
  lowBalanceAlertNotification: boolean;
  defaultWalletBalance: string;
  defaultValidityMonths: string;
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

const MAX_LOGO_BYTES = 50 * 1024; // 50 KB
const MAX_LOGO_WIDTH = 180;
const MAX_LOGO_HEIGHT = 50;

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsState = {
  notifyCustomerViaEmail: false,
  notifyCustomerViaSms: false,
  notifyMeViaEmail: false,
  sendPasswordViaSms: false,
  lowBalanceAlertNotification: true,
  defaultWalletBalance: "",
  defaultValidityMonths: "",
};

const VALIDITY_MONTH_OPTIONS = [
  { value: "", label: "Select Month" },
  ...Array.from({ length: 24 }, (_, i) => {
    const m = i + 1;
    return {
      value: String(m),
      label: m === 1 ? "1 Month" : `${m} Months`,
    };
  }),
];

function YesNoToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <div className="inline-flex items-center gap-2 select-none">
      <span
        className={`text-[11px] font-extrabold ${
          !checked ? "text-rose-600" : "text-slate-400"
        }`}
      >
        No
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
          checked ? "bg-[#043629]" : "bg-rose-500"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
      <span
        className={`text-[11px] font-extrabold ${
          checked ? "text-emerald-700" : "text-slate-400"
        }`}
      >
        Yes
      </span>
    </div>
  );
}

export default function SiteBrandingPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [activeSection, setActiveSection] = useState<
    "domain" | "branding" | "notification" | "smtp"
  >("domain");

  const [accounts, setAccounts] = useState<ResellerAccount[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");

  const [brandName, setBrandName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#059669");
  const [domain, setDomain] = useState("");
  const [serverIp, setServerIp] = useState("171.50.181.171");
  const [sslStatus, setSslStatus] = useState("PENDING");
  const [supportEmail, setSupportEmail] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [notifSettings, setNotifSettings] = useState<NotificationSettingsState>(
    DEFAULT_NOTIFICATION_SETTINGS
  );

  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpFromEmail, setSmtpFromEmail] = useState("");

  const roleUpper = String(currentUser?.role || "").trim().toUpperCase();
  const isSuperAdmin = roleUpper === "SUPER_ADMIN";
  const canUseBranding =
    isSuperAdmin ||
    roleUpper === "WHITE_LABEL_RESELLER" ||
    roleUpper === "RESELLER";

  const applyConfig = useCallback((cfg: any, fallbackUser?: any) => {
    setBrandName(
      cfg?.brandName || fallbackUser?.name || fallbackUser?.username || ""
    );
    setLogoUrl(cfg?.logoUrl || "");
    setLogoError("");
    setFaviconUrl(cfg?.faviconUrl || "");
    setPrimaryColor(cfg?.primaryColor || "#059669");
    setDomain(cfg?.domain || "");
    setServerIp(cfg?.serverIp || "171.50.181.171");
    setSslStatus(cfg?.sslStatus || "PENDING");
    setSupportEmail(cfg?.supportEmail || fallbackUser?.email || "");
    setSupportPhone(cfg?.supportPhone || fallbackUser?.phone || "");
    setIsActive(cfg?.isActive ?? true);

    const nCfg = cfg?.notificationConfig || cfg || {};
    setNotifSettings({
      notifyCustomerViaEmail: Boolean(
        nCfg.notifyCustomerViaEmail ?? nCfg.notifyCustomerEmail ?? false
      ),
      notifyCustomerViaSms: Boolean(
        nCfg.notifyCustomerViaSms ?? nCfg.notifyCustomerSms ?? false
      ),
      notifyMeViaEmail: Boolean(
        nCfg.notifyMeViaEmail ?? nCfg.notifyAdminEmail ?? false
      ),
      sendPasswordViaSms: Boolean(
        nCfg.sendPasswordViaSms ?? nCfg.sendPasswordSms ?? false
      ),
      lowBalanceAlertNotification: Boolean(
        nCfg.lowBalanceAlertNotification ?? nCfg.lowBalanceAlert ?? true
      ),
      defaultWalletBalance:
        cfg?.defaultWalletBalance !== undefined &&
        cfg?.defaultWalletBalance !== null &&
        Number(cfg.defaultWalletBalance) > 0
          ? String(cfg.defaultWalletBalance)
          : nCfg.defaultWalletBalance !== undefined &&
            nCfg.defaultWalletBalance !== null &&
            String(nCfg.defaultWalletBalance) !== ""
          ? String(nCfg.defaultWalletBalance)
          : "",
      defaultValidityMonths:
        cfg?.defaultValidityMonths !== undefined &&
        cfg?.defaultValidityMonths !== null &&
        Number(cfg.defaultValidityMonths) > 0
          ? String(cfg.defaultValidityMonths)
          : nCfg.defaultValidityMonths !== undefined &&
            nCfg.defaultValidityMonths !== null &&
            String(nCfg.defaultValidityMonths) !== ""
          ? String(nCfg.defaultValidityMonths)
          : "",
    });

    const sCfg = cfg?.smtpConfig || {};
    setSmtpHost(sCfg.host || "");
    setSmtpPort(sCfg.port ? String(sCfg.port) : "587");
    setSmtpUser(sCfg.user || "");
    setSmtpPass(sCfg.pass || "");
    setSmtpFromEmail(sCfg.fromEmail || cfg?.supportEmail || "");
  }, []);

  const loadBrandingByUserId = useCallback(
    async (userId: string, fallbackUser?: any) => {
      if (!userId) return;
      try {
        const res = await fetch(
          `/api/admin/branding?userId=${encodeURIComponent(userId)}`,
          { cache: "no-store", credentials: "include" }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data?.success && data?.config) {
          applyConfig(data.config, fallbackUser);
        } else {
          applyConfig(fallbackUser?.whiteLabelConfig || null, fallbackUser);
        }
      } catch (err) {
        console.error("Error loading branding:", err);
      }
    },
    [applyConfig]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!currentUser || !canUseBranding) return;

    if (!isSuperAdmin) {
      setSelectedUserId(currentUser.id);
      loadBrandingByUserId(currentUser.id, currentUser);
      return;
    }

    fetch("/api/admin/users", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const list: ResellerAccount[] = Array.isArray(data?.users)
          ? data.users
          : [];
        const resellersOnly = list.filter((u) => {
          const r = String(u.role || "").toUpperCase();
          return r === "WHITE_LABEL_RESELLER" || r === "RESELLER";
        });
        setAccounts(resellersOnly);

        if (resellersOnly.length > 0) {
          setSelectedUserId(resellersOnly[0].id);
          loadBrandingByUserId(resellersOnly[0].id, resellersOnly[0]);
        } else {
          setSelectedUserId(currentUser.id);
          loadBrandingByUserId(currentUser.id, currentUser);
        }
      })
      .catch(() => {});
  }, [currentUser, canUseBranding, isSuperAdmin, loadBrandingByUserId]);

  const handleLogoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setLogoError("");
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/svg+xml",
    ];
    if (!allowedTypes.includes(file.type)) {
      setLogoError("Sirf PNG, JPG, WEBP ya SVG file allow hai.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      const kb = (file.size / 1024).toFixed(1);
      setLogoError(`Logo size ${kb} KB hai. Maximum 50 KB allowed hai.`);
      e.target.value = "";
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    const img = new Image();

    const dimensionsValid = await new Promise<boolean>((resolve) => {
      img.onload = () => {
        const ok =
          img.naturalWidth <= MAX_LOGO_WIDTH &&
          img.naturalHeight <= MAX_LOGO_HEIGHT;
        URL.revokeObjectURL(previewUrl);
        if (!ok) {
          setLogoError(
            `Logo dimensions ${img.naturalWidth}x${img.naturalHeight}px hain. Maximum Width ${MAX_LOGO_WIDTH}px aur Height ${MAX_LOGO_HEIGHT}px allowed hai.`
          );
        }
        resolve(ok);
      };
      img.onerror = () => {
        URL.revokeObjectURL(previewUrl);
        setLogoError("Invalid image file. Kripya dobara try karein.");
        resolve(false);
      };
      img.src = previewUrl;
    });

    if (!dimensionsValid) {
      e.target.value = "";
      return;
    }

    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/admin/branding/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();

      if (res.ok && data?.success && data?.url) {
        setLogoUrl(data.url);
        setLogoError("");
      } else {
        setLogoError(data?.error || "Server par logo upload nahi ho saka.");
      }
    } catch {
      setLogoError("Server par logo upload karte waqt network error aaya.");
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUseBranding) return;

    if (!brandName.trim()) {
      alert("Please enter a Brand Name.");
      return;
    }

    if (uploadingLogo) {
      alert("Logo server par upload ho raha hai, kripya thoda ruk jaayein.");
      return;
    }

    if (logoError) {
      alert(logoError);
      return;
    }

    const parsedDefaultBalance =
      notifSettings.defaultWalletBalance.trim() === ""
        ? 0
        : Number(notifSettings.defaultWalletBalance);

    if (Number.isNaN(parsedDefaultBalance) || parsedDefaultBalance < 0) {
      alert("Default Wallet Balance must be a valid non-negative number.");
      return;
    }

    const parsedDefaultValidity =
      notifSettings.defaultValidityMonths === ""
        ? null
        : Number(notifSettings.defaultValidityMonths);

    setSaving(true);
    try {
      const targetUserId = isSuperAdmin
        ? selectedUserId || currentUser?.id
        : currentUser?.id;

      const res = await fetch("/api/admin/branding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: targetUserId,
          brandName: brandName.trim(),
          logoUrl: logoUrl.trim() || null,
          faviconUrl: faviconUrl.trim() || null,
          primaryColor: primaryColor.trim() || "#059669",
          domain: domain.trim() || null,
          serverIp: serverIp.trim() || "171.50.181.171",
          sslStatus,
          supportEmail: supportEmail.trim() || null,
          supportPhone: supportPhone.trim() || null,
          isActive,
          defaultWalletBalance: parsedDefaultBalance,
          defaultValidityMonths: parsedDefaultValidity,
          notificationConfig: {
            notifyCustomerViaEmail: notifSettings.notifyCustomerViaEmail,
            notifyCustomerViaSms: notifSettings.notifyCustomerViaSms,
            notifyMeViaEmail: notifSettings.notifyMeViaEmail,
            sendPasswordViaSms: notifSettings.sendPasswordViaSms,
            lowBalanceAlertNotification:
              notifSettings.lowBalanceAlertNotification,
            defaultWalletBalance: parsedDefaultBalance,
            defaultValidityMonths: parsedDefaultValidity,
          },
          smtpConfig: {
            host: smtpHost.trim() || null,
            port: Number(smtpPort || 587),
            user: smtpUser.trim() || null,
            pass: smtpPass || null,
            fromEmail: smtpFromEmail.trim() || null,
          },
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        alert("Site branding & notification settings saved successfully!");
        if (data.config) {
          applyConfig(data.config);
        }
      } else {
        alert(data.error || data.message || "Failed to save site branding.");
      }
    } catch (err) {
      console.error("Save branding error:", err);
      alert("Network error while saving branding.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 text-xs"
        style={UI_FONT}
      >
        <div className={`${CARD_CLASS} p-8 text-slate-500 font-semibold`}>
          Loading branding settings...
        </div>
      </div>
    );
  }

  if (!canUseBranding) {
    return (
      <div
        className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 text-xs"
        style={UI_FONT}
      >
        <div className={`${CARD_CLASS} p-8 space-y-3`}>
          <h1 className="text-base font-black text-slate-950">Site Branding</h1>
          <p className="text-slate-500">
            This page is restricted to Resellers, White-Label Resellers, and
            Admins.
          </p>
          <Link
            href="/"
            className="inline-block bg-[#043629] hover:bg-[#064e3b] text-white px-4 py-2 rounded-xl font-extrabold transition"
          >
            Go Back
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 space-y-4 w-full max-w-none min-w-0 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Top Header */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 flex flex-wrap justify-between items-center gap-4 px-5 py-4 bg-white/95 backdrop-blur relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={TOP_BAR_GRADIENT}
        />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>Admin Home › Site Branding &amp; White-Label Setup</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Site Branding &amp; White-Label Setup
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold ${
              isActive
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
            style={MONO_FONT}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isActive ? "bg-emerald-600" : "bg-rose-500"
              }`}
            />
            {isActive ? "ACTIVE" : "INACTIVE"}
          </span>
          <Link
            href="/admin"
            className="border border-slate-200 px-4 py-2 rounded-xl font-extrabold text-[#043629] hover:bg-emerald-50 bg-[#f3f7f5] transition"
          >
            ⬅ Back to Admin Hub
          </Link>
        </div>
      </header>

      <form
        onSubmit={handleSaveBranding}
        className={`${CARD_CLASS} w-full p-6 space-y-6 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={TOP_BAR_GRADIENT}
        />

        {isSuperAdmin && accounts.length > 0 && (
          <div className="space-y-1.5 bg-[#f3f7f5] p-4 rounded-xl border border-slate-200/85">
            <label className="block font-bold text-[#043629]">
              Select Reseller / White-Label Account
            </label>
            <select
              value={selectedUserId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedUserId(id);
                const found = accounts.find((a) => a.id === id);
                loadBrandingByUserId(id, found);
              }}
              className="w-full border border-emerald-500/80 rounded-xl p-2.5 bg-white font-semibold text-slate-800 focus:outline-none"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name || acc.username} ({acc.email}) — {acc.role}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2 bg-[#f3f7f5] p-1.5 rounded-xl border border-slate-200/80 font-bold text-slate-600">
          {[
            { id: "domain", label: "🌐 Domain & SSL" },
            { id: "branding", label: "🏢 Reseller Branding" },
            { id: "notification", label: "🔔 Notification" },
            { id: "smtp", label: "✉️ SMTP" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                activeSection === tab.id
                  ? "bg-[#043629] text-white shadow-xs"
                  : "text-slate-600 hover:bg-white hover:text-[#043629]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeSection === "domain" && (
          <div className="w-full space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-[#043629]">
                  Brand Name *
                </label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Enter brand name"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-[#043629]">
                  Custom Domain
                </label>
                <input
                  type="text"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="e.g. waba.clientbrand.com"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  style={MONO_FONT}
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-[#043629]">
                  Server IP (A-Record)
                </label>
                <input
                  type="text"
                  value={serverIp}
                  onChange={(e) => setServerIp(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-[#043629]">
                  SSL Status
                </label>
                <select
                  value={sslStatus}
                  onChange={(e) => setSslStatus(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="ACTIVE">ACTIVE</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between border border-slate-200 rounded-xl p-3.5 bg-[#f3f7f5]">
              <span className="font-bold text-[#043629]">
                Branding Active
              </span>
              <YesNoToggle
                checked={isActive}
                onChange={setIsActive}
                label="Branding Active"
              />
            </div>
          </div>
        )}

        {activeSection === "branding" && (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block font-bold text-[#043629]">
                Upload Brand Logo to Server (Max 50 KB • 180px × 50px)
              </label>
              <input
                type="file"
                disabled={uploadingLogo}
                accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoFileChange}
                className="w-full border border-slate-200 rounded-xl p-2 bg-[#f3f7f5] focus:bg-white text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:font-extrabold file:bg-[#043629] file:text-white hover:file:bg-[#064e3b] cursor-pointer disabled:opacity-60"
              />
              <p className="text-[11px] text-slate-500">
                Allowed: Max <span className="font-semibold">50 KB</span> |
                Width up to <span className="font-semibold">180px</span> &amp;
                Height up to <span className="font-semibold">50px</span>
              </p>
              {uploadingLogo && (
                <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-medium">
                  Server par logo upload ho raha hai...
                </div>
              )}
              {logoError && (
                <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 font-medium">
                  {logoError}
                </div>
              )}
              {logoUrl && !logoError && (
                <div className="flex items-center justify-between bg-[#f3f7f5] border border-slate-200 rounded-xl p-2.5 mt-1">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={logoUrl}
                      alt="Brand Logo Preview"
                      style={{ maxWidth: "180px", maxHeight: "50px" }}
                      className="object-contain"
                    />
                    <span
                      className="text-[10px] text-slate-500 truncate"
                      style={MONO_FONT}
                    >
                      {logoUrl}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLogoUrl("")}
                    className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer shrink-0 ml-2"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#043629]">
                Favicon URL
              </label>
              <input
                type="text"
                value={faviconUrl}
                onChange={(e) => setFaviconUrl(e.target.value)}
                placeholder="https://example.com/favicon.ico"
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#043629]">
                Support Email
              </label>
              <input
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                placeholder="support@brand.com"
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#043629]">
                Support Phone
              </label>
              <input
                type="text"
                value={supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
                placeholder="919876543210"
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                style={MONO_FONT}
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#043629]">
                Primary Color
              </label>
              <input
                type="text"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                style={MONO_FONT}
              />
            </div>
          </div>
        )}

        {activeSection === "notification" && (
          <div className="w-full space-y-6">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-sm font-black text-slate-950 tracking-tight">
                Settings tab
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Default Wallet Balance and Default Validity automatically apply
                when creating new child users under this account.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                <span className="font-bold text-slate-800">
                  Notify Customer via Email
                </span>
                <YesNoToggle
                  checked={notifSettings.notifyCustomerViaEmail}
                  onChange={(val) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      notifyCustomerViaEmail: val,
                    }))
                  }
                  label="Notify Customer via Email"
                />
              </div>

              <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                <span className="font-bold text-slate-800">
                  Notify Customer via SMS
                </span>
                <YesNoToggle
                  checked={notifSettings.notifyCustomerViaSms}
                  onChange={(val) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      notifyCustomerViaSms: val,
                    }))
                  }
                  label="Notify Customer via SMS"
                />
              </div>

              <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                <span className="font-bold text-slate-800">
                  Notify ME via Email
                </span>
                <YesNoToggle
                  checked={notifSettings.notifyMeViaEmail}
                  onChange={(val) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      notifyMeViaEmail: val,
                    }))
                  }
                  label="Notify ME via Email"
                />
              </div>

              <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                <span className="font-bold text-slate-800">
                  Send Password via SMS
                </span>
                <YesNoToggle
                  checked={notifSettings.sendPasswordViaSms}
                  onChange={(val) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      sendPasswordViaSms: val,
                    }))
                  }
                  label="Send Password via SMS"
                />
              </div>

              <div className="flex items-center justify-between py-2.5 border-b border-slate-100 md:col-span-2">
                <span className="font-bold text-slate-800">
                  Low Balance Alert Notification
                </span>
                <YesNoToggle
                  checked={notifSettings.lowBalanceAlertNotification}
                  onChange={(val) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      lowBalanceAlertNotification: val,
                    }))
                  }
                  label="Low Balance Alert Notification"
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="block font-bold text-[#043629]">
                  Default Wallet Balance
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g 100"
                  value={notifSettings.defaultWalletBalance}
                  onChange={(e) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      defaultWalletBalance: e.target.value,
                    }))
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="block font-bold text-[#043629]">
                  Default Validity
                </label>
                <select
                  value={notifSettings.defaultValidityMonths}
                  onChange={(e) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      defaultValidityMonths: e.target.value,
                    }))
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 cursor-pointer font-semibold text-slate-800"
                >
                  {VALIDITY_MONTH_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {activeSection === "smtp" && (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block font-bold text-[#043629]">
                SMTP Host
              </label>
              <input
                type="text"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="smtp.example.com"
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                style={MONO_FONT}
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#043629]">
                SMTP Port
              </label>
              <input
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(e.target.value)}
                placeholder="587"
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                style={MONO_FONT}
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#043629]">
                SMTP Username
              </label>
              <input
                type="text"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="user@example.com"
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[#043629]">
                SMTP Password
              </label>
              <input
                type="password"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                style={MONO_FONT}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block font-bold text-[#043629]">
                From Email
              </label>
              <input
                type="email"
                value={smtpFromEmail}
                onChange={(e) => setSmtpFromEmail(e.target.value)}
                placeholder="noreply@brand.com"
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving || uploadingLogo}
            className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl cursor-pointer disabled:opacity-50 transition shadow-xs"
          >
            {saving ? "Saving..." : "Save Branding"}
          </button>
        </div>
      </form>
    </div>
  );
}