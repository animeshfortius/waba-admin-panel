"use client";

import { useState } from "react";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

export default function LogoutButton() {
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Ignore storage access errors in restricted contexts
    }

    window.location.href = "/api/logout";
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loggingOut}
      style={UI_FONT}
      className="w-full flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-extrabold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
    >
      <span>🚪</span>
      <span>{loggingOut ? "Logging out..." : "Logout"}</span>
    </button>
  );
}