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
    <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full p-6 shadow-2xl space-y-4">
        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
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
          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b text-[10px] uppercase">
                  <th className="p-3">COUNTRY INFO</th>
                  <th className="p-3">CHANNEL TYPE</th>
                  <th className="p-3">MY RATE / UNIT</th>
                  <th className="p-3">SELLING RATE / UNIT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="p-3 font-medium text-slate-800">
                    🇮🇳 (91) INDIA – IN
                  </td>
                  <td className="p-3 text-slate-600">Utility</td>
                  <td className="p-3">
                    <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full font-semibold font-mono">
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
                      className="border border-slate-300 rounded-lg p-2 w-32 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono font-medium"
                      required
                    />
                  </td>
                </tr>

                <tr>
                  <td className="p-3 font-medium text-slate-800">
                    🇮🇳 (91) INDIA – IN
                  </td>
                  <td className="p-3 text-slate-600">Service</td>
                  <td className="p-3">
                    <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full font-semibold font-mono">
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
                      className="border border-slate-300 rounded-lg p-2 w-32 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono font-medium"
                      required
                    />
                  </td>
                </tr>

                <tr>
                  <td className="p-3 font-medium text-slate-800">
                    🇮🇳 (91) INDIA – IN
                  </td>
                  <td className="p-3 text-slate-600">Authentication</td>
                  <td className="p-3">
                    <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full font-semibold font-mono">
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
                      className="border border-slate-300 rounded-lg p-2 w-32 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono font-medium"
                      required
                    />
                  </td>
                </tr>

                <tr>
                  <td className="p-3 font-medium text-slate-800">
                    🇮🇳 (91) INDIA – IN
                  </td>
                  <td className="p-3 text-slate-600">Marketing</td>
                  <td className="p-3">
                    <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full font-semibold font-mono">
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
                      className="border border-slate-300 rounded-lg p-2 w-32 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono font-medium"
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
              className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-medium hover:bg-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold disabled:opacity-50 shadow-2xs cursor-pointer"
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
    <div className="w-full max-w-none space-y-6 text-xs font-sans">
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs">
        <div>
          <div className="text-[11px] text-slate-400 font-medium">
            Admin Home › User Management
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            Manage User
          </h1>
        </div>
        <Link
          href="/admin"
          className="border border-slate-200 px-4 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-50 shadow-2xs bg-white transition"
        >
          ⬅ Back to Admin Hub
        </Link>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-4 relative">
        <div className="flex items-center gap-2.5 flex-1 min-w-[260px] max-w-xl relative">
          <div className="w-full relative">
            <input
              type="text"
              placeholder="Search by username, email or mobile..."
              value={searchQuery}
              onChange={handleInputChange}
              onKeyDown={(e) => e.key === "Enter" && handleSearchClick()}
              onFocus={() => searchQuery && setShowSuggestions(true)}
              className="border border-slate-300 rounded-xl px-3.5 py-2.5 w-full bg-slate-50 focus:outline-none focus:bg-white focus:border-emerald-500 text-xs"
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
                      <div className="font-bold text-slate-800">
                        {u.username || u.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {u.email}
                      </div>
                    </div>
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded font-bold">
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
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-2xs cursor-pointer text-xs flex items-center gap-1.5 transition disabled:opacity-50"
          >
            🔍 {searchLoading ? "Searching..." : "Search"}
          </button>
        </div>

        <button
          type="button"
          onClick={handleOpenAddUserModal}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-2xs cursor-pointer text-xs transition"
        >
          + Add User
        </button>
      </div>

      {!selectedUser ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-16 text-center space-y-3">
          <div className="text-4xl">🔍</div>
          <h3 className="text-sm font-bold text-slate-800">No User Selected</h3>
          <p className="text-slate-400 max-w-sm mx-auto">
            Search for a White-Label Reseller, Reseller, or User by typing their
            username, email, or mobile number above.
          </p>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-6">
          <div className="flex flex-wrap border-b border-slate-200 gap-6 font-semibold text-slate-500 text-xs">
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
                className={`pb-3 border-b-2 transition cursor-pointer ${
                  activeTab === tab.id
                    ? "border-emerald-600 text-emerald-700 font-bold"
                    : "border-transparent hover:text-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "profile" && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-1 border border-slate-200/80 rounded-2xl p-6 text-center space-y-3 bg-slate-50/60">
                <div className="w-20 h-20 mx-auto bg-amber-100 border-2 border-amber-500 rounded-2xl flex items-center justify-center text-3xl shadow-2xs">
                  🧑‍💼
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm flex items-center justify-center gap-1">
                    {formData.name || selectedUser.username || "User"}{" "}
                    <span className="text-emerald-600">✔</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {formData.email || selectedUser.email}
                  </p>
                  <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    {formData.role}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-3 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">
                      User Name
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">
                      Account Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({ ...formData, status: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:outline-none font-medium"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 space-y-1">
                    <label className="block font-semibold text-slate-700">
                      API Key
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedUser.apiKey || selectedUser.id || ""}
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-slate-100 font-mono text-slate-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">
                      Account Type
                    </label>
                    <select
                      value={formData.role}
                      onChange={(e) =>
                        setFormData({ ...formData, role: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:outline-none font-medium"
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
                    <label className="block font-semibold text-slate-700">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:outline-none font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700">
                      Account Expiry Date
                    </label>
                    <input
                      type="date"
                      value={formData.expiryDate}
                      onChange={(e) =>
                        setFormData({ ...formData, expiryDate: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2 border border-slate-200/80 p-4 rounded-xl bg-slate-50/60">
                    <div className="flex justify-between items-center mb-2">
                      <label className="font-semibold text-slate-700">
                        Password Management
                      </label>
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={changePasswordToggle}
                          onChange={(e) =>
                            setChangePasswordToggle(e.target.checked)
                          }
                          className="toggle toggle-success"
                        />
                        <span className="text-xs font-bold text-slate-600">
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
                          className="w-full border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none font-mono"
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
                          className="bg-emerald-600 text-white font-bold px-4 py-2 rounded-xl text-xs shadow-2xs cursor-pointer"
                        >
                          💾 Save New Password
                        </button>
                      </div>
                    ) : (
                      <input
                        type="password"
                        disabled
                        defaultValue="************************"
                        className="w-full border border-slate-200 rounded-xl p-2.5 bg-slate-100 text-slate-400 font-mono"
                      />
                    )}
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="block font-semibold text-slate-700">
                      Email Id
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap justify-between items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDeleteUser}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-2xs cursor-pointer text-xs"
                  >
                    🗑️ Delete Account
                  </button>

                  <div className="flex space-x-3 ml-auto">
                    <button
                      type="button"
                      onClick={handleLoginAsUser}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-2xs cursor-pointer text-xs flex items-center gap-1.5"
                    >
                      🚀 Login as User
                    </button>
                    <button
                      type="button"
                      onClick={handleUpdateSettings}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl shadow-2xs cursor-pointer text-xs"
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
              <div className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-slate-200 pb-4 lg:pb-0 lg:pr-4 space-y-2 text-slate-700 font-semibold">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider mb-2">
                  Account Settings
                </div>
                {allowedWhatsappSubTabs.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setWhatsappSubTab(sub.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl cursor-pointer ${
                      whatsappSubTab === sub.id
                        ? "bg-emerald-50 text-emerald-700 font-bold"
                        : "hover:bg-slate-50"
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
                        <h3 className="font-bold text-slate-800 text-sm">
                          Channel List
                        </h3>
                      </div>
                      <div className="w-full overflow-x-auto rounded-xl border border-slate-200/80">
                        <table className="w-full min-w-[920px] text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 text-slate-500 uppercase border-b font-bold text-[10px]">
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
                                  className="p-8 text-center text-slate-400"
                                >
                                  No channels found
                                </td>
                              </tr>
                            ) : (
                              wabaChannels.map((ch: any) => (
                                <tr
                                  key={ch.id}
                                  className="hover:bg-slate-50 text-slate-700 font-medium"
                                >
                                  <td className="p-3 font-bold text-slate-800">
                                    {selectedUser.username || selectedUser.name}
                                  </td>
                                  <td className="p-3 font-mono text-[11px] leading-relaxed">
                                    WABA Number: {ch.wabaNumber} <br />
                                    Phone ID: {ch.phoneId} <br />
                                    Waba ID: {ch.wabaId}
                                  </td>
                                  <td className="p-3">
                                    <span className="bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full text-[10px] font-semibold">
                                      ● Set Default
                                    </span>
                                  </td>
                                  <td className="p-3 font-semibold text-slate-800">
                                    {ch.displayName || "Verified Account"}
                                  </td>
                                  <td className="p-3 font-mono text-[11px] text-slate-500">
                                    {ch.configureDate || "N/A"}
                                  </td>
                                  <td className="p-3 text-slate-500">
                                    {ch.webhookUrl || "NA"}
                                  </td>
                                  <td className="p-3 font-bold text-slate-800">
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
                                      className="p-1.5 bg-blue-50 text-blue-600 rounded border hover:bg-blue-100 cursor-pointer"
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
                                      className="p-1.5 bg-rose-50 text-rose-600 rounded border hover:bg-rose-100 cursor-pointer"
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
                                      className="p-1.5 bg-amber-50 text-amber-600 rounded border hover:bg-amber-100 font-bold cursor-pointer"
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
                                      className="p-1.5 bg-orange-50 text-orange-600 rounded border hover:bg-orange-100 font-bold cursor-pointer"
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
                                      className="p-1.5 bg-sky-50 text-sky-600 rounded border hover:bg-sky-100 font-bold cursor-pointer"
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
                                      className="p-1.5 bg-purple-50 text-purple-600 rounded border hover:bg-purple-100 font-bold cursor-pointer"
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
                                      className="p-1.5 bg-teal-50 text-teal-700 rounded border hover:bg-teal-100 font-bold cursor-pointer"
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
                        <div className="p-4 rounded-2xl border border-sky-200 bg-sky-50/60 space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="font-bold text-slate-900 text-xs">
                              Fetched Business & Channel Details
                            </h4>
                            <span className="text-[10px] font-mono text-slate-500">
                              {businessDetailsView.updatedAt}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs font-mono">
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                              <div className="text-[10px] text-slate-400 font-sans">
                                Business ID
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.businessId || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                              <div className="text-[10px] text-slate-400 font-sans">
                                Display Name
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.displayName || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                              <div className="text-[10px] text-slate-400 font-sans">
                                Business Name
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.businessName || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                              <div className="text-[10px] text-slate-400 font-sans">
                                WABA ID
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.wabaId || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                              <div className="text-[10px] text-slate-400 font-sans">
                                Phone ID
                              </div>
                              <div className="font-bold text-slate-900 break-all">
                                {businessDetailsView.phoneId || "N/A"}
                              </div>
                            </div>
                            <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                              <div className="text-[10px] text-slate-400 font-sans">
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
                        <h3 className="font-bold text-slate-800 text-sm">
                          WhatsApp Account Settings (
                          {selectedUser.username || selectedUser.name})
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Manage account state, modules, and default 3-account
                          quota with admin override.
                        </p>
                      </div>
                      <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full border border-slate-200">
                        Account Cap: {whatsappSettings.maxAccountsLimit} |
                        Override:{" "}
                        {whatsappSettings.allowExtraAccountsOverride
                          ? "Enabled"
                          : "Off"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            Account Active Status
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Toggle active or suspended state for this account
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={whatsappSettings.accountActive}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              accountActive: e.target.checked,
                            })
                          }
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            WhatsApp API Enabled
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Enable or disable WhatsApp Cloud API access
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={whatsappSettings.whatsappApiEnabled}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              whatsappApiEnabled: e.target.checked,
                            })
                          }
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            Chatbot Enabled / Disabled
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Allow automated flow & bot execution
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={whatsappSettings.chatbotEnabled}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              chatbotEnabled: e.target.checked,
                            })
                          }
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            Broadcast / Campaign Access
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Permit running bulk campaigns for this user
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={whatsappSettings.broadcastEnabled}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              broadcastEnabled: e.target.checked,
                            })
                          }
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            WhatsApp Flows & Interactive UI
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Allow WhatsApp Flows & interactive components
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={whatsappSettings.flowsEnabled}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              flowsEnabled: e.target.checked,
                            })
                          }
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            Live Inbox / Agents Access
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Enable live chat & agent inbox workflows
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={whatsappSettings.liveChatEnabled}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              liveChatEnabled: e.target.checked,
                            })
                          }
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            Secure Reporting
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Restrict sensitive report exports & views
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={whatsappSettings.secureReporting}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              secureReporting: e.target.checked,
                            })
                          }
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            International Account
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Allow messaging outside default domestic scope
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={whatsappSettings.internationalAccount}
                          onChange={(e) =>
                            setWhatsappSettings({
                              ...whatsappSettings,
                              internationalAccount: e.target.checked,
                            })
                          }
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="border border-slate-200 p-4 rounded-xl bg-slate-50 space-y-1.5">
                        <label className="block font-semibold text-slate-700">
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
                          className="w-full border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-500 font-mono disabled:bg-slate-100 disabled:text-slate-400"
                        />
                        <div className="text-[10px] text-slate-400">
                          Default minimum permission is 3 accounts; Super Admin
                          can raise above 3.
                        </div>
                      </div>

                      <div className="flex items-center justify-between border border-emerald-200 p-4 rounded-xl bg-emerald-50/50">
                        <div>
                          <div className="font-semibold text-slate-800">
                            Admin Override (Beyond 3 Accounts)
                          </div>
                          <div className="text-[10px] text-slate-500">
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
                          className="toggle toggle-success cursor-pointer disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={handleSaveWhatsappSettings}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl shadow-2xs text-xs cursor-pointer"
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
                          <h3 className="font-bold text-slate-800 text-sm">
                            Message Management (
                            {selectedUser.username || selectedUser.name})
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            Control outbound messaging permissions, template
                            sync, and rate caps.
                          </p>
                        </div>
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200">
                          Daily Cap:{" "}
                          {Number(messageSettings.dailyMessageLimit) > 0
                            ? messageSettings.dailyMessageLimit
                            : "Unlimited"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                          <div>
                            <div className="font-semibold text-slate-700">
                              Outbound Messaging
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Allow campaigns & API messages for this user
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={messageSettings.outboundMessagesEnabled}
                            onChange={(e) =>
                              setMessageSettings({
                                ...messageSettings,
                                outboundMessagesEnabled: e.target.checked,
                              })
                            }
                            className="toggle toggle-success cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                          <div>
                            <div className="font-semibold text-slate-700">
                              Template Sync & Creation
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Permit syncing & managing WhatsApp templates
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={messageSettings.templateSyncEnabled}
                            onChange={(e) =>
                              setMessageSettings({
                                ...messageSettings,
                                templateSyncEnabled: e.target.checked,
                              })
                            }
                            className="toggle toggle-success cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                          <div>
                            <div className="font-semibold text-slate-700">
                              Media & Interactive Messages
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Allow images, documents, videos & button flows
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={messageSettings.mediaMessagesEnabled}
                            onChange={(e) =>
                              setMessageSettings({
                                ...messageSettings,
                                mediaMessagesEnabled: e.target.checked,
                              })
                            }
                            className="toggle toggle-success cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                          <div>
                            <div className="font-semibold text-slate-700">
                              Auto Opt-Out Handling
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Automatically suppress opt-out / stop replies
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={messageSettings.autoOptOutEnabled}
                            onChange={(e) =>
                              setMessageSettings({
                                ...messageSettings,
                                autoOptOutEnabled: e.target.checked,
                              })
                            }
                            className="toggle toggle-success cursor-pointer"
                          />
                        </div>

                        <div className="border border-slate-200 p-4 rounded-xl bg-slate-50 space-y-1.5">
                          <label className="block font-semibold text-slate-700">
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
                            className="w-full border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-500 font-mono"
                          />
                        </div>

                        <div className="border border-slate-200 p-4 rounded-xl bg-slate-50 space-y-1.5">
                          <label className="block font-semibold text-slate-700">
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
                            className="w-full border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-500 font-mono"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          disabled={savingMessageSettings}
                          onClick={handleSaveMessageManagement}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl shadow-2xs text-xs cursor-pointer disabled:opacity-50"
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
                        <h3 className="font-bold text-slate-800 text-sm">
                          BSP Configuration (
                          {selectedUser.username || selectedUser.name})
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Manage Tech Provider onboarding, webhook verification,
                          environment mode, and rate summary.
                        </p>
                      </div>
                      <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200">
                        Env: {bspSettings.bspEnvironment} | Channels:{" "}
                        {wabaChannels.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            Embedded Signup Flow
                          </div>
                          <div className="text-[10px] text-slate-400">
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
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between border border-slate-200 p-4 rounded-xl bg-slate-50">
                        <div>
                          <div className="font-semibold text-slate-700">
                            Webhook Subscription Verified
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Mark delivery & inbound message webhooks as active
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
                          className="toggle toggle-success cursor-pointer"
                        />
                      </div>

                      <div className="border border-slate-200 p-4 rounded-xl bg-slate-50 space-y-1.5 md:col-span-2">
                        <label className="block font-semibold text-slate-700">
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
                          className="w-full md:w-64 border border-slate-300 rounded-xl p-2.5 bg-white focus:outline-none focus:border-emerald-500 font-medium"
                        >
                          <option value="LIVE">LIVE (Production Graph API)</option>
                          <option value="SANDBOX">SANDBOX (Testing Mode)</option>
                        </select>
                      </div>
                    </div>

                    <div className="border border-slate-200/80 rounded-xl p-4 bg-slate-50/60 space-y-2">
                      <div className="text-[11px] font-bold text-slate-700">
                        Active Per-Message Rates (₹ / Unit)
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-xs">
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <div className="text-[10px] text-slate-400 font-sans">
                            Marketing
                          </div>
                          <div className="font-bold text-slate-900">
                            ₹{Number(selectedUser.perMsgRate ?? 0.8046).toFixed(4)}
                          </div>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <div className="text-[10px] text-slate-400 font-sans">
                            Utility
                          </div>
                          <div className="font-bold text-slate-900">
                            ₹{Number(selectedUser.utilityRate ?? 0.155).toFixed(4)}
                          </div>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <div className="text-[10px] text-slate-400 font-sans">
                            Service
                          </div>
                          <div className="font-bold text-slate-900">
                            ₹{Number(selectedUser.serviceRate ?? 0.155).toFixed(4)}
                          </div>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <div className="text-[10px] text-slate-400 font-sans">
                            Authentication
                          </div>
                          <div className="font-bold text-slate-900">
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
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl shadow-2xs text-xs cursor-pointer disabled:opacity-50"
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
                <div className="flex space-x-3">
                  <button
                    type="button"
                    onClick={() => setShowFundModal(true)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl shadow-2xs cursor-pointer"
                  >
                    + Transfer Funds
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRateModal(true)}
                    className="border border-emerald-300 text-emerald-700 font-bold px-4 py-2 rounded-xl shadow-2xs cursor-pointer hover:bg-emerald-50"
                  >
                    ⚙️ Manage User Rates
                  </button>
                </div>
                <div className="flex flex-wrap gap-3 font-bold">
                  <span className="bg-purple-50 text-purple-800 px-3 py-1.5 rounded-xl border border-purple-200">
                    Wallet Balance: ₹{walletBalance.toFixed(2)}
                  </span>
                  <span className="bg-slate-100 text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200">
                    Virtual Balance: ₹{oversellBalance.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 uppercase border-b font-bold text-[10px]">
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
                          className="p-8 text-center text-slate-400"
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
                            className="hover:bg-slate-50 text-slate-700 font-medium"
                          >
                            <td className="p-3 font-bold text-slate-800">
                              {formData.name || selectedUser.username}
                            </td>
                            <td className="p-3">{displayFromUser}</td>
                            <td className="p-3 font-bold text-emerald-600">
                              ₹{Number(tx.amount || 0).toFixed(2)}
                            </td>
                            <td className="p-3">
                              <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200 text-[10px]">
                                {tx.type}
                              </span>
                            </td>
                            <td className="p-3 font-mono text-[11px] text-slate-500">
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
                <h3 className="font-bold text-slate-800 text-sm">
                  Email & Security Settings (
                  {selectedUser.username || selectedUser.name})
                </h3>
                <p className="text-[11px] text-slate-400">
                  Essential email notifications and login verification saved
                  directly to the user account.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-slate-50">
                  <div>
                    <div className="font-semibold text-slate-700">
                      Login Notification Email
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Send alert email when a new session logs in
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailSettings.emailLoginAlert}
                    onChange={(e) =>
                      setEmailSettings({
                        ...emailSettings,
                        emailLoginAlert: e.target.checked,
                      })
                    }
                    className="toggle toggle-success cursor-pointer"
                  />
                </div>

                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-slate-50">
                  <div>
                    <div className="font-semibold text-slate-700">
                      Credit / Wallet Transfer Email
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Notify user when credits are added or transferred
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailSettings.emailCreditAlert}
                    onChange={(e) =>
                      setEmailSettings({
                        ...emailSettings,
                        emailCreditAlert: e.target.checked,
                      })
                    }
                    className="toggle toggle-success cursor-pointer"
                  />
                </div>

                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-slate-50">
                  <div>
                    <div className="font-semibold text-slate-700">
                      Low Balance Warning Email
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Alert when wallet balance drops below threshold
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailSettings.emailLowBalanceAlert}
                    onChange={(e) =>
                      setEmailSettings({
                        ...emailSettings,
                        emailLowBalanceAlert: e.target.checked,
                      })
                    }
                    className="toggle toggle-success cursor-pointer"
                  />
                </div>

                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-slate-50">
                  <div>
                    <div className="font-semibold text-slate-700">
                      Daily Delivery Summary Email
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Send daily message and campaign summary report
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailSettings.emailDailyReport}
                    onChange={(e) =>
                      setEmailSettings({
                        ...emailSettings,
                        emailDailyReport: e.target.checked,
                      })
                    }
                    className="toggle toggle-success cursor-pointer"
                  />
                </div>

                <div className="flex justify-between items-center border border-slate-200 p-3.5 rounded-xl bg-slate-50">
                  <div>
                    <div className="font-semibold text-slate-700">
                      Login OTP Verification
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Require OTP verification during account sign-in
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailSettings.loginOtpVerification}
                    onChange={(e) =>
                      setEmailSettings({
                        ...emailSettings,
                        loginOtpVerification: e.target.checked,
                      })
                    }
                    className="toggle toggle-success cursor-pointer"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={savingEmailSettings}
                onClick={handleSaveEmailSettings}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {savingEmailSettings ? "Saving..." : "💾 Save Email Settings"}
              </button>
            </div>
          )}

          {activeTab === "seemore" && (
            <div className="space-y-6">
              <div className="flex space-x-4">
                <button
                  type="button"
                  onClick={handleLoginAsUser}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl cursor-pointer shadow-2xs flex items-center gap-1.5"
                >
                  🔑 Login As User
                </button>
                <button
                  type="button"
                  onClick={() => setShowWhitelistModal(true)}
                  className="border border-emerald-300 text-emerald-700 font-bold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-emerald-50"
                >
                  🛡️ Manage WhiteList Number
                </button>
              </div>

              <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/60 space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-slate-700">
                    Whitelisted Numbers
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowWhitelistModal(true)}
                    className="bg-emerald-600 text-white px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                  >
                    + Add Number
                  </button>
                </div>

                <table className="w-full text-left border-collapse bg-white rounded-xl border border-slate-200">
                  <thead>
                    <tr className="bg-slate-100 text-slate-500 uppercase border-b text-[10px]">
                      <th className="p-2.5">NUMBER</th>
                      <th className="p-2.5 text-right">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y font-mono">
                    {whitelistNumbers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={2}
                          className="p-4 text-center text-slate-400 font-sans"
                        >
                          No Whitelisted numbers found
                        </td>
                      </tr>
                    ) : (
                      whitelistNumbers.map((num, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-2.5">{num}</td>
                          <td className="p-2.5 text-right font-sans">
                            <button
                              type="button"
                              onClick={() =>
                                setWhitelistNumbers(
                                  whitelistNumbers.filter((_, i) => i !== idx)
                                )
                              }
                              className="text-rose-600 font-bold text-[11px] cursor-pointer"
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
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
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
              <label className="text-xs font-semibold text-slate-600">
                Mobile Number (with country code)
              </label>
              <input
                type="text"
                value={whitelistInput}
                onChange={(e) => setWhitelistInput(e.target.value)}
                placeholder="e.g. 919876543210"
                className="w-full border border-slate-300 rounded-xl p-2.5 text-xs bg-slate-50 focus:bg-white font-mono"
              />
            </div>
            <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowWhitelistModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium cursor-pointer"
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
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Add Number
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Configure Modal */}
      {canViewAllWhatsappSubTabs && showConfigModal && selectedChannel && (
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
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
                <label className="text-xs font-semibold text-slate-600">
                  Webhook URL
                </label>
                <input
                  type="text"
                  value={webhookUrlInput}
                  onChange={(e) => setWebhookUrlInput(e.target.value)}
                  placeholder="Enter Webhook URL"
                  className="w-full border rounded-xl p-3 text-xs mt-1 bg-slate-50 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  TPS
                </label>
                <input
                  type="number"
                  value={tpsInput}
                  onChange={(e) => setTpsInput(e.target.value)}
                  className="w-full border rounded-xl p-3 text-xs mt-1 bg-slate-50 focus:outline-none font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  alert("Configuration saved successfully!");
                  setShowConfigModal(false);
                }}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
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
          <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4 text-center">
              <div className="text-3xl">🔑</div>
              <h3 className="text-base font-bold text-slate-900">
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
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50"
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
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
                >
                  {channelActionRunning === "register"
                    ? "Running..."
                    : "Yes, Register it!"}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Deregister API Confirmation Modal (Direct Backend API Call) */}
      {canViewAllWhatsappSubTabs &&
        showDeregisterModal &&
        selectedChannel && (
          <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4 text-center">
              <div className="text-3xl">🔌</div>
              <h3 className="text-base font-bold text-slate-900">
                Are you sure?
              </h3>
              <p className="text-xs text-slate-600">
                Do you really want to call Deregister API against{" "}
                <span className="font-bold text-slate-800">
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
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50"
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
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
                >
                  {channelActionRunning === "deregister"
                    ? "Running..."
                    : "Yes, Deregister it!"}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Get Business Details Confirmation Modal (Direct Backend API Call -> Shows on Page) */}
      {canViewAllWhatsappSubTabs && showDetailsModal && selectedChannel && (
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="text-3xl">📋</div>
            <h3 className="text-base font-bold text-slate-900">
              Fetch Business Details?
            </h3>
            <p className="text-xs text-slate-600">
              Call backend API to fetch Business ID, Display Name & channel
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
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50"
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
                className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {channelActionRunning === "details"
                  ? "Running..."
                  : "Yes, Fetch Details!"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Credit Line Confirmation Modal (Direct Backend API Call) */}
      {canViewAllWhatsappSubTabs &&
        showCreditLineModal &&
        selectedChannel && (
          <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4 text-center">
              <div className="text-3xl">💳</div>
              <h3 className="text-base font-bold text-slate-900">
                Are you sure?
              </h3>
              <p className="text-xs text-slate-600">
                Do you really want to run Credit Line API for{" "}
                <span className="font-bold text-slate-800">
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
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50"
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
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
                >
                  {channelActionRunning === "credit"
                    ? "Running..."
                    : "Yes, Run Credit Line!"}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Setting API Confirmation Modal (Direct Backend API Call) */}
      {canViewAllWhatsappSubTabs &&
        showSettingApiModal &&
        selectedChannel && (
          <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4 text-center">
              <div className="text-3xl">🛠️</div>
              <h3 className="text-base font-bold text-slate-900">
                Are you sure?
              </h3>
              <p className="text-xs text-slate-600">
                Do you really want to run Setting API for{" "}
                <span className="font-bold text-slate-800">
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
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50"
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
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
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
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="text-3xl">⚠️</div>
            <h3 className="text-base font-bold text-slate-900">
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
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50"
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
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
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
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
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
                <label className="text-xs font-semibold text-slate-600">
                  User Name
                </label>
                <input
                  type="text"
                  placeholder="Enter User Name"
                  value={newUserData.username}
                  onChange={(e) =>
                    setNewUserData({ ...newUserData, username: e.target.value })
                  }
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs mt-1 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600">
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
                    className="w-full border border-slate-300 rounded-xl p-2.5 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono pr-10"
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
                <label className="text-xs font-semibold text-slate-600">
                  Mobile Number
                </label>
                <input
                  type="text"
                  placeholder="Enter Mobile Number"
                  value={newUserData.phone}
                  onChange={(e) =>
                    setNewUserData({ ...newUserData, phone: e.target.value })
                  }
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs mt-1 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Mail Id
                </label>
                <input
                  type="email"
                  placeholder="Enter Email Address"
                  value={newUserData.email}
                  onChange={(e) =>
                    setNewUserData({ ...newUserData, email: e.target.value })
                  }
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs mt-1 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600">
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
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs mt-1 bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Account Type
                </label>
                <select
                  value={newUserData.role}
                  onChange={(e) =>
                    setNewUserData({ ...newUserData, role: e.target.value })
                  }
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs mt-1 bg-slate-50 focus:outline-none focus:border-emerald-500 font-medium"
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
                    <label className="text-xs font-semibold text-emerald-900">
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
                      className="w-full border border-emerald-300 rounded-xl p-2 text-xs mt-1 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-emerald-900">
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
                  className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-medium hover:bg-slate-200 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={addUserLoading}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold disabled:opacity-50 shadow-2xs cursor-pointer"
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