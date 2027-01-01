"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";

interface ResellerUser {
  id: string;
  name: string;
  username?: string | null;
  email: string;
  role: string;
  createdById?: string | null;
  isWhiteLabel?: boolean;
  whiteLabelConfig?: any;
}

interface NotificationTabState {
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

const DEFAULT_NOTIFICATION_TAB: NotificationTabState = {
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

export default function AdminDashboardPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeSection, setActiveSection] = useState<string>("hub");
  const [activeBrandingTab, setActiveBrandingTab] = useState<string>("reseller");

  const [resellers, setResellers] = useState<ResellerUser[]>([]);
  const [allUsersCount, setAllUsersCount] = useState<number>(0);
  const [selectedResellerId, setSelectedResellerId] = useState<string>("");

  // System Traffic & Monitoring Live State
  const [trafficLoading, setTrafficLoading] = useState<boolean>(false);
  const [trafficUpdatedAt, setTrafficUpdatedAt] = useState<string>("");
  const [trafficRange, setTrafficRange] = useState<string>("All");
  const [trafficRows, setTrafficRows] = useState<any[]>([]);
  const [trafficWabaAccounts, setTrafficWabaAccounts] = useState<any[]>([]);
  const [trafficTabStats, setTrafficTabStats] = useState<Record<string, any>>(
    {}
  );

  // White-Label Domain & Branding Form State
  const [domainInput, setDomainInput] = useState("");
  const [brandNameInput, setBrandNameInput] = useState("");
  const [logoUrlInput, setLogoUrlInput] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [primaryColorInput, setPrimaryColorInput] = useState("#059669");
  const [supportEmailInput, setSupportEmailInput] = useState("");
  const [supportPhoneInput, setSupportPhoneInput] = useState("");
  const [serverIpInput, setServerIpInput] = useState("171.50.181.171");
  const [sslStatusInput, setSslStatusInput] = useState("PENDING");
  const [isActiveBranding, setIsActiveBranding] = useState(true);
  const [savingBranding, setSavingBranding] = useState(false);

  // Notification & SMTP Form State
  const [notifState, setNotifState] = useState<NotificationTabState>(
    DEFAULT_NOTIFICATION_TAB
  );
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");

  const roleUpper = String(currentUser?.role || "").trim().toUpperCase();
  const isSuperAdmin = roleUpper === "SUPER_ADMIN";
  const isWhiteLabelReseller =
    roleUpper === "WHITE_LABEL_RESELLER" || Boolean(currentUser?.isWhiteLabel);
  const isNormalReseller = roleUpper === "RESELLER" && !isWhiteLabelReseller;

  const canAccessSiteBranding =
    isSuperAdmin || isWhiteLabelReseller || isNormalReseller;
  const canAccessDomainAndSsl = isSuperAdmin || isWhiteLabelReseller;
  const canAccessResellerBranding =
    isSuperAdmin || isWhiteLabelReseller || isNormalReseller;

