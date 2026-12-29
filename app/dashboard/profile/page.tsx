"use client";

import { useState } from "react";

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const HEADING_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState("personal");
  const [username, setUsername] = useState("animeshfortius");
  const [mobile, setMobile] = useState("919140901457");
  const [email, setEmail] = useState("animeshfortius@gmail.com");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [apiKey] = useState("4c47c061-10c5-4c02-821f-7602u71c074c");
  const [notifications, setNotifications] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleCopyApiKey = async () => {
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveProfile = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 w-full text-xs text-slate-900"
      style={HEADING_FONT}
    >
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top Header info */}
        <div
          className={`${CARD_CLASS} flex flex-wrap justify-between items-center gap-3 px-5 py-3.5 relative overflow-hidden`}
        >
          <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
          <div className="flex items-center gap-3 text-xs text-slate-600 pt-0.5">
            <span className="font-mono font-bold bg-[#f3f7f5] text-[#043629] border border-slate-200 px-2.5 py-1 rounded-lg tabular-nums">
              171.50.181.171
            </span>
            <span className="text-slate-500">🔍 Search pages...</span>
          </div>
          {savedNotice && (
            <span className="bg-emerald-50 text-[#043629] border border-emerald-200 px-3 py-1 rounded-full text-[11px] font-bold">
              ✓ Profile details saved
            </span>
          )}
        </div>

        {/* Main Profile Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {/* Left Profile Sidebar Card */}
          <div className="lg:col-span-1 space-y-5">
            <div
              className={`${CARD_CLASS} p-6 text-center space-y-4 relative overflow-hidden`}
            >
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={TOP_BAR_GRADIENT}
              />
              <div className="relative inline-block pt-1">
                <div className="h-24 w-24 rounded-full bg-[#043629] text-white flex items-center justify-center text-3xl font-bold mx-auto shadow">
                  👤
                </div>
                <span className="absolute bottom-0 right-0 bg-emerald-600 text-white p-1.5 rounded-full text-xs shadow border-2 border-white">
                  📷
                </span>
              </div>
              <div>
                <h2 className="font-black text-base text-slate-950">
                  {username}
                </h2>
                <p className="text-[11px] text-slate-500">{email}</p>
              </div>
              <div>
                <span className="bg-emerald-50 text-[#043629] border border-emerald-200 px-3 py-1 rounded-full text-[11px] font-bold">
                  🟢 Active Member
                </span>
              </div>

              {/* Navigation Tabs */}
              <div className="space-y-1 pt-4 border-t border-slate-100 text-left">
                <button
                  type="button"
                  onClick={() => setActiveTab("personal")}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === "personal"
                      ? "bg-[#043629] text-white shadow-xs"
                      : "text-slate-700 hover:bg-[#f3f7f5]"
                  }`}
                >
                  <span>👤</span>
                  <span>Personal Info</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("security")}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeTab === "security"
                      ? "bg-[#043629] text-white shadow-xs"
                      : "text-slate-700 hover:bg-[#f3f7f5]"
                  }`}
                >
                  <span>🔒</span>
                  <span>Security &amp; Settings</span>
                </button>
              </div>
            </div>

            {/* Quick Summary Card */}
            <div className={`${CARD_CLASS} p-5 space-y-3`}>
              <h3 className="font-black text-xs text-[#043629] flex items-center gap-2 uppercase tracking-wider">
                <span>📊</span>
                <span>Quick Summary</span>
              </h3>
              <div className="flex justify-between text-xs text-slate-500 py-1.5 border-b border-slate-100">
                <span>Member Since</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  Jun 12, 2026
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 py-1.5">
                <span>Valid Until</span>
                <span className="font-bold text-rose-600 tabular-nums">
                  Dec 31, 2040
                </span>
              </div>
            </div>
          </div>

          {/* Right Content Details Card */}
          <div
            className={`${CARD_CLASS} lg:col-span-3 p-6 md:p-8 space-y-6 relative overflow-hidden`}
          >
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={TOP_BAR_GRADIENT}
            />
            <div className="border-b border-slate-100 pb-4 pt-0.5">
              <h2 className="text-lg font-black text-slate-950 flex items-center gap-2 tracking-tight">
                <span>🪪</span>
                <span>
                  {activeTab === "personal"
                    ? "Personal Information"
                    : "Security & Settings"}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeTab === "personal"
                  ? "Keep your account details up to date."
                  : "Manage API credentials and login alert preferences."}
              </p>
            </div>

            {activeTab === "personal" ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1.5">
                      Username
                    </label>
                    <div className="flex items-center border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5] focus-within:bg-white focus-within:border-emerald-600">
                      <span className="text-slate-400 mr-2">👤</span>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="bg-transparent w-full text-xs font-semibold text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1.5">
                      Mobile Number
                    </label>
                    <div className="flex items-center border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5] focus-within:bg-white focus-within:border-emerald-600">
                      <span className="text-slate-400 mr-2">📱</span>
                      <input
                        type="text"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        className="bg-transparent w-full text-xs font-semibold text-slate-900 tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1.5">
                    Email Address
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5] focus-within:bg-white focus-within:border-emerald-600">
                    <span className="text-slate-400 mr-2">✉️</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="bg-transparent w-full text-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1.5">
                    Permanent Address
                  </label>
                  <textarea
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Enter your permanent address..."
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-medium text-slate-900 bg-[#f3f7f5] focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1.5">
                      City
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-medium text-slate-900 bg-[#f3f7f5] focus:bg-white focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1.5">
                      State
                    </label>
                    <input
                      type="text"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-medium text-slate-900 bg-[#f3f7f5] focus:bg-white focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1.5">
                      Pin Code
                    </label>
                    <input
                      type="text"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-medium text-slate-900 bg-[#f3f7f5] focus:bg-white focus:border-emerald-600 focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1.5">
                    Public API Key
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5]">
                    <input
                      type="text"
                      readOnly
                      value={apiKey}
                      className="bg-transparent w-full font-mono text-xs text-slate-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopyApiKey}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-bold text-[#043629] ml-2 shrink-0 cursor-pointer"
                      title="Copy Key"
                    >
                      {copiedKey ? "Copied" : "📋 Copy"}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="notifications"
                      checked={notifications}
                      onChange={(e) => setNotifications(e.target.checked)}
                      className="w-4 h-4 accent-[#043629] rounded border-slate-300 cursor-pointer"
                    />
                    <label
                      htmlFor="notifications"
                      className="text-xs text-slate-700 font-medium cursor-pointer"
                    >
                      Enable login notifications via SMS/Email <br />
                      <span className="text-[11px] text-slate-400">
                        Get alerted every time your account is accessed from a new
                        device.
                      </span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-6 py-2.5 rounded-xl text-xs shadow-xs transition cursor-pointer"
                  >
                    💾 Save Profile Details
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#f3f7f5] border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">
                      Login Notifications
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Receive SMS/Email alerts for new device sign-ins.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotifications((prev) => !prev)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      notifications
                        ? "bg-emerald-50 text-[#043629] border-emerald-200"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {notifications ? "Enabled" : "Disabled"}
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#f3f7f5] border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-900">Public API Key</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-700 break-all">
                      {apiKey}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyApiKey}
                      className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-bold text-[#043629] shrink-0 cursor-pointer"
                    >
                      {copiedKey ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}