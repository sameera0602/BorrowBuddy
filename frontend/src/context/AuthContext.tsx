import React, { createContext, useContext, useState, useEffect } from "react";
import type { User, AppConfig } from "../types";
import { api } from "../services/api";

export type NavTab =
  | "home"
  | "borrow"
  | "share"
  | "borrowings"
  | "lending"
  | "help"
  | "my-help"
  | "chats"
  | "profile"
  | "admin";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  currentTab: NavTab;
  activeChatId: number | null;
  appConfig: AppConfig;
  setUser: (user: User | null) => void;
  setCurrentTab: (tab: NavTab) => void;
  openChat: (conversationId: number) => void;
  demoLogin: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const DEFAULT_CONFIG: AppConfig = {
  allowPublicEmails: true,
  autoApproveListings: true,
  demoMode: true,
  requireEmailOtp: false,
  appStage: "beta",
  collegeDomain: "srmist.edu.in"
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [currentTab, setCurrentTab] = useState<NavTab>("home");
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [appConfig, setAppConfig] = useState<AppConfig>(DEFAULT_CONFIG);

  // Load app config & check existing session on mount
  useEffect(() => {
    initializeApp();
  }, []);

  async function initializeApp() {
    try {
      const [configResult, meResult] = await Promise.allSettled([
        api.getConfig(),
        api.getMe()
      ]);

      if (configResult.status === "fulfilled" && configResult.value?.success && configResult.value.config) {
        setAppConfig(configResult.value.config);
      }

      if (meResult.status === "fulfilled" && meResult.value?.success && meResult.value.user) {
        setUser(meResult.value.user);
        if (meResult.value.user.role === "admin") {
          setCurrentTab("admin");
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function demoLogin() {
    const res = await api.demoLogin();
    if (res.success && res.user) {
      setUser(res.user);
      setCurrentTab("home");
    } else {
      throw new Error(res.message || "Demo login failed.");
    }
  }

  async function refreshUser() {
    try {
      const res = await api.getMe();
      if (res.success && res.user) {
        setUser(res.user);
      }
    } catch (err) {
      console.warn("Could not refresh user session", err);
    }
  }

  async function logout() {
    try {
      await api.logout();
    } catch (err) {
      console.error("Logout error", err);
    } finally {
      setUser(null);
      setCurrentTab("home");
      setActiveChatId(null);
    }
  }

  function openChat(conversationId: number) {
    setActiveChatId(conversationId);
    setCurrentTab("chats");
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        currentTab,
        activeChatId,
        appConfig,
        setUser,
        setCurrentTab,
        openChat,
        demoLogin,
        logout,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