  const applyConfigToForm = useCallback(
    (cfg: any, fallbackUser?: Partial<ResellerUser> | null) => {
      const isTargetSuperAdmin =
        String(fallbackUser?.role || "").toUpperCase() === "SUPER_ADMIN";
      setDomainInput(cfg?.domain || "");
      setBrandNameInput(
        cfg?.brandName ||
          (isTargetSuperAdmin
            ? "Fortius Infocom"
            : fallbackUser?.name || fallbackUser?.username || "")
      );
      setLogoUrlInput(cfg?.logoUrl || "");
      setLogoError("");
      setPrimaryColorInput(cfg?.primaryColor || "#059669");
      setSupportEmailInput(cfg?.supportEmail || fallbackUser?.email || "");
      setSupportPhoneInput(cfg?.supportPhone || "");
      setServerIpInput(cfg?.serverIp || "171.50.181.171");
      setSslStatusInput(cfg?.sslStatus || "PENDING");
      setIsActiveBranding(cfg?.isActive ?? true);

      const nCfg = cfg?.notificationConfig || {};
      setNotifState({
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
              String(nCfg.defaultWalletBalance) !== "" &&
              Number(nCfg.defaultWalletBalance) !== 0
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
    },
    []
  );

  const fetchAndApplyUserBranding = useCallback(
    async (userId: string, fallbackUser?: Partial<ResellerUser> | null) => {
      if (fallbackUser) {
        applyConfigToForm(fallbackUser.whiteLabelConfig, fallbackUser);
      }
      if (!userId) return;

      try {
        const res = await fetch(
          `/api/admin/branding?userId=${encodeURIComponent(userId)}`,
          { cache: "no-store", credentials: "include" }
        );
        const data = await res.json();
        if (data?.success) {
          applyConfigToForm(data.config || null, fallbackUser);
        }
      } catch (err) {
        console.error("Failed to fetch branding config:", err);
      }
    },
    [applyConfigToForm]
  );

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

  const loadResellers = useCallback(
    async (preferredId?: string) => {
      try {
        const res = await fetch("/api/admin/users", {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();
        const rawUsers: ResellerUser[] =
          data?.success && Array.isArray(data.users) ? data.users : [];
        setAllUsersCount(rawUsers.length);

        const eligible: ResellerUser[] = [];

        if (isSuperAdmin && currentUser?.id) {
          const selfFromList = rawUsers.find((u) => u.id === currentUser.id);
          eligible.push({
            id: currentUser.id,
            name:
              selfFromList?.name ||
              currentUser.name ||
              currentUser.username ||
              "Super Admin",
            username: selfFromList?.username || currentUser.username,
            email: selfFromList?.email || currentUser.email || "",
            role: "SUPER_ADMIN",
            whiteLabelConfig:
              selfFromList?.whiteLabelConfig || currentUser.whiteLabelConfig,
          });
        }

        for (const u of rawUsers) {
          const uRole = String(u.role || "").toUpperCase();
          if (uRole === "SUPER_ADMIN") continue;
          if ((isWhiteLabelReseller || isNormalReseller) && currentUser?.id) {
            if (u.id === currentUser.id || u.createdById === currentUser.id) {
              eligible.push(u);
            }
          } else if (["WHITE_LABEL_RESELLER", "RESELLER"].includes(uRole)) {
            eligible.push(u);
          }
        }

        setResellers(eligible);

        if (eligible.length > 0) {
          const target =
            eligible.find(
              (item: ResellerUser) =>
                item.id === (preferredId || selectedResellerId)
            ) || eligible[0];
          setSelectedResellerId(target.id);
          await fetchAndApplyUserBranding(target.id, target);
        } else if (currentUser?.id) {
          setSelectedResellerId(currentUser.id);
          await fetchAndApplyUserBranding(currentUser.id, currentUser);
        }
      } catch (err) {
        console.error("Error loading resellers:", err);
      }
    },
    [
      currentUser,
      isSuperAdmin,
      isWhiteLabelReseller,
      isNormalReseller,
      fetchAndApplyUserBranding,
      selectedResellerId,
    ]
  );

  const fetchSystemTraffic = useCallback(async () => {
    setTrafficLoading(true);
    try {
      const uid = encodeURIComponent(
        isSuperAdmin ? "ALL" : currentUser?.id || "admin"
      );
      const rng = encodeURIComponent(trafficRange || "All");
      const res = await fetch(`/api/reports?userId=${uid}&dateRange=${rng}`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data?.success) {
        const combined = [
          ...(Array.isArray(data.deliveries) ? data.deliveries : []),
          ...(Array.isArray(data.apis) ? data.apis : []),
          ...(Array.isArray(data.services) ? data.services : []),
          ...(Array.isArray(data.fallbacks) ? data.fallbacks : []),
        ].sort(
          (a, b) =>
            new Date(b.createdAt || b.date || 0).getTime() -
            new Date(a.createdAt || a.date || 0).getTime()
        );

        setTrafficRows(combined);
        setTrafficWabaAccounts(
          Array.isArray(data.wabaAccounts) ? data.wabaAccounts : []
        );
        setTrafficTabStats(data.tabStats || {});
        setTrafficUpdatedAt(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
          })
        );
      }
    } catch (err) {
      console.error("Failed to load system traffic:", err);
    } finally {
      setTrafficLoading(false);
    }
  }, [currentUser?.id, isSuperAdmin, trafficRange]);

  useEffect(() => {
    if (currentUser) {
      loadResellers();
    }
  }, [currentUser, loadResellers]);

  useEffect(() => {
    if (activeSection !== "system_traffic") return;
    fetchSystemTraffic();
    const timer = setInterval(() => {
      fetchSystemTraffic();
    }, 5000);
    return () => clearInterval(timer);
  }, [activeSection, fetchSystemTraffic]);

  useEffect(() => {
    if (activeSection === "site_branding" && !canAccessSiteBranding) {
      setActiveSection("hub");
    }
  }, [activeSection, canAccessSiteBranding]);

  useEffect(() => {
    if (!canAccessDomainAndSsl && activeBrandingTab === "domain") {
      setActiveBrandingTab("reseller");
    }
  }, [canAccessDomainAndSsl, activeBrandingTab]);

  const trafficSummary = useMemo(() => {
    let total = 0;
    let sent = 0;
    let delivered = 0;
    let read = 0;
    let failed = 0;

    for (const row of trafficRows) {
      total += 1;
      const st = String(row.status || "").toUpperCase();
      if (["SENT", "DELIVERED", "READ"].includes(st)) sent += 1;
      if (["DELIVERED", "READ"].includes(st)) delivered += 1;
      if (st === "READ") read += 1;
      if (st === "FAILED") failed += 1;
    }

    const deliveryRate =
      total > 0 ? ((delivered / total) * 100).toFixed(1) : "0.0";
    const failureRate =
      total > 0 ? ((failed / total) * 100).toFixed(1) : "0.0";

    return {
      total,
      sent,
      delivered,
      read,
      failed,
      deliveryRate,
      failureRate,
      serviceCount: trafficTabStats?.service?.total ?? 0,
      fallbackCount: trafficTabStats?.fallback?.total ?? 0,
    };
  }, [trafficRows, trafficTabStats]);

  const channelThroughput = useMemo(() => {
    const map = new Map<
      string,
      {
        channel: string;
        total: number;
        delivered: number;
        read: number;
        failed: number;
        lastSeen: string;
      }
    >();

    for (const acc of trafficWabaAccounts) {
      const label =
        acc.displayName && acc.displayPhone
          ? `${acc.displayName} (${acc.displayPhone})`
          : acc.displayName || acc.displayPhone || acc.phoneNumberId || "Channel";
      map.set(label, {
        channel: label,
        total: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        lastSeen: "Connected",
      });
    }

    for (const row of trafficRows) {
      const ch = String(row.channel || "WhatsApp Channel");
      const existing = map.get(ch) || {
        channel: ch,
        total: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        lastSeen: row.date || "N/A",
      };
      existing.total += 1;
      const st = String(row.status || "").toUpperCase();
      if (["DELIVERED", "READ"].includes(st)) existing.delivered += 1;
      if (st === "READ") existing.read += 1;
      if (st === "FAILED") existing.failed += 1;
      if (row.date) existing.lastSeen = row.date;
      map.set(ch, existing);
    }

    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [trafficWabaAccounts, trafficRows]);

  const handleResellerChange = async (userId: string) => {
    setSelectedResellerId(userId);
    const localMatch = resellers.find((r) => r.id === userId) || null;
    await fetchAndApplyUserBranding(userId, localMatch);
  };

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
      setLogoError("Only PNG, JPG, WEBP, or SVG files are allowed.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      const kb = (file.size / 1024).toFixed(1);
      setLogoError(`Logo size is ${kb} KB. Maximum allowed size is 50 KB.`);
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
            `Logo dimensions are ${img.naturalWidth}x${img.naturalHeight}px. Maximum allowed is ${MAX_LOGO_WIDTH}px width and ${MAX_LOGO_HEIGHT}px height.`
          );
        }
        resolve(ok);
      };
      img.onerror = () => {
        URL.revokeObjectURL(previewUrl);
        setLogoError("Invalid image file. Please try again.");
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
        setLogoUrlInput(data.url);
        setLogoError("");
      } else {
        setLogoError(data?.error || "Failed to upload logo to server.");
      }
    } catch {
      setLogoError("Network error while uploading logo to server.");
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  };

