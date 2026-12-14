import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AuthTokenResponse, User, UserRole } from "@/types";
import { useTheme } from "@/contexts/ThemeContext";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setTheme } = useTheme();
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("ews_access_token")
  );
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem("ews_user");
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(!!localStorage.getItem("ews_access_token"));

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem("ews_access_token");
    if (!storedToken) {
      setIsLoading(false);
      return;
    }
    try {
      const res = await api.get<User>("/auth/me");
      setUser(res.data);
      localStorage.setItem("ews_user", JSON.stringify(res.data));
      if (res.data.theme_preference === "light" || res.data.theme_preference === "dark") {
        setTheme(res.data.theme_preference);
      }
    } catch {
      localStorage.removeItem("ews_access_token");
      localStorage.removeItem("ews_user");
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (identifier: string, password: string): Promise<User> => {
    const res = await api.post<AuthTokenResponse>("/auth/login", {
      identifier,
      password,
    });
    const { access_token, user: loggedUser } = res.data;
    localStorage.setItem("ews_access_token", access_token);
    localStorage.setItem("ews_user", JSON.stringify(loggedUser));
    setToken(access_token);
    setUser(loggedUser);
    if (loggedUser.theme_preference === "light" || loggedUser.theme_preference === "dark") {
      setTheme(loggedUser.theme_preference);
    }
    return loggedUser;
  };

  const logout = async () => {
    try {
      if (token) {
        await api.post("/auth/logout");
      }
    } catch {
      // Clear local session regardless of network errors during logout
    } finally {
      localStorage.removeItem("ews_access_token");
      localStorage.removeItem("ews_user");
      setToken(null);
      setUser(null);
    }
  };

  const hasRole = (...roles: UserRole[]) => {
    if (!user) return false;
    return roles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        logout,
        refreshUser,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

