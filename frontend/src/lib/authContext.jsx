"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { saveUserAuth, useStoredUserAuth } from "./storage";
import {
  fetchAuthMeApi,
  googleLoginApi,
  loginUserApi,
  registerUserApi,
} from "./apiClient";

const AuthContext = createContext({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  historyCount: 0,
  historyLimit: 50,
  authModalOpen: false,
  authModalTab: "login",
  openAuthModal: () => {},
  closeAuthModal: () => {},
  login: async () => {},
  register: async () => {},
  loginWithGoogle: async () => {},
  logout: () => {},
  refreshMe: async () => {},
  setHistoryStats: () => {},
});

export function AuthProvider({ children }) {
  const storedAuth = useStoredUserAuth();
  const [historyCount, setHistoryCount] = useState(0);
  const [historyLimit, setHistoryLimit] = useState(50);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState("login");

  const accessToken = storedAuth?.accessToken || null;
  const user = storedAuth?.user || null;
  const isAuthenticated = Boolean(accessToken && user);

  const refreshMe = useCallback(async (overrideToken = null) => {
    const activeToken = overrideToken || accessToken;
    if (!activeToken) return null;
    try {
      const res = await fetchAuthMeApi(activeToken);
      if (res?.user) {
        saveUserAuth({ accessToken: activeToken, user: res.user });
        setHistoryCount(Number(res.historyCount || 0));
        setHistoryLimit(Number(res.historyLimit || 50));
        return res;
      }
    } catch (err) {
      if (err?.isAuthExpired || err?.status === 401) {
        saveUserAuth(null);
        setHistoryCount(0);
      }
    }
    return null;
  }, [accessToken]);

  useEffect(() => {
    let cancelled = false;
    if (!accessToken) return undefined;

    async function verifySession() {
      try {
        const res = await fetchAuthMeApi(accessToken);
        if (cancelled) return;
        if (res?.user) {
          setHistoryCount(Number(res.historyCount || 0));
          setHistoryLimit(Number(res.historyLimit || 50));
        }
      } catch (err) {
        if (cancelled) return;
        if (err?.isAuthExpired || err?.status === 401) {
          saveUserAuth(null);
          setHistoryCount(0);
        }
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const openAuthModal = useCallback((tab = "login") => {
    setAuthModalTab(tab === "register" ? "register" : "login");
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const res = await loginUserApi({ email, password });
    saveUserAuth({ accessToken: res.accessToken, user: res.user });
    try {
      const me = await fetchAuthMeApi(res.accessToken);
      if (me) {
        setHistoryCount(Number(me.historyCount || 0));
        setHistoryLimit(Number(me.historyLimit || 50));
      }
    } catch {
      // ignore secondary stat failure
    }
    setAuthModalOpen(false);
    return res;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const res = await registerUserApi({ name, email, password });
    saveUserAuth({ accessToken: res.accessToken, user: res.user });
    setHistoryCount(0);
    setAuthModalOpen(false);
    return res;
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    const res = await googleLoginApi({ credential });
    saveUserAuth({ accessToken: res.accessToken, user: res.user });
    try {
      const me = await fetchAuthMeApi(res.accessToken);
      if (me) {
        setHistoryCount(Number(me.historyCount || 0));
        setHistoryLimit(Number(me.historyLimit || 50));
      }
    } catch {
      // ignore
    }
    setAuthModalOpen(false);
    return res;
  }, []);

  const logout = useCallback(() => {
    saveUserAuth(null);
    setHistoryCount(0);
  }, []);

  const setHistoryStats = useCallback(({ count, limit }) => {
    if (typeof count === "number") setHistoryCount(count);
    if (typeof limit === "number") setHistoryLimit(limit);
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated,
      historyCount,
      historyLimit,
      authModalOpen,
      authModalTab,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      loginWithGoogle,
      logout,
      refreshMe,
      setHistoryStats,
    }),
    [
      user,
      accessToken,
      isAuthenticated,
      historyCount,
      historyLimit,
      authModalOpen,
      authModalTab,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      loginWithGoogle,
      logout,
      refreshMe,
      setHistoryStats,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