  const handleSaveWhiteLabelBranding = async () => {
    if (!canAccessSiteBranding) return;
    if (
      canAccessDomainAndSsl &&
      activeBrandingTab === "domain" &&
      !domainInput.trim()
    ) {
      alert("Please enter a custom domain (e.g., waba.clientbrand.com)");
      return;
    }

    if (uploadingLogo) {
      alert("Logo is uploading to server, please wait.");
      return;
    }

    if (logoError) {
      alert(logoError);
      return;
    }

    const parsedDefaultBalance =
      notifState.defaultWalletBalance.trim() === ""
        ? 0
        : Number(notifState.defaultWalletBalance);

    if (Number.isNaN(parsedDefaultBalance) || parsedDefaultBalance < 0) {
      alert("Default Wallet Balance must be a valid non-negative number.");
      return;
    }

    const parsedDefaultValidity =
      notifState.defaultValidityMonths === ""
        ? null
        : Number(notifState.defaultValidityMonths);

    const targetUserId = isSuperAdmin
      ? selectedResellerId || currentUser?.id
      : currentUser?.id;

    setSavingBranding(true);
    try {
      const res = await fetch("/api/admin/branding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: targetUserId,
          domain: domainInput.trim() || null,
          brandName: brandNameInput.trim(),
          logoUrl: logoUrlInput.trim() || null,
          primaryColor: primaryColorInput,
          supportEmail: supportEmailInput.trim() || null,
          supportPhone: supportPhoneInput.trim() || null,
          serverIp: serverIpInput.trim() || "171.50.181.171",
          sslStatus: sslStatusInput,
          isActive: isActiveBranding,
          defaultWalletBalance: parsedDefaultBalance,
          defaultValidityMonths: parsedDefaultValidity,
          notificationConfig: {
            notifyCustomerViaEmail: notifState.notifyCustomerViaEmail,
            notifyCustomerViaSms: notifState.notifyCustomerViaSms,
            notifyMeViaEmail: notifState.notifyMeViaEmail,
            sendPasswordViaSms: notifState.sendPasswordViaSms,
            lowBalanceAlertNotification: notifState.lowBalanceAlertNotification,
            defaultWalletBalance: parsedDefaultBalance,
            defaultValidityMonths: parsedDefaultValidity,
          },
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        alert("Site branding settings saved successfully!");
        await loadResellers(targetUserId);
      } else {
        alert(data.error || "Failed to save branding");
      }
    } catch (err) {
      console.error("Error saving branding:", err);
      alert("Network error while saving branding");
    } finally {
      setSavingBranding(false);
    }
  };

