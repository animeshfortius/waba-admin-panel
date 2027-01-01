"use client";

import BalanceTransferModal from "@/components/BalanceTransferModal";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface BaseRates {
  utility: number;
  service: number;
  authentication: number;
  marketing: number;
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

function toSafeRate(raw: string, fallback: number): number {
  if (raw.trim() === "") return 0;
  const parsed = parseFloat(raw);
  return Number.isNaN(parsed) || !Number.isFinite(parsed) ? fallback : parsed;
}

function isRechargeOnlyTransaction(tx: any): boolean {
  const amt = Number(tx?.amount ?? 0);
  if (amt < 0) return false;

  const combined = [
    tx?.type,
    tx?.creditType,
    tx?.description,
    tx?.remarks,
    tx?.reason,
  ]
    .map((v) => String(v || "").toLowerCase())
    .join(" ");

  if (
    combined.includes("delivered") ||
    combined.includes("delivery") ||
    combined.includes("camp_") ||
    combined.includes("campaign") ||
    combined.includes("message") ||
    combined.includes("msg ") ||
    combined.includes("debit")
  ) {
    return false;
  }

  return true;
}

function ManageRatesModal({
  user,
  onClose,
  onSuccess,
}: {
  user: any;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [utilityRate, setUtilityRate] = useState<number>(0.115);
  const [serviceRate, setServiceRate] = useState<number>(0.115);
  const [authRate, setAuthRate] = useState<number>(0.115);
  const [marketingRate, setMarketingRate] = useState<number>(0.785);
  const [baseRates, setBaseRates] = useState<BaseRates>({
    utility: 0.115,
    service: 0.115,
    authentication: 0.115,
    marketing: 0.785,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.id) {
      fetch(`/api/admin/rates?userId=${encodeURIComponent(user.id)}`, {
        cache: "no-store",
        credentials: "include",
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.success && data?.rates) {
            setUtilityRate(Number(data.rates.utility ?? 0.115));
            setServiceRate(Number(data.rates.service ?? 0.115));
            setAuthRate(Number(data.rates.authentication ?? 0.115));
            setMarketingRate(Number(data.rates.marketing ?? 0.785));
          }
          if (data?.baseRates) {
            setBaseRates({
              utility: Number(data.baseRates.utility ?? 0.115),
              service: Number(data.baseRates.service ?? 0.115),
              authentication: Number(data.baseRates.authentication ?? 0.115),
              marketing: Number(data.baseRates.marketing ?? 0.785),
            });
          }
        })
        .catch((err) => console.error("Error fetching rates:", err));
    }
  }, [user]);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setBaseRates((prev) => ({
            utility: Number(data.user.utilityRate ?? prev.utility),
            service: Number(data.user.serviceRate ?? prev.service),
            authentication: Number(data.user.authRate ?? prev.authentication),
            marketing: Number(data.user.perMsgRate ?? prev.marketing),
          }));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const cleanRates = {
        utility: Number(Number(utilityRate || 0).toFixed(4)),
        service: Number(Number(serviceRate || 0).toFixed(4)),
        authentication: Number(Number(authRate || 0).toFixed(4)),
        marketing: Number(Number(marketingRate || 0).toFixed(4)),
      };

      const res = await fetch("/api/admin/rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: user.id,
          rates: cleanRates,
          utilityRate: cleanRates.utility,
          serviceRate: cleanRates.service,
          authRate: cleanRates.authentication,
          marketingRate: cleanRates.marketing,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert("Rates updated successfully!");
        onSuccess();
      } else {
        alert(data.message || data.error || "Failed to update rates");
      }
    } catch (err) {
      console.error("Error updating rates:", err);
      alert("Network error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
      style={UI_FONT}
    >
      <div
        className={`${CARD_CLASS} max-w-4xl w-full p-6 shadow-2xl space-y-4 relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-black text-slate-950 tracking-tight">
              Manage User Rates ({user?.username || user?.name || "User"})
            </h3>
            <p className="text-[11px] text-slate-500">
              Configure per-unit selling rates against base cost.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 font-bold text-lg cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-slate-200/85">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f3f7f5] text-[#043629] border-b text-[10px] uppercase tracking-[0.1em] font-black">
                  <th className="p-3">COUNTRY INFO</th>
                  <th className="p-3">CHANNEL TYPE</th>
                  <th className="p-3">MY RATE / UNIT</th>
                  <th className="p-3">SELLING RATE / UNIT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="p-3 font-semibold text-slate-800">
                    🇮🇳 (91) INDIA – IN
                  </td>
                  <td className="p-3 text-slate-600">Utility</td>
                  <td className="p-3">
                    <span
                      className="bg-emerald-50 text-[#043629] border border-emerald-200 px-2.5 py-1 rounded-full font-bold tabular-nums"
                      style={MONO_FONT}
                    >
                      {baseRates.utility.toFixed(4)}
                    </span>
                  </td>
                  <td className="p-3">
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      value={utilityRate}
                      onChange={(e) =>
                        setUtilityRate(toSafeRate(e.target.value, utilityRate))
                      }
                      className="border border-slate-200 rounded-xl p-2 w-32 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold tabular-nums"
                      style={MONO_FONT}
                      required
                    />
                  </td>
                </tr>

                <tr>
                  <td className="p-3 font-semibold text-slate-800">
                    🇮🇳 (91) INDIA – IN
                  </td>
                  <td className="p-3 text-slate-600">Service</td>
                  <td className="p-3">
                    <span
                      className="bg-emerald-50 text-[#043629] border border-emerald-200 px-2.5 py-1 rounded-full font-bold tabular-nums"
                      style={MONO_FONT}
                    >
                      {baseRates.service.toFixed(4)}
                    </span>
                  </td>
                  <td className="p-3">
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      value={serviceRate}
                      onChange={(e) =>
                        setServiceRate(toSafeRate(e.target.value, serviceRate))
                      }
                      className="border border-slate-200 rounded-xl p-2 w-32 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold tabular-nums"
                      style={MONO_FONT}
                      required
                    />
                  </td>
                </tr>

                <tr>
                  <td className="p-3 font-semibold text-slate-800">
                    🇮🇳 (91) INDIA – IN
                  </td>
                  <td className="p-3 text-slate-600">Authentication</td>
                  <td className="p-3">
                    <span
                      className="bg-emerald-50 text-[#043629] border border-emerald-200 px-2.5 py-1 rounded-full font-bold tabular-nums"
                      style={MONO_FONT}
                    >
                      {baseRates.authentication.toFixed(4)}
                    </span>
                  </td>
                  <td className="p-3">
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      value={authRate}
                      onChange={(e) =>
                        setAuthRate(toSafeRate(e.target.value, authRate))
                      }
                      className="border border-slate-200 rounded-xl p-2 w-32 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold tabular-nums"
                      style={MONO_FONT}
                      required
                    />
                  </td>
                </tr>

                <tr>
                  <td className="p-3 font-semibold text-slate-800">
                    🇮🇳 (91) INDIA – IN
                  </td>
                  <td className="p-3 text-slate-600">Marketing</td>
                  <td className="p-3">
                    <span
                      className="bg-emerald-50 text-[#043629] border border-emerald-200 px-2.5 py-1 rounded-full font-bold tabular-nums"
                      style={MONO_FONT}
                    >
                      {baseRates.marketing.toFixed(4)}
                    </span>
                  </td>
                  <td className="p-3">
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      value={marketingRate}
                      onChange={(e) =>
                        setMarketingRate(toSafeRate(e.target.value, marketingRate))
                      }
                      className="border border-slate-200 rounded-xl p-2 w-32 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold tabular-nums"
                      style={MONO_FONT}
                      required
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl font-extrabold hover:bg-emerald-50 cursor-pointer transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl font-extrabold disabled:opacity-50 shadow-xs cursor-pointer transition"
            >
              {loading ? "Saving..." : "Save Rates"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UserManagementPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("profile");
  const [whatsappSubTab, setWhatsappSubTab] = useState("accountSettings");

  const [currentAdminId, setCurrentAdminId] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("");
  const [hasWhiteLabelBranding, setHasWhiteLabelBranding] = useState(true);

  const [wabaChannels, setWabaChannels] = useState<any[]>([]);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showRegisterApiModal, setShowRegisterApiModal] = useState(false);
  const [showDeregisterModal, setShowDeregisterModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showCreditLineModal, setShowCreditLineModal] = useState(false);
  const [showSettingApiModal, setShowSettingApiModal] = useState(false);
  const [channelActionRunning, setChannelActionRunning] = useState<string | null>(
    null
  );
  const [businessDetailsView, setBusinessDetailsView] = useState<{
    displayName: string;
    businessId: string;
    businessName: string;
    wabaId: string;
    phoneId: string;
    wabaNumber: string;
    qualityRating?: string;
    updatedAt: string;
  } | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingChannel, setDeletingChannel] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<any>(null);
  const [webhookUrlInput, setWebhookUrlInput] = useState("");
  const [tpsInput, setTpsInput] = useState("50");

  const [whatsappSettings, setWhatsappSettings] = useState({
    whatsappApiEnabled: true,
    secureReporting: false,
    internationalAccount: false,
    chatbotEnabled: true,
    accountActive: true,
    broadcastEnabled: true,
    flowsEnabled: true,
    liveChatEnabled: true,
    maxAccountsLimit: 3,
    allowExtraAccountsOverride: false,
  });

  const [bspSettings, setBspSettings] = useState({
    bspEmbeddedSignupEnabled: true,
    bspWebhookVerified: false,
    bspEnvironment: "LIVE" as "LIVE" | "SANDBOX",
  });
  const [savingBspSettings, setSavingBspSettings] = useState(false);

  const [emailSettings, setEmailSettings] = useState({
    emailLoginAlert: true,
    emailCreditAlert: true,
    emailLowBalanceAlert: true,
    emailDailyReport: false,
    loginOtpVerification: false,
  });
  const [savingEmailSettings, setSavingEmailSettings] = useState(false);

  const [messageSettings, setMessageSettings] = useState({
    outboundMessagesEnabled: true,
    templateSyncEnabled: true,
    mediaMessagesEnabled: true,
    autoOptOutEnabled: true,
    messageTpsLimit: 50,
    dailyMessageLimit: 0,
  });
  const [savingMessageSettings, setSavingMessageSettings] = useState(false);

  const [showFundModal, setShowFundModal] = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const [showWhitelistModal, setShowWhitelistModal] = useState(false);
  const [whitelistInput, setWhitelistInput] = useState("");
  const [showAddUserModal, setShowAddUserModal] = useState(false);

  const [newUserData, setNewUserData] = useState({
    username: "",
    password: "",
    phone: "",
    email: "",
    expiryDate: "",
    role: "USER",
    customDomain: "",
    brandName: "",
  });
  const [addUserLoading, setAddUserLoading] = useState(false);
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);

  const [whitelistNumbers, setWhitelistNumbers] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    role: "USER",
    status: "Active",
    expiryDate: "2026-10-29",
  });

  const [changePasswordToggle, setChangePasswordToggle] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState("");

  const [walletBalance, setWalletBalance] = useState(0);
  const [oversellBalance, setOversellBalance] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);

  const normalizedRole = String(currentUserRole || "").trim().toUpperCase();
  const isSuperAdmin = normalizedRole === "SUPER_ADMIN";
  const isWhiteLabelReseller = normalizedRole === "WHITE_LABEL_RESELLER";
  const canViewAllWhatsappSubTabs = isSuperAdmin;

  const allowedWhatsappSubTabs = canViewAllWhatsappSubTabs
    ? [
        { id: "accountSettings", label: "Account Settings" },
        { id: "messageManagement", label: "Message Management" },
        { id: "channelList", label: "Channel List" },
        { id: "bspConfig", label: "BSP Configuration" },
      ]
    : [{ id: "accountSettings", label: "Account Settings" }];

  useEffect(() => {
    const isAllowed = allowedWhatsappSubTabs.some(
      (tab) => tab.id === whatsappSubTab
    );
    if (!isAllowed) {
      setWhatsappSubTab("accountSettings");
    }
  }, [allowedWhatsappSubTabs, whatsappSubTab]);

  const sanitizeUsersForViewer = useCallback(
    (list: any[]) => {
      if (!Array.isArray(list)) return [];
      if (isSuperAdmin) return list;
      return list.filter(
        (u) => String(u?.role || "").trim().toUpperCase() !== "SUPER_ADMIN"
      );
    },
    [isSuperAdmin]
  );

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        console.warn("GET /api/admin/users status:", res.status);
        return;
      }
      const data = await res.json();
      const list = data.users || (Array.isArray(data) ? data : []);
      const safeList = sanitizeUsersForViewer(list);
      if (Array.isArray(safeList) && safeList.length > 0) {
        setAllUsers(safeList);
      }
    } catch (err) {
      console.error("Error fetching users:", err);
    }
  }, [sanitizeUsersForViewer]);

  useEffect(() => {
    const adminRole =
      localStorage.getItem("userRole") || localStorage.getItem("adminRole") || "";
    const adminId =
      localStorage.getItem("userId") || localStorage.getItem("adminId") || "";

    if (adminRole) setCurrentUserRole(adminRole);
    if (adminId) setCurrentAdminId(adminId);

    fetch("/api/auth/me", { credentials: "include", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.user) {
          if (data.user.id) setCurrentAdminId(data.user.id);
          if (data.user.role) setCurrentUserRole(data.user.role);
          const cfg = data.user.whiteLabelConfig;
          const brandingDone = Boolean(
            cfg &&
              (String(cfg.brandName || "").trim() ||
                String(cfg.domain || "").trim())
          );
          setHasWhiteLabelBranding(brandingDone);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const refreshSelectedUserFunds = async (userId: string) => {
    const refRes = await fetch(
      `/api/admin/funds?userId=${encodeURIComponent(userId)}`,
      { credentials: "include", cache: "no-store" }
    );
    const refData = await refRes.json();
    if (refData.success) {
      const nextActual = Number(refData.actualBalance ?? 0);
      const nextVirtual = Number(refData.virtualBalance ?? 0);
      const nextWallet = Number(refData.walletBalance ?? nextActual);
      const rechargeOnlyTx = Array.isArray(refData.transactions)
        ? refData.transactions.filter(isRechargeOnlyTransaction)
        : [];
      setWalletBalance(nextWallet);
      setOversellBalance(nextVirtual);
      setTransactions(rechargeOnlyTx);
      setSelectedUser((prev: any) =>
        prev && prev.id === userId
          ? {
              ...prev,
              actualBalance: nextActual,
              virtualBalance: nextVirtual,
              walletBalance: nextWallet,
            }
          : prev
      );
    }
  };

  const handleOpenAddUserModal = () => {
    if (isWhiteLabelReseller && !hasWhiteLabelBranding) {
      alert("Please fill your Site Branding information before creating a user.");
      router.push("/admin/branding");
      return;
    }
    setShowAddUserModal(true);
  };

  const handleSuggestionSelect = (user: any) => {
    setSearchQuery(user.name || user.username || user.email || "");
    setShowSuggestions(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);

    if (value.trim().length > 0) {
      const query = value.toLowerCase().trim();
      const matches = allUsers.filter(
        (u) =>
          u.name?.toLowerCase().includes(query) ||
          u.username?.toLowerCase().includes(query) ||
          u.email?.toLowerCase().includes(query) ||
          String(u.phone || "").includes(query)
      );
      setSuggestions(matches);
      setShowSuggestions(true);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const applySelectedUser = (found: any) => {
    if (
      !isSuperAdmin &&
      String(found?.role || "").trim().toUpperCase() === "SUPER_ADMIN"
    ) {
      alert(`User "${searchQuery.trim()}" not found in database!`);
      setSelectedUser(null);
      return;
    }

    const parsedLimit = Number(found.maxAccountsLimit ?? 3);
    const safeLimit =
      Number.isFinite(parsedLimit) && parsedLimit >= 3 ? parsedLimit : 3;

    const envVal =
      String(found.bspEnvironment || "LIVE").toUpperCase() === "SANDBOX"
        ? "SANDBOX"
        : "LIVE";

    setSelectedUser(found);
    setFormData({
      name: found.name || found.username || "",
      email: found.email || "",
      phone: found.phone || "",
      role: found.role || "USER",
      status: found.accountActive === false ? "Inactive" : "Active",
      expiryDate: found.expiryDate
        ? String(found.expiryDate).substring(0, 10)
        : "2026-10-29",
    });

    setWhatsappSettings({
      whatsappApiEnabled: found.whatsappApiEnabled ?? true,
      chatbotEnabled: found.chatbotEnabled ?? true,
      secureReporting: found.secureReporting ?? false,
      internationalAccount: found.internationalAccount ?? false,
      accountActive: found.accountActive ?? true,
      broadcastEnabled: found.broadcastEnabled ?? true,
      flowsEnabled: found.flowsEnabled ?? true,
      liveChatEnabled: found.liveChatEnabled ?? true,
      maxAccountsLimit: safeLimit,
      allowExtraAccountsOverride: Boolean(found.allowExtraAccountsOverride),
    });

    setBspSettings({
      bspEmbeddedSignupEnabled: found.bspEmbeddedSignupEnabled ?? true,
      bspWebhookVerified: Boolean(found.bspWebhookVerified),
      bspEnvironment: envVal,
    });

    setEmailSettings({
      emailLoginAlert: found.emailLoginAlert ?? true,
      emailCreditAlert: found.emailCreditAlert ?? true,
      emailLowBalanceAlert: found.emailLowBalanceAlert ?? true,
      emailDailyReport: Boolean(found.emailDailyReport),
      loginOtpVerification: Boolean(found.loginOtpVerification),
    });

    setMessageSettings({
      outboundMessagesEnabled: found.outboundMessagesEnabled ?? true,
      templateSyncEnabled: found.templateSyncEnabled ?? true,
      mediaMessagesEnabled: found.mediaMessagesEnabled ?? true,
      autoOptOutEnabled: found.autoOptOutEnabled ?? true,
      messageTpsLimit: Number(found.messageTpsLimit ?? 50),
      dailyMessageLimit: Number(found.dailyMessageLimit ?? 0),
    });

    setShowSuggestions(false);
    setChangePasswordToggle(false);
    setNewPasswordInput("");
  };

  const handleSearchClick = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      alert("Please enter a username or email to search!");
      return;
    }

    const query = trimmed.toLowerCase();
    let found = allUsers.find(
      (u) =>
        u.name?.toLowerCase().includes(query) ||
        u.username?.toLowerCase().includes(query) ||
        u.email?.toLowerCase().includes(query) ||
        String(u.phone || "").includes(trimmed)
    );

    if (!found) {
      setSearchLoading(true);
      try {
        const res = await fetch(
          `/api/admin/users?search=${encodeURIComponent(trimmed)}`,
          {
            credentials: "include",
            cache: "no-store",
          }
        );

        if (res.status === 401) {
          alert(
            "Session unauthorized (401 on /api/admin/users). Please check session/auth and try again."
          );
          return;
        }

        if (res.ok) {
          const data = await res.json();
          const list = sanitizeUsersForViewer(
            data.users || (Array.isArray(data) ? data : [])
          );
          if (Array.isArray(list) && list.length > 0) {
            setAllUsers((prev) => {
              const map = new Map(prev.map((item: any) => [item.id, item]));
              for (const item of sanitizeUsersForViewer(list)) {
                map.set(item.id, item);
              }
              return Array.from(map.values());
            });
            found =
              list.find(
                (u: any) =>
                  u.name?.toLowerCase().includes(query) ||
                  u.username?.toLowerCase().includes(query) ||
                  u.email?.toLowerCase().includes(query) ||
                  String(u.phone || "").includes(trimmed)
              ) || list[0];
          }
        }
      } catch (err) {
        console.error("Search fetch error:", err);
      } finally {
        setSearchLoading(false);
      }
    }

    if (found) {
      applySelectedUser(found);
    } else {
      alert(`User "${trimmed}" not found in database!`);
      setSelectedUser(null);
    }
  };

  useEffect(() => {
    if (selectedUser?.id) {
      fetch(`/api/admin/funds?userId=${encodeURIComponent(selectedUser.id)}`, {
        credentials: "include",
        cache: "no-store",
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setWalletBalance(Number(data.actualBalance ?? 0));
            setOversellBalance(Number(data.virtualBalance ?? 0));
            setTransactions(
              Array.isArray(data.transactions)
                ? data.transactions.filter(isRechargeOnlyTransaction)
                : []
            );
          }
        })
        .catch((err) => console.error("Error loading user funds:", err));

      if (canViewAllWhatsappSubTabs) {
        fetch(
          `/api/admin/waba-accounts?userId=${encodeURIComponent(
            selectedUser.id
          )}`,
          { credentials: "include", cache: "no-store" }
        )
          .then((res) => res.json())
          .then((data) => {
            if (data.success || Array.isArray(data)) {
              setWabaChannels(data.channels || data || []);
            }
          })
          .catch(() => {
            setWabaChannels([]);
          });
      }
    }
  }, [selectedUser?.id, canViewAllWhatsappSubTabs]);

  const handleLoginAsUser = async () => {
    if (!selectedUser?.id) return;
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ userId: selectedUser.id }),
      });
      const data = await res.json();
      if (data.success) {
        alert(`Logging in as ${selectedUser.name || selectedUser.username}...`);
        window.location.href = data.redirectUrl || "/dashboard";
      } else {
        alert("Failed to login as user: " + (data.message || data.error));
      }
    } catch (err) {
      console.error("Error impersonating user:", err);
    }
  };

  const handleUpdateSettings = async () => {
    if (!selectedUser) return;
    try {
      const res = await fetch("/api/admin/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: selectedUser.id,
          name: formData.name,
          username: formData.name,
          email: formData.email,
          phone: formData.phone,
          role: formData.role,
          expiryDate: formData.expiryDate,
        }),
      });
      const result = await res.json();
      if (result.success) {
        alert("User settings updated successfully!");
        fetchUsers();
      } else {
        alert("Failed to update: " + (result.message || result.error));
      }
    } catch (err) {
      console.error("Error updating user:", err);
    }
  };

  const handleSaveWhatsappSettings = async () => {
    if (!selectedUser?.id) {
      alert("Please select a user first!");
      return;
    }

    const cleanLimit = Math.max(
      3,
      Math.min(100, Number(whatsappSettings.maxAccountsLimit) || 3)
    );
    const cleanOverride = Boolean(whatsappSettings.allowExtraAccountsOverride);

    try {
      const res = await fetch("/api/admin/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: selectedUser.id,
          whatsappApiEnabled: whatsappSettings.whatsappApiEnabled,
          chatbotEnabled: whatsappSettings.chatbotEnabled,
          secureReporting: whatsappSettings.secureReporting,
          internationalAccount: whatsappSettings.internationalAccount,
          accountActive: whatsappSettings.accountActive,
          broadcastEnabled: whatsappSettings.broadcastEnabled,
          flowsEnabled: whatsappSettings.flowsEnabled,
          liveChatEnabled: whatsappSettings.liveChatEnabled,
          maxAccountsLimit: cleanLimit,
          allowExtraAccountsOverride: cleanOverride,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedUser((prev: any) =>
          prev
            ? {
                ...prev,
                whatsappApiEnabled: whatsappSettings.whatsappApiEnabled,
                chatbotEnabled: whatsappSettings.chatbotEnabled,
                secureReporting: whatsappSettings.secureReporting,
                internationalAccount: whatsappSettings.internationalAccount,
                accountActive: whatsappSettings.accountActive,
                broadcastEnabled: whatsappSettings.broadcastEnabled,
                flowsEnabled: whatsappSettings.flowsEnabled,
                liveChatEnabled: whatsappSettings.liveChatEnabled,
                maxAccountsLimit: cleanLimit,
                allowExtraAccountsOverride: cleanOverride,
              }
            : prev
        );
        setWhatsappSettings((prev) => ({
          ...prev,
          maxAccountsLimit: cleanLimit,
          allowExtraAccountsOverride: cleanOverride,
        }));
        alert("✅ WhatsApp Account Settings saved successfully!");
        fetchUsers();
      } else {
        alert(
          "❌ Failed to save settings: " +
            (data.message || data.error || "Unknown error")
        );
      }
    } catch (err) {
      console.error("Error saving whatsapp settings:", err);
      alert("Network error while saving settings.");
    }
  };

  const handleSaveBspSettings = async () => {
    if (!selectedUser?.id) {
      alert("Please select a user first!");
      return;
    }

    setSavingBspSettings(true);
    try {
      const cleanEnv =
        bspSettings.bspEnvironment === "SANDBOX" ? "SANDBOX" : "LIVE";
      const res = await fetch("/api/admin/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: selectedUser.id,
          bspEmbeddedSignupEnabled: bspSettings.bspEmbeddedSignupEnabled,
          bspWebhookVerified: bspSettings.bspWebhookVerified,
          bspEnvironment: cleanEnv,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSelectedUser((prev: any) =>
          prev
            ? {
                ...prev,
                bspEmbeddedSignupEnabled: bspSettings.bspEmbeddedSignupEnabled,
                bspWebhookVerified: bspSettings.bspWebhookVerified,
                bspEnvironment: cleanEnv,
              }
            : prev
        );
        alert("✅ BSP Configuration saved successfully!");
        fetchUsers();
      } else {
        alert(
          "❌ Failed to save BSP configuration: " +
            (data.message || data.error || "Unknown error")
        );
      }
    } catch (err) {
      console.error("Error saving BSP settings:", err);
      alert("Network error while saving BSP configuration.");
    } finally {
      setSavingBspSettings(false);
    }
  };

  const handleSaveEmailSettings = async () => {
    if (!selectedUser?.id) {
      alert("Please select a user first!");
      return;
    }

    setSavingEmailSettings(true);
    try {
      const res = await fetch("/api/admin/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: selectedUser.id,
          emailLoginAlert: emailSettings.emailLoginAlert,
          emailCreditAlert: emailSettings.emailCreditAlert,
          emailLowBalanceAlert: emailSettings.emailLowBalanceAlert,
          emailDailyReport: emailSettings.emailDailyReport,
          loginOtpVerification: emailSettings.loginOtpVerification,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSelectedUser((prev: any) =>
          prev
            ? {
                ...prev,
                emailLoginAlert: emailSettings.emailLoginAlert,
                emailCreditAlert: emailSettings.emailCreditAlert,
                emailLowBalanceAlert: emailSettings.emailLowBalanceAlert,
                emailDailyReport: emailSettings.emailDailyReport,
                loginOtpVerification: emailSettings.loginOtpVerification,
              }
            : prev
        );
        alert("✅ Email & security settings saved successfully!");
        fetchUsers();
      } else {
        alert(
          "❌ Failed to save email settings: " +
            (data.message || data.error || "Unknown error")
        );
      }
    } catch (err) {
      console.error("Error saving email settings:", err);
      alert("Network error while saving email settings.");
    } finally {
      setSavingEmailSettings(false);
    }
  };

  const handleSaveMessageManagement = async () => {
    if (!selectedUser?.id) {
      alert("Please select a user first!");
      return;
    }

    setSavingMessageSettings(true);
    try {
      const cleanTps = Math.max(
        1,
        Math.min(500, Number(messageSettings.messageTpsLimit) || 50)
      );
      const cleanDailyLimit = Math.max(
        0,
        Number(messageSettings.dailyMessageLimit) || 0
      );

      const res = await fetch("/api/admin/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: selectedUser.id,
          outboundMessagesEnabled: messageSettings.outboundMessagesEnabled,
          templateSyncEnabled: messageSettings.templateSyncEnabled,
          mediaMessagesEnabled: messageSettings.mediaMessagesEnabled,
          autoOptOutEnabled: messageSettings.autoOptOutEnabled,
          messageTpsLimit: cleanTps,
          dailyMessageLimit: cleanDailyLimit,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSelectedUser((prev: any) =>
          prev
            ? {
                ...prev,
                outboundMessagesEnabled:
                  messageSettings.outboundMessagesEnabled,
                templateSyncEnabled: messageSettings.templateSyncEnabled,
                mediaMessagesEnabled: messageSettings.mediaMessagesEnabled,
                autoOptOutEnabled: messageSettings.autoOptOutEnabled,
                messageTpsLimit: cleanTps,
                dailyMessageLimit: cleanDailyLimit,
              }
            : prev
        );
        alert("✅ Message Management settings saved successfully!");
        fetchUsers();
      } else {
        alert(
          "❌ Failed to save message settings: " +
            (data.message || data.error || "Unknown error")
        );
      }
    } catch (err) {
      console.error("Error saving message management settings:", err);
      alert("Network error while saving message settings.");
    } finally {
      setSavingMessageSettings(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser?.id) return;

    if (
      !confirm(
        `Are you sure you want to permanently delete "${
          selectedUser.name || selectedUser.username
        }"?`
      )
    )
      return;

    try {
      const res = await fetch("/api/admin/users/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: selectedUser.id,
          requesterId: currentAdminId || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        alert(data.message || "User account deleted successfully.");
        setSelectedUser(null);
        setSearchQuery("");
        fetchUsers();
      } else {
        alert(
          data.error ||
            "Access Denied: You do not have permission to delete accounts."
        );
      }
    } catch (err) {
      console.error("Delete error:", err);
      alert("Unable to connect to the server.");
    }
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddUserLoading(true);
    try {
      const payload = {
        username: newUserData.username,
        name: newUserData.username,
        email: newUserData.email,
        password: newUserData.password,
        phone: newUserData.phone,
        role: newUserData.role,
        expiryDate: newUserData.expiryDate,
        customDomain: newUserData.customDomain || undefined,
        brandName: newUserData.brandName || undefined,
      };

      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert("User created successfully!");
        setShowAddUserModal(false);
        setNewUserData({
          username: "",
          password: "",
          phone: "",
          email: "",
          expiryDate: "",
          role: "USER",
          customDomain: "",
          brandName: "",
        });
        fetchUsers();
      } else {
        alert(data.error || data.message || "Failed to create user");
      }
    } catch (err) {
      console.error("Error creating user:", err);
      alert("Network error while creating user.");
    } finally {
      setAddUserLoading(false);
    }
  };

  const rechargeTransactions = transactions.filter(isRechargeOnlyTransaction);

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 w-full max-w-none space-y-5 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Header */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 flex flex-wrap justify-between items-center gap-4 px-5 py-4 bg-white/95 backdrop-blur relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>Admin Home › User Management</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Manage User
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-800 tabular-nums"
            style={MONO_FONT}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            {allUsers.length} Accounts
          </span>
          <Link
            href="/admin"
            className="border border-slate-200 px-4 py-2 rounded-xl font-extrabold text-[#043629] hover:bg-emerald-50 bg-[#f3f7f5] transition"
          >
            ⬅ Back to Admin Hub
          </Link>
        </div>
      </header>

      {/* Search & Add User Bar */}
      <div
        className={`${CARD_CLASS} p-4 flex flex-wrap items-center justify-between gap-4 relative overflow-visible`}
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-[260px] max-w-xl relative">
          <div className="w-full relative">
            <input
              type="text"
              placeholder="Search by username, email or mobile..."
              value={searchQuery}
              onChange={handleInputChange}
              onKeyDown={(e) => e.key === "Enter" && handleSearchClick()}
              onFocus={() => searchQuery && setShowSuggestions(true)}
              className="border border-slate-200 rounded-xl px-3.5 py-2.5 w-full bg-[#f3f7f5] focus:outline-none focus:bg-white focus:border-emerald-600 text-xs"
            />

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-12 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto divide-y divide-slate-100">
                {suggestions.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => handleSuggestionSelect(u)}
                    className="p-3 hover:bg-emerald-50/70 cursor-pointer flex justify-between items-center"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {u.username || u.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {u.email}
                      </div>
                    </div>
                    <span className="bg-emerald-50 text-[#043629] border border-emerald-200 text-[10px] px-2.5 py-0.5 rounded-full font-extrabold">
                      {u.role || "USER"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSearchClick}
            disabled={searchLoading}
            className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-5 py-2.5 rounded-xl shadow-xs cursor-pointer text-xs flex items-center gap-1.5 transition disabled:opacity-50"
          >
            🔍 {searchLoading ? "Searching..." : "Search"}
          </button>
        </div>

        <button
          type="button"
          onClick={handleOpenAddUserModal}
          className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2.5 rounded-xl shadow-xs cursor-pointer text-xs transition"
        >
          + Add User
        </button>
      </div>

      {!selectedUser ? (
        <div
          className={`${CARD_CLASS} p-16 text-center space-y-3 relative overflow-hidden`}
        >
          <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
          <div className="text-4xl">🔍</div>
          <h3 className="text-sm font-black text-slate-950">No User Selected</h3>
          <p className="text-slate-500 max-w-sm mx-auto">
            Search for a White-Label Reseller, Reseller, or User by typing their
            username, email, or mobile number above.
          </p>
        </div>
      ) : (
        <div
          className={`${CARD_CLASS} w-full p-6 space-y-6 relative overflow-hidden`}
        >
          <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />

          {/* Main Tabs */}
          <div className="flex flex-wrap gap-2 bg-[#f3f7f5] p-1.5 rounded-xl border border-slate-200/80 font-bold text-slate-600 text-xs">
            {[
              { id: "profile", label: "👤 Profile" },
              { id: "whatsapp", label: "💬 WhatsApp" },
              { id: "funds", label: "💳 Funds" },
              { id: "email_setting", label: "📧 Email Setting" },
              { id: "seemore", label: "⚙️ See More" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl transition cursor-pointer font-extrabold ${
                  activeTab === tab.id
                    ? "bg-[#043629] text-white shadow-xs"
                    : "text-slate-600 hover:bg-white hover:text-[#043629]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "profile" && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-1 border border-slate-200/85 rounded-2xl p-6 text-center space-y-3 bg-[#f3f7f5]/70">
                <div className="w-20 h-20 mx-auto bg-emerald-50 border-2 border-emerald-600 rounded-2xl flex items-center justify-center text-3xl shadow-xs">
                  🧑‍💼
                </div>
                <div>
                  <h4 className="font-black text-slate-950 text-sm flex items-center justify-center gap-1">
                    {formData.name || selectedUser.username || "User"}{" "}
                    <span className="text-emerald-700">✔</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {formData.email || selectedUser.email}
                  </p>
                  <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-[#043629] border border-emerald-200">
                    {formData.role}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-3 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block font-bold text-[#043629]">
                      User Name
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[#043629]">
                      Account Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({ ...formData, status: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:outline-none focus:border-emerald-600 font-semibold"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 space-y-1">
                    <label className="block font-bold text-[#043629]">
                      API Key
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedUser.apiKey || selectedUser.id || ""}
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-slate-100 text-slate-600"
                      style={MONO_FONT}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[#043629]">
                      Account Type
                    </label>
                    <select
                      value={formData.role}
                      onChange={(e) =>
                        setFormData({ ...formData, role: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:outline-none focus:border-emerald-600 font-semibold"
                    >
                      {isSuperAdmin && (
                        <option value="SUPER_ADMIN">Super Admin</option>
                      )}
                      <option value="WHITE_LABEL_RESELLER">
                        White Label Reseller
                      </option>
                      <option value="RESELLER">Reseller</option>
                      <option value="USER">User</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[#043629]">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:outline-none focus:border-emerald-600 tabular-nums"
                      style={MONO_FONT}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[#043629]">
                      Account Expiry Date
                    </label>
                    <input
                      type="date"
                      value={formData.expiryDate}
                      onChange={(e) =>
                        setFormData({ ...formData, expiryDate: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:outline-none focus:border-emerald-600 tabular-nums"
                      style={MONO_FONT}
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2 border border-slate-200/85 p-4 rounded-xl bg-[#f3f7f5]/70">
                    <div className="flex justify-between items-center mb-2">
                      <label className="font-bold text-[#043629]">
                        Password Management
                      </label>
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={changePasswordToggle}
                          onChange={(e) =>
                            setChangePasswordToggle(e.target.checked)
                          }
                          className="accent-[#043629]"
                        />
                        <span className="text-xs font-bold text-slate-700">
                          Change Password?
                        </span>
                      </label>
                    </div>

                    {changePasswordToggle ? (
                      <div className="space-y-2">
                        <input
                          type="password"
                          placeholder="Enter new password to update..."
                          value={newPasswordInput}
                          onChange={(e) => setNewPasswordInput(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-600"
                          style={MONO_FONT}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!newPasswordInput) return alert("Enter password");
                            const res = await fetch("/api/admin/update-user", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              credentials: "include",
                              body: JSON.stringify({
                                userId: selectedUser.id,
                                password: newPasswordInput,
                              }),
                            });
                            const data = await res.json();
                            if (data.success) {
                              alert("Password updated in database!");
                              setNewPasswordInput("");
                              setChangePasswordToggle(false);
                            }
                          }}
                          className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl text-xs shadow-xs cursor-pointer transition"
                        >
                          💾 Save New Password
                        </button>
                      </div>
                    ) : (
                      <input
                        type="password"
                        disabled
                        defaultValue="************************"
                        className="w-full border border-slate-200 rounded-xl p-2.5 bg-slate-100 text-slate-400"
                        style={MONO_FONT}
                      />
                    )}
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="block font-bold text-[#043629]">
                      Email Id
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap justify-between items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDeleteUser}
                    className="bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-extrabold px-4 py-2.5 rounded-xl cursor-pointer text-xs transition"
                  >
                    🗑️ Delete Account
                  </button>

                  <div className="flex space-x-3 ml-auto">
                    <button
                      type="button"
                      onClick={handleLoginAsUser}
                      className="bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] border border-emerald-300 font-extrabold px-5 py-2.5 rounded-xl cursor-pointer text-xs flex items-center gap-1.5 transition"
                    >
                      🚀 Login as User
                    </button>
                    <button
                      type="button"
                      onClick={handleUpdateSettings}
                      className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl shadow-xs cursor-pointer text-xs transition"
                    >
                      💾 Update Settings
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "whatsapp" && (
            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-slate-200 pb-4 lg:pb-0 lg:pr-4 space-y-1.5 text-slate-700 font-bold">
                <div className="text-[10px] text-emerald-800 uppercase tracking-[0.12em] font-black mb-2">
                  Account Settings
                </div>
                {allowedWhatsappSubTabs.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setWhatsappSubTab(sub.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl cursor-pointer transition ${
                      whatsappSubTab === sub.id
                        ? "bg-[#043629] text-white font-extrabold"
                        : "hover:bg-[#f3f7f5] text-slate-700"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              <div className="lg:col-span-10 min-w-0 space-y-4">
                {canViewAllWhatsappSubTabs &&
                  whatsappSubTab === "channelList" && (
                    <div className="w-full space-y-4">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                        <h3 className="font-black text-slate-950 text-sm">
                          Channel List
                        </h3>
                      </div>
                      <div className="w-full overflow-x-auto rounded-xl border border-slate-200/85">
                        <table className="w-full min-w-[920px] text-left border-collapse">
                          <thead>
                            <tr className="bg-[#f3f7f5] text-[#043629] uppercase tracking-[0.1em] border-b font-black text-[10px]">
                              <th className="p-3">User Name</th>
                              <th className="p-3">WABA Details</th>
                              <th className="p-3">Default</th>
                              <th className="p-3">Display Name</th>
                              <th className="p-3">ConfigureDate</th>
                              <th className="p-3">Webhook Url</th>
                              <th className="p-3">TPS</th>
                              <th className="p-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {wabaChannels.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={8}
                                  className="p-8 text-center text-slate-400 font-semibold"
                                >
                                  No channels found
                                </td>
                              </tr>
                            ) : (
                              wabaChannels.map((ch: any) => (
                                <tr
                                  key={ch.id}
                                  className="hover:bg-[#f3f7f5]/80 text-slate-700 font-medium"
                                >
                                  <td className="p-3 font-bold text-slate-950">
                                    {selectedUser.username || selectedUser.name}
                                  </td>
                                  <td
                                    className="p-3 text-[11px] leading-relaxed tabular-nums"
                                    style={MONO_FONT}
                                  >
                                    WABA Number: {ch.wabaNumber} <br />
                                    Phone ID: {ch.phoneId} <br />
                                    Waba ID: {ch.wabaId}
                                  </td>
                                  <td className="p-3">
                                    <span className="bg-[#f3f7f5] border border-slate-200 px-2.5 py-1 rounded-full text-[10px] font-bold text-[#043629]">
                                      ● Set Default
                                    </span>
                                  </td>
                                  <td className="p-3 font-semibold text-slate-800">
                                    {ch.displayName || "Verified Account"}
                                  </td>
                                  <td
                                    className="p-3 text-[11px] text-slate-500 tabular-nums"
                                    style={MONO_FONT}
                                  >
                                    {ch.configureDate || "N/A"}
                                  </td>
                                  <td className="p-3 text-slate-500">
                                    {ch.webhookUrl || "NA"}
                                  </td>
                                  <td
                                    className="p-3 font-bold text-slate-800 tabular-nums"
                                    style={MONO_FONT}
                                  >
                                    {ch.tps || 50}
                                  </td>
                                  <td className="p-3 text-right space-x-1 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedChannel(ch);
                                        setWebhookUrlInput(
                                          ch.webhookUrl === "NA"
                                            ? ""
                                            : ch.webhookUrl
                                        );
                                        setTpsInput(ch.tps || "50");
                                        setShowConfigModal(true);
                                      }}
                                      className="p-1.5 bg-[#f3f7f5] text-[#043629] rounded-lg border border-slate-200 hover:bg-emerald-50 cursor-pointer"
                                      title="Configure"
                                    >
                                      ⚙️
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedChannel(ch);
                                        setShowDeleteModal(true);
                                      }}
                                      className="p-1.5 bg-rose-50 text-rose-600 rounded-lg border border-rose-200 hover:bg-rose-100 cursor-pointer"
                                      title="Delete Channel"
                                    >
                                      🗑️
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedChannel(ch);
                                        setShowRegisterApiModal(true);
                                      }}
                                      className="p-1.5 bg-amber-50 text-amber-700 rounded-lg border border-amber-200 hover:bg-amber-100 font-bold cursor-pointer"
                                      title="Register API"
                                    >
                                      🔑
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedChannel(ch);
                                        setShowDeregisterModal(true);
                                      }}
                                      className="p-1.5 bg-orange-50 text-orange-700 rounded-lg border border-orange-200 hover:bg-orange-100 font-bold cursor-pointer"
                                      title="Deregister API"
                                    >
                                      🔌
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedChannel(ch);
                                        setShowDetailsModal(true);
                                      }}
                                      className="p-1.5 bg-sky-50 text-sky-700 rounded-lg border border-sky-200 hover:bg-sky-100 font-bold cursor-pointer"
                                      title="Get Business Details & Display Name"
                                    >
                                      📋
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedChannel(ch);
                                        setShowCreditLineModal(true);
                                      }}
                                      className="p-1.5 bg-purple-50 text-purple-700 rounded-lg border border-purple-200 hover:bg-purple-100 font-bold cursor-pointer"
                                      title="Credit Line API"
                                    >
                                      💳
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedChannel(ch);
                                        setShowSettingApiModal(true);
                                      }}
                                      className="p-1.5 bg-emerald-50 text-[#043629] rounded-lg border border-emerald-200 hover:bg-emerald-100 font-bold cursor-pointer"
                                      title="Setting API"
                                    >
                                      🛠️
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      {businessDetailsView && (
                        <div className="p-4 rounded-2xl border border-emerald-200 bg-[#f3f7f5] space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="font-black text-[#043629] text-xs">
                              Fetched Business &amp; Channel Details
                            </h4>
                            <span
                              className="text-[10px] text-slate-500 tabular-nums"
                              style={MONO_FONT}
                            >
                              {businessDetailsView.updatedAt}
                            </span>
                          </div>
                          <div
                            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs"
                            style={MONO_FONT}
                          >
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                              <div
                                className="text-[10px] text-slate-400"
                                style={UI_FONT}
                              >
                                Business ID
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.businessId || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                              <div
                                className="text-[10px] text-slate-400"
                                style={UI_FONT}
                              >
                                Display Name
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.displayName || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                              <div
                                className="text-[10px] text-slate-400"
                                style={UI_FONT}
                              >
                                Business Name
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.businessName || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                              <div
                                className="text-[10px] text-slate-400"
                                style={UI_FONT}
                              >
                                WABA ID
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.wabaId || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                              <div
                                className="text-[10px] text-slate-400"
                                style={UI_FONT}
                              >
                                Phone ID
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.phoneId || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                              <div
                                className="text-[10px] text-slate-400"
                                style={UI_FONT}
                              >
                                WABA Number
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.wabaNumber || "N/A"}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                {whatsappSubTab === "accountSettings" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <h3 className="font-black text-slate-950 text-sm">
                          WhatsApp Account Settings (
                          {selectedUser.username || selectedUser.name})
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Manage account state, modules, and default 3-account
                          quota with admin override.
                        </p>
                      </div>
                      <span
                        className="text-[10px] bg-[#f3f7f5] text-[#043629] px-3 py-1 rounded-full border border-emerald-200 font-bold tabular-nums"
                        style={MONO_FONT}
                      >
                        Account Cap: {whatsappSettings.maxAccountsLimit} |
                        Override:{" "}
                        {whatsappSettings.allowExtraAccountsOverride
                          ? "Enabled"
                          : "Off"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[
                        {
                          key: "accountActive",
                          title: "Account Active Status",
                          desc: "Toggle active or suspended state for this account",
                          checked: whatsappSettings.accountActive,
                        },
                        {
                          key: "whatsappApiEnabled",
                          title: "WhatsApp API Enabled",
                          desc: "Enable or disable WhatsApp Cloud API access",
                          checked: whatsappSettings.whatsappApiEnabled,
                        },
                        {
                          key: "chatbotEnabled",
                          title: "Chatbot Enabled / Disabled",
                          desc: "Allow automated flow & bot execution",
                          checked: whatsappSettings.chatbotEnabled,
                        },
                        {
                          key: "broadcastEnabled",
                          title: "Broadcast / Campaign Access",
                          desc: "Permit running bulk campaigns for this user",
                          checked: whatsappSettings.broadcastEnabled,
                        },
                        {
                          key: "flowsEnabled",
                          title: "WhatsApp Flows & Interactive UI",
                          desc: "Allow WhatsApp Flows & interactive components",
                          checked: whatsappSettings.flowsEnabled,
                        },
                        {
                          key: "liveChatEnabled",
                          title: "Live Inbox / Agents Access",
                          desc: "Enable live chat & agent inbox workflows",
                          checked: whatsappSettings.liveChatEnabled,
                        },
                        {
                          key: "secureReporting",
                          title: "Secure Reporting",
                          desc: "Restrict sensitive report exports & views",
                          checked: whatsappSettings.secureReporting,
                        },
                        {
                          key: "internationalAccount",
                          title: "International Account",
                          desc: "Allow messaging outside default domestic scope",
                          checked: whatsappSettings.internationalAccount,
                        },
                      ].map((item) => (
                        <div
                          key={item.key}
                          className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-[#f3f7f5]/70"
                        >
                          <div>
                            <div className="font-bold text-[#043629]">
                              {item.title}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {item.desc}
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) =>
                              setWhatsappSettings({
                                ...whatsappSettings,
                                [item.key]: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-[#043629] cursor-pointer rounded"
                          />
                        </div>
                      ))}

                      <div className="border border-slate-200 p-4 rounded-xl bg-[#f3f7f5]/70 space-y-1.5">
                        <label className="block font-bold text-[#043629]">
                          Allowed Accounts Limit (Minimum 3)
                        </label>
                        <input
                          type="number"
                          min={3}
                          max={100}
                          disabled={!isSuperAdmin}
                          value={whatsappSettings.maxAccountsLimit}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              maxAccountsLimit: Math.max(
                                3,
                                Math.min(100, Number(e.target.value) || 3)
                              ),
                            })
                          }
                          className="w-full border border-slate-200 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-600 tabular-nums disabled:bg-slate-100 disabled:text-slate-400"
                          style={MONO_FONT}
                        />
                        <div className="text-[10px] text-slate-500">
                          Default minimum permission is 3 accounts; Super Admin
                          can raise above 3.
                        </div>
                      </div>

                      <div className="flex items-center justify-between border border-emerald-200 p-4 rounded-xl bg-emerald-50/70">
                        <div>
                          <div className="font-bold text-[#043629]">
                            Admin Override (Beyond 3 Accounts)
                          </div>
                          <div className="text-[10px] text-slate-600">
                            Allow adding more than 3 accounts only when Super
                            Admin permits
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          disabled={!isSuperAdmin}
                          checked={whatsappSettings.allowExtraAccountsOverride}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              allowExtraAccountsOverride: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-[#043629] cursor-pointer disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={handleSaveWhatsappSettings}
                        className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition"
                      >
                        💾 Save WhatsApp Settings
                      </button>
                    </div>
                  </div>
                )}

                {canViewAllWhatsappSubTabs &&
                  whatsappSubTab === "messageManagement" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-100 pb-2">
                        <div>
                          <h3 className="font-black text-slate-950 text-sm">
                            Message Management (
                            {selectedUser.username || selectedUser.name})
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            Control outbound messaging permissions, template
                            sync, and rate caps.
                          </p>
                        </div>
                        <span
                          className="text-[10px] bg-[#f3f7f5] text-[#043629] px-3 py-1 rounded-full border border-emerald-200 font-bold tabular-nums"
                          style={MONO_FONT}
                        >
                          Daily Cap:{" "}
                          {Number(messageSettings.dailyMessageLimit) > 0
                            ? messageSettings.dailyMessageLimit
                            : "Unlimited"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {[
                          {
                            key: "outboundMessagesEnabled",
                            title: "Outbound Messaging",
                            desc: "Allow campaigns & API messages for this user",
                            checked: messageSettings.outboundMessagesEnabled,
                          },
                          {
                            key: "templateSyncEnabled",
                            title: "Template Sync & Creation",
                            desc: "Permit syncing & managing WhatsApp templates",
                            checked: messageSettings.templateSyncEnabled,
                          },
                          {
                            key: "mediaMessagesEnabled",
                            title: "Media & Interactive Messages",
                            desc: "Allow images, documents, videos & button flows",
                            checked: messageSettings.mediaMessagesEnabled,
                          },
                          {
                            key: "autoOptOutEnabled",
                            title: "Auto Opt-Out Handling",
                            desc: "Automatically suppress opt-out / stop replies",
                            checked: messageSettings.autoOptOutEnabled,
                          },
                        ].map((item) => (
                          <div
                            key={item.key}
                            className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-[#f3f7f5]/70"
                          >
                            <div>
                              <div className="font-bold text-[#043629]">
                                {item.title}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {item.desc}
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={item.checked}
                              onChange={(e) =>
                                setMessageSettings({
                                  ...messageSettings,
                                  [item.key]: e.target.checked,
                                })
                              }
                              className="h-4 w-4 accent-[#043629] cursor-pointer"
                            />
                          </div>
                        ))}

                        <div className="border border-slate-200 p-4 rounded-xl bg-[#f3f7f5]/70 space-y-1.5">
                          <label className="block font-bold text-[#043629]">
                            Message Speed Limit (TPS)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={messageSettings.messageTpsLimit}
                            onChange={(e) =>
                              setMessageSettings({
                                ...messageSettings,
                                messageTpsLimit: Math.max(
                                  1,
                                  Math.min(500, Number(e.target.value) || 1)
                                ),
                              })
                            }
                            className="w-full border border-slate-200 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                            style={MONO_FONT}
                          />
                        </div>

                        <div className="border border-slate-200 p-4 rounded-xl bg-[#f3f7f5]/70 space-y-1.5">
                          <label className="block font-bold text-[#043629]">
                            Daily Message Limit (0 = Unlimited)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={messageSettings.dailyMessageLimit}
                            onChange={(e) =>
                              setMessageSettings({
                                ...messageSettings,
                                dailyMessageLimit: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            className="w-full border border-slate-200 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                            style={MONO_FONT}
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          disabled={savingMessageSettings}
                          onClick={handleSaveMessageManagement}
                          className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl shadow-xs text-xs cursor-pointer disabled:opacity-50 transition"
                        >
                          {savingMessageSettings
                            ? "Saving..."
                            : "💾 Save Message Management"}
                        </button>
                      </div>
                    </div>
                  )}

                {canViewAllWhatsappSubTabs && whatsappSubTab === "bspConfig" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <h3 className="font-black text-slate-950 text-sm">
                          BSP Configuration (
                          {selectedUser.username || selectedUser.name})
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Manage Tech Provider onboarding, webhook verification,
                          environment mode, and rate summary.
                        </p>
                      </div>
                      <span
                        className="text-[10px] bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full border border-emerald-200 font-bold tabular-nums"
                        style={MONO_FONT}
                      >
                        Env: {bspSettings.bspEnvironment} | Channels:{" "}
                        {wabaChannels.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-[#f3f7f5]/70">
                        <div>
                          <div className="font-bold text-[#043629]">
                            Embedded Signup Flow
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Allow Meta Embedded Signup WABA onboarding
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={bspSettings.bspEmbeddedSignupEnabled}
                          onChange={(e) =>
                            setBspSettings({
                              ...bspSettings,
                              bspEmbeddedSignupEnabled: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-[#043629] cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-[#f3f7f5]/70">
                        <div>
                          <div className="font-bold text-[#043629]">
                            Webhook Subscription Verified
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Mark delivery &amp; inbound message webhooks as
                            active
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={bspSettings.bspWebhookVerified}
                          onChange={(e) =>
                            setBspSettings({
                              ...bspSettings,
                              bspWebhookVerified: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-[#043629] cursor-pointer"
                        />
                      </div>

                      <div className="border border-slate-200 p-4 rounded-xl bg-[#f3f7f5]/70 space-y-1.5 md:col-span-2">
                        <label className="block font-bold text-[#043629]">
                          BSP Environment Mode
                        </label>
                        <select
                          value={bspSettings.bspEnvironment}
                          onChange={(e) =>
                            setBspSettings({
                              ...bspSettings,
                              bspEnvironment:
                                e.target.value === "SANDBOX"
                                  ? "SANDBOX"
                                  : "LIVE",
                            })
                          }
                          className="w-full md:w-64 border border-slate-200 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-600 font-semibold"
                        >
                          <option value="LIVE">LIVE (Production Graph API)</option>
                          <option value="SANDBOX">SANDBOX (Testing Mode)</option>
                        </select>
                      </div>
                    </div>

                    <div className="border border-slate-200/85 rounded-xl p-4 bg-[#f3f7f5]/70 space-y-2">
                      <div className="text-[11px] font-bold text-[#043629]">
                        Active Per-Message Rates (₹ / Unit)
                      </div>
                      <div
                        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums"
                        style={MONO_FONT}
                      >
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                          <div className="text-[10px] text-slate-400" style={UI_FONT}>
                            Marketing
                          </div>
                          <div className="font-bold text-slate-950">
                            ₹{Number(selectedUser.perMsgRate ?? 0.8046).toFixed(4)}
                          </div>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                          <div className="text-[10px] text-slate-400" style={UI_FONT}>
                            Utility
                          </div>
                          <div className="font-bold text-slate-950">
                            ₹{Number(selectedUser.utilityRate ?? 0.155).toFixed(4)}
                          </div>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                          <div className="text-[10px] text-slate-400" style={UI_FONT}>
                            Service
                          </div>
                          <div className="font-bold text-slate-950">
                            ₹{Number(selectedUser.serviceRate ?? 0.155).toFixed(4)}
                          </div>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/85">
                          <div className="text-[10px] text-slate-400" style={UI_FONT}>
                            Authentication
                          </div>
                          <div className="font-bold text-slate-950">
                            ₹{Number(selectedUser.authRate ?? 0.155).toFixed(4)}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        disabled={savingBspSettings}
                        onClick={handleSaveBspSettings}
                        className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl shadow-xs text-xs cursor-pointer disabled:opacity-50 transition"
                      >
                        {savingBspSettings
                          ? "Saving..."
                          : "💾 Save BSP Configuration"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "funds" && (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setShowFundModal(true)}
                    className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl shadow-xs cursor-pointer transition"
                  >
                    + Transfer Funds
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRateModal(true)}
                    className="border border-emerald-300 text-[#043629] bg-[#f3f7f5] font-extrabold px-4 py-2 rounded-xl shadow-xs cursor-pointer hover:bg-emerald-50 transition"
                  >
                    ⚙️ Manage User Rates
                  </button>
                </div>
                <div
                  className="flex flex-wrap gap-3 font-bold tabular-nums"
                  style={MONO_FONT}
                >
                  <span className="bg-emerald-50 text-[#043629] px-3 py-1.5 rounded-xl border border-emerald-200">
                    Wallet Balance: ₹{walletBalance.toFixed(2)}
                  </span>
                  <span className="bg-[#f3f7f5] text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200">
                    Virtual Balance: ₹{oversellBalance.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200/85">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f3f7f5] text-[#043629] uppercase tracking-[0.1em] border-b font-black text-[10px]">
                      <th className="p-3">USER</th>
                      <th className="p-3">FROM USER</th>
                      <th className="p-3">CREDITS</th>
                      <th className="p-3">CREDIT TYPE</th>
                      <th className="p-3">TRANSFER DATE</th>
                      <th className="p-3">REMARKS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rechargeTransactions.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="p-8 text-center text-slate-400 font-semibold"
                        >
                          No recharge history found
                        </td>
                      </tr>
                    ) : (
                      rechargeTransactions.map((tx: any) => {
                        const rawFromRole = String(tx.fromRole || "")
                          .trim()
                          .toUpperCase();
                        const displayFromUser =
                          !isSuperAdmin && rawFromRole === "SUPER_ADMIN"
                            ? "Parent Account"
                            : tx.fromUserName || "Super Admin";

                        return (
                          <tr
                            key={tx.id}
                            className="hover:bg-[#f3f7f5]/80 text-slate-700 font-medium"
                          >
                            <td className="p-3 font-bold text-slate-950">
                              {formData.name || selectedUser.username}
                            </td>
                            <td className="p-3">{displayFromUser}</td>
                            <td
                              className="p-3 font-bold text-emerald-700 tabular-nums"
                              style={MONO_FONT}
                            >
                              ₹{Number(tx.amount || 0).toFixed(2)}
                            </td>
                            <td className="p-3">
                              <span className="bg-emerald-50 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-200 text-[10px] font-bold">
                                {tx.type}
                              </span>
                            </td>
                            <td
                              className="p-3 text-[11px] text-slate-500 tabular-nums"
                              style={MONO_FONT}
                            >
                              {new Date(tx.createdAt).toLocaleString()}
                            </td>
                            <td className="p-3 text-slate-600">
                              {tx.description}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "email_setting" && (
            <div className="space-y-4 max-w-2xl">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="font-black text-slate-950 text-sm">
                  Email &amp; Security Settings (
                  {selectedUser.username || selectedUser.name})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Essential email notifications and login verification saved
                  directly to the user account.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    key: "emailLoginAlert",
                    title: "Login Notification Email",
                    desc: "Send alert email when a new session logs in",
                    checked: emailSettings.emailLoginAlert,
                  },
                  {
                    key: "emailCreditAlert",
                    title: "Credit / Wallet Transfer Email",
                    desc: "Notify user when credits are added or transferred",
                    checked: emailSettings.emailCreditAlert,
                  },
                  {
                    key: "emailLowBalanceAlert",
                    title: "Low Balance Warning Email",
                    desc: "Alert when wallet balance drops below threshold",
                    checked: emailSettings.emailLowBalanceAlert,
                  },
                  {
                    key: "emailDailyReport",
                    title: "Daily Delivery Summary Email",
                    desc: "Send daily message and campaign summary report",
                    checked: emailSettings.emailDailyReport,
                  },
                  {
                    key: "loginOtpVerification",
                    title: "Login OTP Verification",
                    desc: "Require OTP verification during account sign-in",
                    checked: emailSettings.loginOtpVerification,
                  },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-[#f3f7f5]/70"
                  >
                    <div>
                      <div className="font-bold text-[#043629]">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {item.desc}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) =>
                        setEmailSettings({
                          ...emailSettings,
                          [item.key]: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#043629] cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={savingEmailSettings}
                onClick={handleSaveEmailSettings}
                className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                {savingEmailSettings ? "Saving..." : "💾 Save Email Settings"}
              </button>
            </div>
          )}

          {activeTab === "seemore" && (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={handleLoginAsUser}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-5 py-2.5 rounded-xl cursor-pointer shadow-xs flex items-center gap-1.5 transition"
                >
                  🔑 Login As User
                </button>
                <button
                  type="button"
                  onClick={() => setShowWhitelistModal(true)}
                  className="border border-emerald-300 text-[#043629] bg-[#f3f7f5] font-extrabold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-emerald-50 transition"
                >
                  🛡️ Manage WhiteList Number
                </button>
              </div>

              <div className="border border-slate-200/85 rounded-2xl p-4 bg-[#f3f7f5]/70 space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-[#043629]">
                    Whitelisted Numbers
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowWhitelistModal(true)}
                    className="bg-[#043629] hover:bg-[#064e3b] text-white px-3 py-1 rounded-xl text-[11px] font-extrabold cursor-pointer transition"
                  >
                    + Add Number
                  </button>
                </div>

                <table className="w-full text-left border-collapse bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <thead>
                    <tr className="bg-[#f3f7f5] text-[#043629] uppercase tracking-[0.1em] border-b text-[10px] font-black">
                      <th className="p-2.5">NUMBER</th>
                      <th className="p-2.5 text-right">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={MONO_FONT}>
                    {whitelistNumbers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={2}
                          className="p-4 text-center text-slate-400"
                          style={UI_FONT}
                        >
                          No Whitelisted numbers found
                        </td>
                      </tr>
                    ) : (
                      whitelistNumbers.map((num, idx) => (
                        <tr key={idx} className="hover:bg-[#f3f7f5]/80">
                          <td className="p-2.5 tabular-nums">{num}</td>
                          <td className="p-2.5 text-right" style={UI_FONT}>
                            <button
                              type="button"
                              onClick={() =>
                                setWhitelistNumbers(
                                  whitelistNumbers.filter((_, i) => i !== idx)
                                )
                              }
                              className="text-rose-600 font-bold text-[11px] cursor-pointer hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Whitelist Number Modal */}
      {showWhitelistModal && (
        <div
          className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
          style={UI_FONT}
        >
          <div
            className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-950">
                Add Whitelisted Number
              </h3>
              <button
                type="button"
                onClick={() => setShowWhitelistModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#043629]">
                Mobile Number (with country code)
              </label>
              <input
                type="text"
                value={whitelistInput}
                onChange={(e) => setWhitelistInput(e.target.value)}
                placeholder="e.g. 919876543210"
                className="w-full border border-slate-200 rounded-xl p-2.5 text-xs bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                style={MONO_FONT}
              />
            </div>
            <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowWhitelistModal(false)}
                className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleaned = whitelistInput.replace(/\D/g, "").trim();
                  if (!cleaned) return alert("Enter a valid mobile number");
                  setWhitelistNumbers((prev) =>
                    prev.includes(cleaned) ? prev : [...prev, cleaned]
                  );
                  setWhitelistInput("");
                  setShowWhitelistModal(false);
                }}
                className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl text-xs font-extrabold cursor-pointer"
              >
                Add Number
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Configure Modal */}
      {canViewAllWhatsappSubTabs && showConfigModal && selectedChannel && (
        <div
          className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
          style={UI_FONT}
        >
          <div
            className={`${CARD_CLASS} max-w-lg w-full p-6 shadow-2xl space-y-4 relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-950">
                Configure Channel ({selectedChannel.displayName})
              </h3>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#043629]">
                  Webhook URL
                </label>
                <input
                  type="text"
                  value={webhookUrlInput}
                  onChange={(e) => setWebhookUrlInput(e.target.value)}
                  placeholder="Enter Webhook URL"
                  className="w-full border border-slate-200 rounded-xl p-3 text-xs mt-1 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#043629]">TPS</label>
                <input
                  type="number"
                  value={tpsInput}
                  onChange={(e) => setTpsInput(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 text-xs mt-1 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                />
              </div>
            </div>
            <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  alert("Configuration saved successfully!");
                  setShowConfigModal(false);
                }}
                className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl text-xs font-extrabold cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Register API Confirmation Modal */}
      {canViewAllWhatsappSubTabs &&
        showRegisterApiModal &&
        selectedChannel && (
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
            style={UI_FONT}
          >
            <div
              className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 text-center relative overflow-hidden`}
            >
              <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
              <div className="text-3xl">🔑</div>
              <h3 className="text-base font-black text-slate-950">
                Are you sure?
              </h3>
              <p className="text-xs text-slate-600">
                Do you really want to call Register API against this number?
              </p>
              <div className="flex justify-center space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={channelActionRunning === "register"}
                  onClick={() => setShowRegisterApiModal(false)}
                  className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={channelActionRunning === "register"}
                  onClick={async () => {
                    setChannelActionRunning("register");
                    try {
                      const res = await fetch(
                        "/api/admin/waba-accounts/register",
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          credentials: "include",
                          body: JSON.stringify({
                            wabaNumber: selectedChannel?.wabaNumber,
                            phoneId: selectedChannel?.phoneId,
                            accessToken: selectedChannel?.accessToken,
                          }),
                        }
                      );
                      const data = await res.json();
                      if (data.success) {
                        alert("✅ " + data.message);
                      } else {
                        alert("❌ Error: " + data.error);
                      }
                    } catch {
                      alert("Network error calling Register API");
                    } finally {
                      setChannelActionRunning(null);
                      setShowRegisterApiModal(false);
                    }
                  }}
                  className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {channelActionRunning === "register"
                    ? "Running..."
                    : "Yes, Register it!"}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Deregister API Confirmation Modal */}
      {canViewAllWhatsappSubTabs &&
        showDeregisterModal &&
        selectedChannel && (
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
            style={UI_FONT}
          >
            <div
              className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 text-center relative overflow-hidden`}
            >
              <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
              <div className="text-3xl">🔌</div>
              <h3 className="text-base font-black text-slate-950">
                Are you sure?
              </h3>
              <p className="text-xs text-slate-600">
                Do you really want to call Deregister API against{" "}
                <span className="font-bold text-slate-900">
                  {selectedChannel?.wabaNumber || selectedChannel?.phoneId}
                </span>
                ?
              </p>
              <div className="flex justify-center space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={channelActionRunning === "deregister"}
                  onClick={() => {
                    setShowDeregisterModal(false);
                    setSelectedChannel(null);
                  }}
                  className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={channelActionRunning === "deregister"}
                  onClick={async () => {
                    setChannelActionRunning("deregister");
                    try {
                      const res = await fetch(
                        "/api/admin/waba-accounts/deregister",
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          credentials: "include",
                          body: JSON.stringify({
                            wabaNumber: selectedChannel?.wabaNumber,
                            phoneId: selectedChannel?.phoneId,
                            wabaId: selectedChannel?.wabaId,
                            accessToken: selectedChannel?.accessToken,
                          }),
                        }
                      );
                      const data = await res.json();
                      alert(
                        data.success
                          ? "✅ " + data.message
                          : "❌ Error: " + data.error
                      );
                    } catch {
                      alert("Network error calling Deregister API");
                    } finally {
                      setChannelActionRunning(null);
                      setShowDeregisterModal(false);
                      setSelectedChannel(null);
                    }
                  }}
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {channelActionRunning === "deregister"
                    ? "Running..."
                    : "Yes, Deregister it!"}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Get Business Details Confirmation Modal */}
      {canViewAllWhatsappSubTabs && showDetailsModal && selectedChannel && (
        <div
          className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
          style={UI_FONT}
        >
          <div
            className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 text-center relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="text-3xl">📋</div>
            <h3 className="text-base font-black text-slate-950">
              Fetch Business Details?
            </h3>
            <p className="text-xs text-slate-600">
              Call backend API to fetch Business ID, Display Name &amp; channel
              details on this page?
            </p>
            <div className="flex justify-center space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={channelActionRunning === "details"}
                onClick={() => {
                  setShowDetailsModal(false);
                  setSelectedChannel(null);
                }}
                className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={channelActionRunning === "details"}
                onClick={async () => {
                  setChannelActionRunning("details");
                  try {
                    const res = await fetch(
                      "/api/admin/waba-accounts/details",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "include",
                        body: JSON.stringify({
                          wabaNumber: selectedChannel?.wabaNumber,
                          phoneId: selectedChannel?.phoneId,
                          wabaId: selectedChannel?.wabaId,
                          accessToken: selectedChannel?.accessToken,
                        }),
                      }
                    );
                    const data = await res.json();
                    if (data.success && data.details) {
                      const det = data.details;
                      setWabaChannels((prev: any[]) =>
                        prev.map((item: any) =>
                          String(item.id) === String(selectedChannel.id)
                            ? {
                                ...item,
                                displayName:
                                  det.displayName || item.displayName,
                                businessId: det.businessId || item.businessId,
                                wabaNumber: det.wabaNumber || item.wabaNumber,
                              }
                            : item
                        )
                      );
                      setBusinessDetailsView({
                        displayName:
                          det.displayName || selectedChannel?.displayName || "",
                        businessId:
                          det.businessId || selectedChannel?.businessId || "",
                        businessName: det.businessName || "",
                        wabaId: det.wabaId || selectedChannel?.wabaId || "",
                        phoneId: det.phoneId || selectedChannel?.phoneId || "",
                        wabaNumber:
                          det.wabaNumber || selectedChannel?.wabaNumber || "",
                        qualityRating: det.qualityRating || "",
                        updatedAt: new Date().toLocaleTimeString(),
                      });
                    } else {
                      alert(
                        "❌ Error: " + (data.error || "Failed to fetch details")
                      );
                    }
                  } catch {
                    alert("Network error calling Details API");
                  } finally {
                    setChannelActionRunning(null);
                    setShowDetailsModal(false);
                    setSelectedChannel(null);
                  }
                }}
                className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-50"
              >
                {channelActionRunning === "details"
                  ? "Running..."
                  : "Yes, Fetch Details!"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Credit Line Confirmation Modal */}
      {canViewAllWhatsappSubTabs &&
        showCreditLineModal &&
        selectedChannel && (
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
            style={UI_FONT}
          >
            <div
              className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 text-center relative overflow-hidden`}
            >
              <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
              <div className="text-3xl">💳</div>
              <h3 className="text-base font-black text-slate-950">
                Are you sure?
              </h3>
              <p className="text-xs text-slate-600">
                Do you really want to run Credit Line API for{" "}
                <span className="font-bold text-slate-900">
                  {selectedChannel?.wabaId || selectedChannel?.id}
                </span>
                ?
              </p>
              <div className="flex justify-center space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={channelActionRunning === "credit"}
                  onClick={() => {
                    setShowCreditLineModal(false);
                    setSelectedChannel(null);
                  }}
                  className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={channelActionRunning === "credit"}
                  onClick={async () => {
                    setChannelActionRunning("credit");
                    try {
                      const res = await fetch(
                        "/api/admin/waba-accounts/credit-line",
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          credentials: "include",
                          body: JSON.stringify({
                            wabaNumber: selectedChannel?.wabaNumber,
                            phoneId: selectedChannel?.phoneId,
                            wabaId: selectedChannel?.wabaId,
                            accessToken: selectedChannel?.accessToken,
                          }),
                        }
                      );
                      const data = await res.json();
                      alert(
                        data.success
                          ? "✅ " + data.message
                          : "❌ Error: " + data.error
                      );
                    } catch {
                      alert("Network error calling Credit Line API");
                    } finally {
                      setChannelActionRunning(null);
                      setShowCreditLineModal(false);
                      setSelectedChannel(null);
                    }
                  }}
                  className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {channelActionRunning === "credit"
                    ? "Running..."
                    : "Yes, Run Credit Line!"}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Setting API Confirmation Modal */}
      {canViewAllWhatsappSubTabs &&
        showSettingApiModal &&
        selectedChannel && (
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
            style={UI_FONT}
          >
            <div
              className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 text-center relative overflow-hidden`}
            >
              <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
              <div className="text-3xl">🛠️</div>
              <h3 className="text-base font-black text-slate-950">
                Are you sure?
              </h3>
              <p className="text-xs text-slate-600">
                Do you really want to run Setting API for{" "}
                <span className="font-bold text-slate-900">
                  {selectedChannel?.wabaNumber || selectedChannel?.phoneId}
                </span>
                ?
              </p>
              <div className="flex justify-center space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={channelActionRunning === "settings"}
                  onClick={() => {
                    setShowSettingApiModal(false);
                    setSelectedChannel(null);
                  }}
                  className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={channelActionRunning === "settings"}
                  onClick={async () => {
                    setChannelActionRunning("settings");
                    try {
                      const res = await fetch(
                        "/api/admin/waba-accounts/settings",
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          credentials: "include",
                          body: JSON.stringify({
                            wabaNumber: selectedChannel?.wabaNumber,
                            phoneId: selectedChannel?.phoneId,
                            wabaId: selectedChannel?.wabaId,
                            accessToken: selectedChannel?.accessToken,
                          }),
                        }
                      );
                      const data = await res.json();
                      alert(
                        data.success
                          ? "✅ " + data.message
                          : "❌ Error: " + data.error
                      );
                    } catch {
                      alert("Network error calling Setting API");
                    } finally {
                      setChannelActionRunning(null);
                      setShowSettingApiModal(false);
                      setSelectedChannel(null);
                    }
                  }}
                  className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {channelActionRunning === "settings"
                    ? "Running..."
                    : "Yes, Run Settings!"}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Delete Channel Confirmation Modal */}
      {canViewAllWhatsappSubTabs && showDeleteModal && (
        <div
          className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
          style={UI_FONT}
        >
          <div
            className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 text-center relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="text-3xl">⚠️</div>
            <h3 className="text-base font-black text-slate-950">
              Are you sure?
            </h3>
            <p className="text-xs text-slate-600">
              Do you really want to delete this channel?
            </p>
            <div className="flex justify-center space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={deletingChannel}
                onClick={() => {
                  setShowDeleteModal(false);
                  setSelectedChannel(null);
                }}
                className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingChannel}
                onClick={async () => {
                  if (!selectedChannel?.id) {
                    alert("Channel ID missing!");
                    return;
                  }

                  setDeletingChannel(true);
                  try {
                    const res = await fetch(
                      `/api/admin/waba-accounts?id=${encodeURIComponent(
                        String(selectedChannel.id)
                      )}`,
                      {
                        method: "DELETE",
                        credentials: "include",
                      }
                    );
                    const data = await res.json().catch(() => ({}));

                    if (!res.ok || data?.success === false) {
                      alert(
                        data?.error ||
                          data?.message ||
                          "Failed to delete channel."
                      );
                      return;
                    }

                    setWabaChannels((prev: any[]) =>
                      prev.filter(
                        (ch: any) => String(ch.id) !== String(selectedChannel.id)
                      )
                    );
                    setShowDeleteModal(false);
                    setSelectedChannel(null);
                    alert(data?.message || "Channel deleted successfully!");
                  } catch (err) {
                    console.error("Delete channel error:", err);
                    alert("Network error while deleting channel.");
                  } finally {
                    setDeletingChannel(false);
                  }
                }}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {deletingChannel ? "Deleting..." : "Yes, delete!"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showFundModal && selectedUser && (
        <BalanceTransferModal
          user={{
            ...selectedUser,
            actualBalance: walletBalance,
            virtualBalance: oversellBalance,
          }}
          onClose={() => setShowFundModal(false)}
          onSuccess={async () => {
            setShowFundModal(false);
            if (selectedUser?.id) {
              await refreshSelectedUserFunds(selectedUser.id);
              await fetchUsers();
            }
          }}
        />
      )}

      {showRateModal && selectedUser && (
        <ManageRatesModal
          user={selectedUser}
          onClose={() => setShowRateModal(false)}
          onSuccess={async () => {
            setShowRateModal(false);
            await fetchUsers();
          }}
        />
      )}

      {showAddUserModal && (
        <div
          className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4 text-xs"
          style={UI_FONT}
        >
          <div
            className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-950">
                Add New User
              </h3>
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-[#043629]">
                  User Name
                </label>
                <input
                  type="text"
                  placeholder="Enter User Name"
                  value={newUserData.username}
                  onChange={(e) =>
                    setNewUserData({ ...newUserData, username: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs mt-1 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#043629]">
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    type={showNewUserPassword ? "text" : "password"}
                    placeholder="Enter Password"
                    value={newUserData.password}
                    onChange={(e) =>
                      setNewUserData({ ...newUserData, password: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 pr-10"
                    style={MONO_FONT}
                    required
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowNewUserPassword(!showNewUserPassword)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 text-sm cursor-pointer"
                  >
                    {showNewUserPassword ? "👁️‍🗨️" : "👁️"}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#043629]">
                  Mobile Number
                </label>
                <input
                  type="text"
                  placeholder="Enter Mobile Number"
                  value={newUserData.phone}
                  onChange={(e) =>
                    setNewUserData({ ...newUserData, phone: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs mt-1 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#043629]">
                  Mail Id
                </label>
                <input
                  type="email"
                  placeholder="Enter Email Address"
                  value={newUserData.email}
                  onChange={(e) =>
                    setNewUserData({ ...newUserData, email: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs mt-1 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#043629]">
                  Account Expiry Date
                </label>
                <input
                  type="date"
                  value={newUserData.expiryDate}
                  onChange={(e) =>
                    setNewUserData({
                      ...newUserData,
                      expiryDate: e.target.value,
                    })
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs mt-1 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#043629]">
                  Account Type
                </label>
                <select
                  value={newUserData.role}
                  onChange={(e) =>
                    setNewUserData({ ...newUserData, role: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs mt-1 bg-[#f3f7f5] focus:outline-none focus:border-emerald-600 font-semibold"
                >
                  <option value="USER">User</option>
                  <option value="RESELLER">Reseller</option>
                  <option value="WHITE_LABEL_RESELLER">
                    White Label Reseller
                  </option>
                </select>
              </div>

              {newUserData.role === "WHITE_LABEL_RESELLER" && (
                <div className="space-y-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <div>
                    <label className="text-xs font-bold text-[#043629]">
                      Custom Domain (A-Record)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. waba.clientbrand.com"
                      value={newUserData.customDomain}
                      onChange={(e) =>
                        setNewUserData({
                          ...newUserData,
                          customDomain: e.target.value,
                        })
                      }
                      className="w-full border border-emerald-300 rounded-xl p-2 text-xs mt-1 bg-white"
                      style={MONO_FONT}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#043629]">
                      Brand Name
                    </label>
                    <input
                      type="text"
                      placeholder="Client Brand Name"
                      value={newUserData.brandName}
                      onChange={(e) =>
                        setNewUserData({
                          ...newUserData,
                          brandName: e.target.value,
                        })
                      }
                      className="w-full border border-emerald-300 rounded-xl p-2 text-xs mt-1 bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="px-4 py-2.5 bg-[#f3f7f5] border border-slate-200 text-[#043629] rounded-xl text-xs font-extrabold hover:bg-emerald-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={addUserLoading}
                  className="px-5 py-2.5 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl text-xs font-extrabold disabled:opacity-50 shadow-xs cursor-pointer"
                >
                  {addUserLoading ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}