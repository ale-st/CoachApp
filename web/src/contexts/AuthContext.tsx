import React, { createContext, useContext, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import * as authService from "@/services/auth.service";
import { clearToken, getToken, setToken } from "@/services/api";
import type { Usuario } from "@/types/api";

interface AuthContextValue {
  user: Usuario | null;
  token: string | null;
  loading: boolean;
  login: (email: string, senha: string) => Promise<void>;
  register: (nome: string, email: string, senha: string) => Promise<void>;
  logout: () => void;
  updateCurrentUser: (usuario: Usuario) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [token, setTokenState] = useState<string | null>(() => getToken());
  const [loading, setLoading] = useState<boolean>(() => Boolean(getToken()));

  useEffect(() => {
    const existingToken = getToken();
    if (!existingToken) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    authService
      .getMe()
      .then((usuario) => {
        if (!cancelled) {
          setUser(usuario);
          setTokenState(existingToken);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearToken();
          setUser(null);
          setTokenState(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email: string, senha: string) {
    const res = await authService.login({ email, senha });
    setToken(res.token);
    setTokenState(res.token);
    setUser(res.usuario);
  }

  async function register(nome: string, email: string, senha: string) {
    const res = await authService.register({ nome, email, senha });
    setToken(res.token);
    setTokenState(res.token);
    setUser(res.usuario);
  }

  function logout() {
    clearToken();
    setTokenState(null);
    setUser(null);
  }

  function updateCurrentUser(usuario: Usuario) {
    setUser(usuario);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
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

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
        Validando sessão...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  if (!user?.admin) {
    return <Navigate to="/perfil" replace />;
  }

  return <>{children}</>;
}

export function UserOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  if (user?.admin) {
    return <Navigate to="/exercicios" replace />;
  }

  return <>{children}</>;
}
