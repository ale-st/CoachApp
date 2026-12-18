import NetInfo from "@react-native-community/netinfo";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { AppState } from "react-native";
import {
  ApiError,
  clearCachedUser,
  clearToken,
  getCachedUser,
  getToken,
  isNetworkError,
  setCachedUser,
  setToken,
} from "../services/api";
import * as authService from "../services/auth.service";
import { countPendingOfflineItems } from "../services/offlineCache.service";
import { syncAllPendingOfflineData } from "../services/offlineSync.service";
import type { Usuario } from "../types/api";

interface AuthContextValue {
  user: Usuario | null;
  token: string | null;
  loading: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  syncingOffline: boolean;
  syncNow: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
  login: (email: string, senha: string) => Promise<void>;
  register: (nome: string, email: string, senha: string) => Promise<void>;
  logout: () => Promise<void>;
  updateCurrentUser: (usuario: Usuario) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncingOffline, setSyncingOffline] = useState(false);

  const refreshPendingCount = useCallback(async () => {
    if (!user?.id) {
      setPendingSyncCount(0);
      return;
    }
    const count = await countPendingOfflineItems(user.id);
    setPendingSyncCount(count);
  }, [user?.id]);

  const syncNow = useCallback(async () => {
    if (!user?.id) return;
    setSyncingOffline(true);
    try {
      const report = await syncAllPendingOfflineData(user.id);
      setPendingSyncCount(report.remainingPending);
    } finally {
      setSyncingOffline(false);
    }
  }, [user?.id]);

  // Bootstrap da sessão (suporta inicialização offline com usuário em cache)
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const [storedToken, cached] = await Promise.all([
          getToken(),
          getCachedUser(),
        ]);

        if (!storedToken) {
          if (!cancelled) setLoading(false);
          return;
        }

        if (!cancelled && cached) {
          setUser(cached);
          setTokenState(storedToken);
        }

        try {
          const freshUser = await authService.getMe();
          if (!cancelled) {
            setUser(freshUser);
            setTokenState(storedToken);
            await setCachedUser(freshUser);
          }
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            await clearToken();
            await clearCachedUser();
            if (!cancelled) {
              setUser(null);
              setTokenState(null);
            }
          } else if (isNetworkError(err) && cached) {
            // Mantém sessão em cache para operar offline
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // Monitora conectividade (NetInfo) e retorno ao foreground (AppState)
  useEffect(() => {
    const unsubscribeNet = NetInfo.addEventListener((state) => {
      const online = Boolean(
        state.isConnected && state.isInternetReachable !== false
      );
      setIsOnline(online);
      if (online && user?.id) {
        void syncNow();
      }
    });

    const subAppState = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && user?.id) {
        void syncNow();
      }
    });

    return () => {
      unsubscribeNet();
      subAppState.remove();
    };
  }, [user?.id, syncNow]);

  useEffect(() => {
    void refreshPendingCount();
  }, [refreshPendingCount]);

  async function login(email: string, senha: string) {
    const res = await authService.login({ email, senha });
    await setToken(res.token);
    await setCachedUser(res.usuario);
    setTokenState(res.token);
    setUser(res.usuario);
  }

  async function register(nome: string, email: string, senha: string) {
    const res = await authService.register({ nome, email, senha });
    await setToken(res.token);
    await setCachedUser(res.usuario);
    setTokenState(res.token);
    setUser(res.usuario);
  }

  async function logout() {
    await clearToken();
    await clearCachedUser();
    setTokenState(null);
    setUser(null);
    setPendingSyncCount(0);
  }

  function updateCurrentUser(usuario: Usuario) {
    setUser(usuario);
    void setCachedUser(usuario);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isOnline,
        pendingSyncCount,
        syncingOffline,
        syncNow,
        refreshPendingCount,
        login,
        register,
        logout,
        updateCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider.");
  }
  return ctx;
}
