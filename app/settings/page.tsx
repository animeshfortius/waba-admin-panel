"use client";

import { useMemo, useState } from "react";

interface ClientRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  wabaId: string;
  status: "VERIFIED" | "PENDING";
  walletBalance: string;
  messages: string;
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

const INITIAL_CLIENTS: ClientRow[] = [
  {
    id: "1",
    name: "Acme Corp",
    email: "admin@acme.com",
    phone: "+91 9876543210",
    wabaId: "109823746591283",
    status: "VERIFIED",
    walletBalance: "₹12,400",
    messages: "84,200",
  },
  {
    id: "2",
    name: "TechNova Solutions",
    email: "contact@technova.io",
    phone: "+91 9812345678",
    wabaId: "Pending Meta Onboarding",
    status: "PENDING",
    walletBalance: "₹0",
    messages: "0",
  },
  {
    id: "3",
    name: "Global Retail Inc",
    email: "support@globalretail.com",
    phone: "+91 9711223344",
    wabaId: "584930219485761",
    status: "VERIFIED",
    walletBalance: "₹32,800",
    messages: "128,900",
  },
];

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientRow[]>(INITIAL_CLIENTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("RESELLER");
  const [balance, setBalance] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.wabaId.toLowerCase().includes(q)
    );
  }, [clients, searchQuery]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name,
          email,
          password,
          role,
          walletBalance: balance,
        }),
      });

      const data = await res.json();
      if (data.success) {
        alert(`${role} Account Successfully Created!`);
        setClients((prev) => [
          {
            id: String(data.user?.id || Date.now()),
            name: name.trim(),
            email: email.trim(),
            phone: "—",
            wabaId: "Pending Meta Onboarding",
            status: "PENDING",
            walletBalance: `₹${Number(balance || 0).toLocaleString("en-IN")}`,
            messages: "0",
          },
          ...prev,
        ]);
        setName("");
        setEmail("");
        setPassword("");
        setBalance(0);
        setShowModal(false);
      } else {
        alert("Error: " + data.error);
      }
    } catch {
      alert("Network error while creating account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 w-full max-w-none min-w-0 space-y-6 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Header */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 bg-white/95 backdrop-blur relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>Admin Home › Clients</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Client Management
          </h1>
          <p className="text-slate-500 text-[11px] mt-0.5">
            Manage SaaS tenants, resellers, track onboarding, and trigger Meta
            Embedded Signup.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="bg-[#043629] hover:bg-[#064e3b] text-white px-4 py-2.5 rounded-xl font-extrabold transition cursor-pointer shadow-xs shrink-0"
        >
          + Create Tenant / Reseller
        </button>
      </header>

      {/* Client List Table */}
      <div className={`${CARD_CLASS} overflow-hidden relative`}>
        <div className="p-4 border-b border-slate-100 bg-[#f3f7f5] flex flex-wrap justify-between items-center gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by client name, email, phone, or WABA ID..."
            className="border border-slate-200 rounded-xl px-4 py-2 w-full sm:w-96 text-xs text-slate-900 bg-white focus:outline-none focus:border-emerald-600"
          />
          <span
            className="text-[11px] font-bold text-[#043629] tabular-nums"
            style={MONO_FONT}
          >
            Total Registered: {filteredClients.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f3f7f5] text-[#043629] text-[10px] font-black uppercase tracking-[0.1em] border-b border-slate-200/80">
                <th className="p-4">Client</th>
                <th className="p-4">Phone Number</th>
                <th className="p-4">WABA ID</th>
                <th className="p-4">Verification Status</th>
                <th className="p-4">Wallet Balance</th>
                <th className="p-4">Messages</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredClients.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-8 text-center text-slate-400 font-semibold"
                  >
                    No matching clients found.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => (
                  <tr
                    key={client.id}
                    className="hover:bg-[#f3f7f5]/80 transition-colors"
                  >
                    <td className="p-4 font-bold text-slate-950">
                      {client.name}
                      <br />
                      <span
                        className="text-[11px] font-normal text-slate-500"
                        style={MONO_FONT}
                      >
                        {client.email}
                      </span>
                    </td>
                    <td
                      className="p-4 tabular-nums text-slate-800"
                      style={MONO_FONT}
                    >
                      {client.phone}
                    </td>
                    <td
                      className="p-4 text-[11px] text-slate-500 tabular-nums"
                      style={MONO_FONT}
                    >
                      {client.wabaId}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                          client.status === "VERIFIED"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {client.status}
                      </span>
                    </td>
                    <td
                      className="p-4 font-bold text-slate-950 tabular-nums"
                      style={MONO_FONT}
                    >
                      {client.walletBalance}
                    </td>
                    <td
                      className="p-4 text-slate-800 tabular-nums"
                      style={MONO_FONT}
                    >
                      {client.messages}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal / Form Popup */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px] flex items-center justify-center p-4 z-50">
          <div
            className={`${CARD_CLASS} p-6 w-full max-w-md space-y-4 text-slate-900 relative overflow-hidden`}
          >
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={TOP_BAR_GRADIENT}
            />
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-[#043629] font-black cursor-pointer"
              aria-label="Close modal"
            >
              ✕
            </button>
            <h2 className="text-lg font-black text-slate-950 tracking-tight pt-0.5">
              Create Reseller / User Account
            </h2>
            <form onSubmit={handleCreateAccount} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Account Type
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold cursor-pointer"
                >
                  <option value="RESELLER">Reseller Account</option>
                  <option value="USER">Direct User Account</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  style={MONO_FONT}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  style={MONO_FONT}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Initial Wallet Balance (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={balance}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    setBalance(Number.isNaN(parsed) ? 0 : parsed);
                  }}
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 bg-[#f3f7f5] hover:bg-slate-100 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}