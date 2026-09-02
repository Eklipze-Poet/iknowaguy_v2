import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Platform } from "react-native";

import { api, setToken, getToken, TOKEN_KEY } from "@/src/api";
import { storage } from "@/src/utils/storage";

WebBrowser.maybeCompleteAuthSession();

export type User = {
  user_id: string;
  email: string;
  name: string;
  role: "client" | "contractor" | null;
  counties: string[];
  categories: string[];
  picture?: string | null;
  rating: number;
  rating_count: number;
  jobs_done: number;
  terms_accepted: boolean;
};

type AuthState = {
  user: User | null;
  loading: boolean;
  register: (data: any) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (role?: string) => Promise<void>;
  setRole: (role: string, counties: string[], categories: string[]) => Promise<void>;
  acceptTerms: () => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

const processedSessions = new Set<string>();

async function persistToken(token: string) {
  setToken(token);
  await storage.secureSet(TOKEN_KEY, token);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    try {
      const me = await api.get<User>("/auth/me");
      setUser(me);
    } catch {
      setUser(null);
    }
  }, []);

  const exchangeSession = useCallback(async (sessionId: string) => {
    if (processedSessions.has(sessionId)) return;
    processedSessions.add(sessionId);
    const pendingRole = await storage.getItem<string>("arkwork_pending_role", "");
    const res = await api.post<{ session_token: string; user: User }>("/auth/session", {
      session_id: sessionId,
      role: pendingRole || undefined,
    });
    await persistToken(res.session_token);
    setUser(res.user);
  }, []);

  // Initial session check + deep link handling
  useEffect(() => {
    (async () => {
      const token = await getToken();
      if (token) await loadMe();
      setLoading(false);
    })();

    const sub = Linking.addEventListener("url", async ({ url }) => {
      const m = url.match(/[?#&]session_id=([^&#]+)/);
      if (m) {
        try {
          await exchangeSession(m[1]);
        } catch (e) {
          console.log("session exchange failed", e);
        }
      }
    });
    (async () => {
      const initial = await Linking.getInitialURL();
      if (initial) {
        const m = initial.match(/[?#&]session_id=([^&#]+)/);
        if (m) {
          try {
            await exchangeSession(m[1]);
          } catch {}
        }
      }
    })();
    return () => sub.remove();
  }, [exchangeSession, loadMe]);

  const register = async (data: any) => {
    const res = await api.post<{ session_token: string; user: User }>("/auth/register", data);
    await persistToken(res.session_token);
    setUser(res.user);
  };

  const login = async (email: string, password: string) => {
    const res = await api.post<{ session_token: string; user: User }>("/auth/login", { email, password });
    await persistToken(res.session_token);
    setUser(res.user);
  };

  const loginWithGoogle = async (role?: string) => {
    if (role) await storage.setItem("arkwork_pending_role", role);
    const redirectUrl =
      Platform.OS === "web" ? window.location.origin + "/" : Linking.createURL("");
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

    if (Platform.OS === "web") {
      window.location.href = authUrl;
      return;
    }
    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
    let callbackUrl: string | null = null;
    if (result.type === "success" && result.url) callbackUrl = result.url;
    if (!callbackUrl) callbackUrl = await Linking.getInitialURL();
    if (callbackUrl) {
      const m = callbackUrl.match(/[?#&]session_id=([^&#]+)/);
      if (m) await exchangeSession(m[1]);
    }
  };

  const setRole = async (role: string, counties: string[], categories: string[]) => {
    const updated = await api.post<User>("/auth/role", { role, counties, categories });
    setUser(updated);
  };

  const acceptTerms = async () => {
    const updated = await api.post<User>("/auth/accept-terms");
    setUser(updated);
  };

  const refresh = async () => {
    await loadMe();
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {}
    setToken(null);
    await storage.secureRemove(TOKEN_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, register, login, loginWithGoogle, setRole, acceptTerms, refresh, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