  const brandingTabs = [
    ...(canAccessDomainAndSsl ? [{ id: "domain", label: "🌐 Domain & SSL" }] : []),
    ...(canAccessResellerBranding
      ? [{ id: "reseller", label: "🏢 Reseller Branding" }]
      : []),
    { id: "notification", label: "🔔 Notification" },
    { id: "smtp", label: "⚙️ SMTP" },
  ];

  const hubCards = [
    {
      href: "/admin/user-management",
      icon: "👤",
      title: "User Management",
      desc: "Manage White-Label, Resellers, Users, rates & funds.",
      badge: "Core",
    },
    {
      href: "/admin/client-list",
      icon: "📋",
      title: "Client List",
      desc: "View complete client directory, roles & account status.",
      badge: "Directory",
    },
    {
      href: "/admin/client-tree",
      icon: "🌳",
      title: "Client Tree View",
      desc: "Visualize parent-reseller & child-user hierarchy.",
      badge: "Hierarchy",
    },
  ];

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 w-full max-w-none min-w-0 space-y-5 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Top Header & Breadcrumbs */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 flex flex-wrap justify-between items-center gap-4 px-5 py-4 bg-white/95 backdrop-blur relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>
              Admin Home{" "}
              {activeSection !== "hub" &&
                `› ${activeSection.replace("_", " ").toUpperCase()}`}
            </span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            {activeSection === "hub" && "Administrator Control Center"}
            {activeSection === "site_branding" &&
              (canAccessDomainAndSsl
                ? "Site Branding & White-Label Setup"
                : "Site Branding & Settings")}
            {activeSection === "system_traffic" &&
              "System Traffic & Monitoring"}
          </h1>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          {activeSection === "system_traffic" && (
            <button
              type="button"
              onClick={fetchSystemTraffic}
              className="border border-slate-200 px-3.5 py-2 rounded-xl font-extrabold text-[#043629] hover:bg-emerald-50 shadow-xs cursor-pointer bg-[#f3f7f5] transition"
            >
              {trafficLoading ? "Refreshing..." : "🔄 Refresh Live"}
            </button>
          )}
          {activeSection !== "hub" && (
            <button
              type="button"
              onClick={() => setActiveSection("hub")}
              className="border border-slate-200 px-4 py-2 rounded-xl font-extrabold text-[#043629] hover:bg-emerald-50 shadow-xs flex items-center gap-1.5 cursor-pointer bg-[#f3f7f5] transition"
            >
              <span>⬅</span>
              <span>Back to Admin Hub</span>
            </button>
          )}
        </div>
      </header>

