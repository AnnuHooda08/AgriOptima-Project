import React, { createContext, useContext, useEffect, useState } from "react";
import { useLanguage } from "./i18n";
import { setStorageAccount } from "./farmStorage";

const AuthContext = createContext(null);
const changeKey = "agrioptima-session-change";

function sessionVersion() {
  try { return localStorage.getItem(changeKey); }
  catch { return null; }
}

export async function accountRequest(action, payload) {
  const response = await fetch(`/api/auth/${action}`, {
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
    ...(payload === undefined ? {} : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  });
  if (action === "me" && response.status === 401) return null;
  const data = await response.json();
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "Enter a valid email address and password.");
  }
  return data;
}

export function announceSessionChange() {
  try { localStorage.setItem(changeKey, globalThis.crypto?.randomUUID?.() ?? String(Date.now())); }
  catch { /* Signing in remains available when browser storage is blocked. */ }
}

export function AuthProvider({ children }) {
  const { t } = useLanguage();
  const [session, setSession] = useState({ ready: false, user: null });
  useEffect(() => {
    let active = true;
    const version = sessionVersion();
    accountRequest("me")
      .catch(() => null)
      .then(user => {
        if (!active) return;
        setStorageAccount(user?.id);
        setSession({ ready: true, user });
      });

    function refreshSession(event) {
      if (event.key === changeKey || (event.persisted && sessionVersion() !== version)) {
        window.location.reload();
      }
    }
    window.addEventListener("storage", refreshSession);
    window.addEventListener("pageshow", refreshSession);
    return () => {
      active = false;
      window.removeEventListener("storage", refreshSession);
      window.removeEventListener("pageshow", refreshSession);
    };
  }, []);

  return session.ready
    ? <AuthContext.Provider value={session.user}>{children}</AuthContext.Provider>
    : <div className="session-pending" role="status">{t("Checking your session…")}</div>;
}

export const useAccount = () => useContext(AuthContext);