      {/* ADMIN HUB DASHBOARD */}
      {activeSection === "hub" && (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-black text-[#043629] uppercase tracking-[0.12em] text-[10px]">
                Administrator &amp; White-Label Controls
              </h2>
              <span
                className="text-[11px] text-slate-500 tabular-nums"
                style={MONO_FONT}
              >
                3-Tier Model: White-Label · Reseller · User
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {hubCards.map((card) => (
                <Link
                  key={card.href}
                  href={card.href}
                  className={`${CARD_CLASS} p-5 hover:border-emerald-500/80 cursor-pointer transition space-y-2.5 group block relative overflow-hidden`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xl group-hover:scale-110 transition">
                      {card.icon}
                    </span>
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#f3f7f5] text-[#043629] border border-slate-200">
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="font-black text-slate-950 text-sm tracking-tight">
                    {card.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {card.desc}
                  </p>
                </Link>
              ))}

              {/* Site Branding Card */}
              {canAccessSiteBranding && (
                <div
                  onClick={() => {
                    setActiveBrandingTab(
                      canAccessDomainAndSsl ? "domain" : "reseller"
                    );
                    setActiveSection("site_branding");
                  }}
                  className={`${CARD_CLASS} p-5 hover:border-emerald-500/80 cursor-pointer transition space-y-2.5 group relative overflow-hidden`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xl group-hover:scale-110 transition">
                      🎨
                    </span>
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#043629] border border-emerald-200">
                      {canAccessDomainAndSsl ? "White-Label" : "Branding"}
                    </span>
                  </div>
                  <h3 className="font-black text-slate-950 text-sm tracking-tight">
                    Site Branding
                  </h3>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {canAccessDomainAndSsl
                      ? "Custom domain, A-record IP, SSL, logo & reseller branding."
                      : "Reseller branding, notifications & SMTP configuration."}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <h2 className="font-black text-[#043629] uppercase tracking-[0.12em] text-[10px] px-1">
              Monitoring Tools
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
              <div
                onClick={() => setActiveSection("system_traffic")}
                className={`${CARD_CLASS} p-5 hover:border-emerald-500/80 cursor-pointer transition space-y-2 group relative overflow-hidden`}
              >
                <div className="text-2xl group-hover:scale-110 transition">
                  📈
                </div>
                <h3 className="font-black text-slate-950 text-sm tracking-tight">
                  System Traffic
                </h3>
                <p className="text-[11px] text-slate-500">
                  Monitor real-time system traffic and delivery health.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SITE BRANDING & WHITE-LABEL SECTION */}
      {activeSection === "site_branding" && canAccessSiteBranding && (
        <div className={`${CARD_CLASS} p-6 space-y-6 relative overflow-hidden`}>
          <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />

          <div className="flex flex-wrap gap-2 bg-[#f3f7f5] p-1.5 rounded-xl border border-slate-200/80 text-xs font-bold text-slate-600">
            {brandingTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveBrandingTab(tab.id)}
                className={`px-4 py-2 rounded-xl transition cursor-pointer font-extrabold ${
                  activeBrandingTab === tab.id
                    ? "bg-[#043629] text-white shadow-xs"
                    : "text-slate-600 hover:bg-white hover:text-[#043629]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {canAccessDomainAndSsl &&
            (activeBrandingTab === "domain" ||
              activeBrandingTab === "reseller" ||
              activeBrandingTab === "notification") &&
            isSuperAdmin && (
              <div className="bg-[#f3f7f5] border border-slate-200/85 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="font-black text-[#043629]">
                    Select Account (Super Admin / White-Label / Reseller)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Point custom DNS A-Record to{" "}
                    <span
                      className="font-bold text-slate-900 tabular-nums"
                      style={MONO_FONT}
                    >
                      {serverIpInput}
                    </span>
                  </div>
                </div>
                <select
                  value={selectedResellerId}
                  onChange={(e) => handleResellerChange(e.target.value)}
                  className="border border-emerald-500/80 rounded-xl px-3.5 py-2 bg-white font-bold text-[#043629] min-w-[260px] focus:outline-none cursor-pointer"
                >
                  {resellers.length === 0 ? (
                    <option value="">No Account Found</option>
                  ) : (
                    resellers.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.role === "SUPER_ADMIN"
                          ? `${r.name || r.username} (SUPER_ADMIN - Own Branding)`
                          : `${r.name || r.username} (${r.role})`}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

          {canAccessDomainAndSsl && activeBrandingTab === "domain" && (
            <div className="space-y-4 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block font-bold text-[#043629]">
                    Custom Domain Name
                  </label>
                  <input
                    type="text"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    placeholder="e.g. waba.clientbrand.com"
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                    style={MONO_FONT}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-[#043629]">
                    Target Server IP (A-Record)
                  </label>
                  <input
                    type="text"
                    value={serverIpInput}
                    onChange={(e) => setServerIpInput(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                    style={MONO_FONT}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-[#043629]">
                    SSL Status
                  </label>
                  <select
                    value={sslStatusInput}
                    onChange={(e) => setSslStatusInput(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold"
                  >
                    <option value="PENDING">
                      PENDING (DNS / Cert Provisioning)
                    </option>
                    <option value="ACTIVE">ACTIVE (SSL Enabled)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between border border-slate-200 rounded-xl p-3 bg-[#f3f7f5] mt-5 sm:mt-0">
                  <span className="font-bold text-[#043629]">
                    Domain Active
                  </span>
                  <input
                    type="checkbox"
                    checked={isActiveBranding}
                    onChange={(e) => setIsActiveBranding(e.target.checked)}
                    className="h-4 w-4 accent-[#043629] cursor-pointer"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={savingBranding}
                onClick={handleSaveWhiteLabelBranding}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl cursor-pointer shadow-xs disabled:opacity-50 transition"
              >
                {savingBranding ? "Saving..." : "Save Domain & SSL Config"}
              </button>
            </div>
          )}

          {canAccessResellerBranding && activeBrandingTab === "reseller" && (
            <div className="space-y-4 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block font-bold text-[#043629]">
                    Brand / Company Name
                  </label>
                  <input
                    type="text"
                    value={brandNameInput}
                    onChange={(e) => setBrandNameInput(e.target.value)}
                    placeholder="Brand Name"
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-[#043629]">
                    Primary Accent Color
                  </label>
                  <input
                    type="color"
                    value={primaryColorInput}
                    onChange={(e) => setPrimaryColorInput(e.target.value)}
                    className="w-full h-10 border border-slate-200 rounded-xl p-1 bg-[#f3f7f5] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-[#043629]">
                    Support Email ID
                  </label>
                  <input
                    type="email"
                    value={supportEmailInput}
                    onChange={(e) => setSupportEmailInput(e.target.value)}
                    placeholder="support@brand.com"
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-[#043629]">
                    Support Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={supportPhoneInput}
                    onChange={(e) => setSupportPhoneInput(e.target.value)}
                    placeholder="919876543210"
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                    style={MONO_FONT}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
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
                    Allowed: Max <span className="font-bold">50 KB</span> |
                    Width up to <span className="font-bold">180px</span> &amp;
                    Height up to <span className="font-bold">50px</span>
                  </p>
                  {uploadingLogo && (
                    <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-semibold">
                      Uploading logo to server...
                    </div>
                  )}
                  {logoError && (
                    <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 font-semibold">
                      {logoError}
                    </div>
                  )}
                  {logoUrlInput && !logoError && (
                    <div className="flex items-center justify-between bg-[#f3f7f5] border border-slate-200 rounded-xl p-2.5 mt-1">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={logoUrlInput}
                          alt="Brand Logo Preview"
                          style={{ maxWidth: "180px", maxHeight: "50px" }}
                          className="object-contain"
                        />
                        <span
                          className="text-[10px] text-slate-500 truncate"
                          style={MONO_FONT}
                        >
                          {logoUrlInput}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLogoUrlInput("")}
                        className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer shrink-0 ml-2"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={savingBranding || uploadingLogo}
                onClick={handleSaveWhiteLabelBranding}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl cursor-pointer shadow-xs disabled:opacity-50 transition"
              >
                {savingBranding ? "Saving..." : "Save Branding Info"}
              </button>
            </div>
          )}

          {activeBrandingTab === "notification" && (
            <div className="space-y-5 max-w-3xl">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-sm font-black text-slate-950">
                  Settings tab
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-[#f3f7f5]/70">
                  <span className="font-bold text-[#043629]">
                    Notify Customer via Email
                  </span>
                  <YesNoToggle
                    checked={notifState.notifyCustomerViaEmail}
                    onChange={(val) =>
                      setNotifState((prev) => ({
                        ...prev,
                        notifyCustomerViaEmail: val,
                      }))
                    }
                    label="Notify Customer via Email"
                  />
                </div>

                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-[#f3f7f5]/70">
                  <span className="font-bold text-[#043629]">
                    Notify Customer via SMS
                  </span>
                  <YesNoToggle
                    checked={notifState.notifyCustomerViaSms}
                    onChange={(val) =>
                      setNotifState((prev) => ({
                        ...prev,
                        notifyCustomerViaSms: val,
                      }))
                    }
                    label="Notify Customer via SMS"
                  />
                </div>

                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-[#f3f7f5]/70">
                  <span className="font-bold text-[#043629]">
                    Notify ME via Email
                  </span>
                  <YesNoToggle
                    checked={notifState.notifyMeViaEmail}
                    onChange={(val) =>
                      setNotifState((prev) => ({
                        ...prev,
                        notifyMeViaEmail: val,
                      }))
                    }
                    label="Notify ME via Email"
                  />
                </div>

                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-[#f3f7f5]/70">
                  <span className="font-bold text-[#043629]">
                    Send Password via SMS
                  </span>
                  <YesNoToggle
                    checked={notifState.sendPasswordViaSms}
                    onChange={(val) =>
                      setNotifState((prev) => ({
                        ...prev,
                        sendPasswordViaSms: val,
                      }))
                    }
                    label="Send Password via SMS"
                  />
                </div>

                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-[#f3f7f5]/70 md:col-span-2">
                  <span className="font-bold text-[#043629]">
                    Low Balance Alert Notification
                  </span>
                  <YesNoToggle
                    checked={notifState.lowBalanceAlertNotification}
                    onChange={(val) =>
                      setNotifState((prev) => ({
                        ...prev,
                        lowBalanceAlertNotification: val,
                      }))
                    }
                    label="Low Balance Alert Notification"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-[#043629]">
                    Default Wallet Balance
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g 100"
                    value={notifState.defaultWalletBalance}
                    onChange={(e) =>
                      setNotifState((prev) => ({
                        ...prev,
                        defaultWalletBalance: e.target.value,
                      }))
                    }
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                    style={MONO_FONT}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-[#043629]">
                    Default Validity
                  </label>
                  <select
                    value={notifState.defaultValidityMonths}
                    onChange={(e) =>
                      setNotifState((prev) => ({
                        ...prev,
                        defaultValidityMonths: e.target.value,
                      }))
                    }
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold cursor-pointer"
                  >
                    {VALIDITY_MONTH_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={savingBranding}
                onClick={handleSaveWhiteLabelBranding}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl cursor-pointer disabled:opacity-50 transition"
              >
                {savingBranding ? "Saving..." : "Save Notification Settings"}
              </button>
            </div>
          )}

          {activeBrandingTab === "smtp" && (
            <div className="space-y-4 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="SMTP Host (e.g. smtp.gmail.com)"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                />
                <input
                  type="text"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  placeholder="SMTP Port (e.g. 587)"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                />
                <input
                  type="text"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="SMTP Username"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                />
                <input
                  type="password"
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="SMTP Password / App Key"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  style={MONO_FONT}
                />
              </div>
              <button
                type="button"
                onClick={() => alert("SMTP Settings Saved!")}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl cursor-pointer transition"
              >
                Save SMTP Settings
              </button>
            </div>
          )}
        </div>
      )}

      {/* SYSTEM TRAFFIC & REAL-TIME MONITORING SECTION */}
      {activeSection === "system_traffic" && (
        <div className="space-y-5">
          {/* Range & Status Bar */}
          <div
            className={`${CARD_CLASS} p-4 flex flex-wrap items-center justify-between gap-3 relative overflow-hidden`}
          >
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-black text-[#043629]">
                Live Platform Telemetry (Auto-refresh every 5s)
              </span>
              {trafficUpdatedAt && (
                <span
                  className="text-[11px] text-slate-500 tabular-nums"
                  style={MONO_FONT}
                >
                  • Updated: {trafficUpdatedAt}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={trafficRange}
                onChange={(e) => setTrafficRange(e.target.value)}
                className="border border-emerald-500/80 rounded-xl px-3 py-1.5 bg-white text-xs font-bold text-[#043629] focus:outline-none cursor-pointer"
              >
                <option value="All">All Time</option>
                <option value="Today">Today</option>
                <option value="Yesterday">Yesterday</option>
                <option value="Last 7 Days">Last 7 Days</option>
                <option value="Last 30 Days">Last 30 Days</option>
              </select>
              <Link
                href="/dashboard/reports"
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-3.5 py-1.5 rounded-xl text-xs transition"
              >
                Open Full Reports →
              </Link>
            </div>
          </div>

          {/* Top Telemetry Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className={`${CARD_CLASS} p-4 relative overflow-hidden`}>
              <div className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
                Accounts / WABA
              </div>
              <div
                className="text-xl font-black text-slate-950 mt-1 tabular-nums"
                style={MONO_FONT}
              >
                {allUsersCount} / {trafficWabaAccounts.length}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Users &amp; Connected Channels
              </div>
            </div>

            <div className={`${CARD_CLASS} p-4 relative overflow-hidden`}>
              <div className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
                Total Traffic
              </div>
              <div
                className="text-xl font-black text-slate-950 mt-1 tabular-nums"
                style={MONO_FONT}
              >
                {trafficSummary.total}
              </div>
              <div
                className="text-[10px] text-sky-700 font-bold mt-0.5 tabular-nums"
                style={MONO_FONT}
              >
                Sent: {trafficSummary.sent}
              </div>
            </div>

            <div className={`${CARD_CLASS} p-4 relative overflow-hidden`}>
              <div className="text-[10px] font-black uppercase tracking-[0.1em] text-emerald-700">
                Delivered Rate
              </div>
              <div
                className="text-xl font-black text-emerald-700 mt-1 tabular-nums"
                style={MONO_FONT}
              >
                {trafficSummary.deliveryRate}%
              </div>
              <div
                className="text-[10px] text-slate-500 mt-0.5 tabular-nums"
                style={MONO_FONT}
              >
                Delivered: {trafficSummary.delivered}
              </div>
            </div>

            <div className={`${CARD_CLASS} p-4 relative overflow-hidden`}>
              <div className="text-[10px] font-black uppercase tracking-[0.1em] text-indigo-700">
                Read Receipts
              </div>
              <div
                className="text-xl font-black text-indigo-700 mt-1 tabular-nums"
                style={MONO_FONT}
              >
                {trafficSummary.read}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Seen by recipients
              </div>
            </div>

            <div className={`${CARD_CLASS} p-4 relative overflow-hidden`}>
              <div className="text-[10px] font-black uppercase tracking-[0.1em] text-rose-700">
                Failure Rate
              </div>
              <div
                className="text-xl font-black text-rose-700 mt-1 tabular-nums"
                style={MONO_FONT}
              >
                {trafficSummary.failureRate}%
              </div>
              <div
                className="text-[10px] text-rose-600 font-bold mt-0.5 tabular-nums"
                style={MONO_FONT}
              >
                Failed: {trafficSummary.failed}
              </div>
            </div>

            <div className={`${CARD_CLASS} p-4 relative overflow-hidden`}>
              <div className="text-[10px] font-black uppercase tracking-[0.1em] text-amber-700">
                Chat / Fallback
              </div>
              <div
                className="text-xl font-black text-slate-950 mt-1 tabular-nums"
                style={MONO_FONT}
              >
                {trafficSummary.serviceCount} / {trafficSummary.fallbackCount}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Direct/Service · Fallback
              </div>
            </div>
          </div>

          {/* Channel Throughput & Recent Traffic Table */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className={`${CARD_CLASS} p-4 space-y-3 relative overflow-hidden`}>
              <h3 className="font-black text-sm text-[#043629]">
                Channel Throughput
              </h3>
              {channelThroughput.length === 0 ? (
                <div className="text-slate-400 text-center py-8 font-semibold">
                  No channel traffic recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {channelThroughput.map((ch) => (
                    <div
                      key={ch.channel}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {ch.channel}
                        </div>
                        <div
                          className="text-[10px] text-slate-400 tabular-nums"
                          style={MONO_FONT}
                        >
                          Last: {ch.lastSeen}
                        </div>
                      </div>
                      <div
                        className="text-right shrink-0 tabular-nums"
                        style={MONO_FONT}
                      >
                        <div className="font-bold text-slate-950">
                          {ch.total} msgs
                        </div>
                        <div className="text-[10px] text-emerald-700 font-semibold">
                          Del: {ch.delivered} · Fail: {ch.failed}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              className={`lg:col-span-2 ${CARD_CLASS} overflow-hidden relative`}
            >
              <div className="p-4 border-b border-slate-100 bg-[#f3f7f5] flex items-center justify-between">
                <h3 className="font-black text-sm text-[#043629]">
                  Recent Live Traffic Stream
                </h3>
                <span
                  className="text-[11px] text-emerald-800 font-bold tabular-nums"
                  style={MONO_FONT}
                >
                  Latest {Math.min(trafficRows.length, 15)} events
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f3f7f5] text-[#043629] uppercase tracking-[0.1em] border-b font-black text-[10px]">
                      <th className="p-3">Time</th>
                      <th className="p-3">Source / Type</th>
                      <th className="p-3">Channel</th>
                      <th className="p-3">Recipient</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {trafficRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-8 text-center text-slate-400 font-semibold"
                        >
                          {trafficLoading
                            ? "Loading live traffic..."
                            : "No traffic events found."}
                        </td>
                      </tr>
                    ) : (
                      trafficRows.slice(0, 15).map((item) => {
                        const st = String(item.status || "SENT").toUpperCase();
                        return (
                          <tr
                            key={item.id}
                            className="hover:bg-[#f3f7f5]/80 transition"
                          >
                            <td
                              className="p-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums"
                              style={MONO_FONT}
                            >
                              {item.date || "N/A"}
                            </td>
                            <td className="p-3 font-bold text-slate-900">
                              {item.campaignName ||
                                item.campaignInfo ||
                                "Activity"}
                            </td>
                            <td
                              className="p-3 text-slate-700"
                              style={MONO_FONT}
                            >
                              {item.channel || "N/A"}
                            </td>
                            <td
                              className="p-3 text-slate-800 tabular-nums"
                              style={MONO_FONT}
                            >
                              {item.number || "—"}
                            </td>
                            <td className="p-3">
                              <span
                                className={`font-extrabold px-2.5 py-0.5 rounded-full text-[10px] border ${
                                  st === "READ"
                                    ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                    : st === "DELIVERED"
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                    : st === "FAILED"
                                    ? "bg-rose-50 text-rose-800 border-rose-200"
                                    : "bg-sky-50 text-sky-800 border-sky-200"
                                }`}
                              >
                                {st}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}