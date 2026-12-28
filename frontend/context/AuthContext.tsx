"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { refreshSession, signIn, signOut, signUp } from "@/lib/api";
import { hasSession, onSession, removeOldTokens } from "@/lib/session";
import { AuthContextData, User } from "@/types";
import { clearAllDrafts } from "@/utils/drafts";

/** Depois disso a página abre mesmo sem resposta do servidor. */
const OPEN_ANYWAY_MS = 10000;
const STILL_LOADING: User = { id: "", email: "", name: "Carregando..." };

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    removeOldTokens();
    const stopListening = onSession(setUser);
    if (!hasSession()) {
      setLoading(false);
      return stopListening;
    }

    const openAnyway = () => {
      if (hasSession()) setUser((current) => current ?? STILL_LOADING);
      setLoading(false);
    };
    const timer = setTimeout(openAnyway, OPEN_ANYWAY_MS);
    refreshSession()
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        openAnyway();
      });
    return () => {
      clearTimeout(timer);
      stopListening();
    };
  }, []);

  // As páginas de entrar e criar conta vão ao painel quando há usuário.
  async function login(email: string, password: string) {
    await signIn(email, password);
  }

  async function register(name: string, email: string, password: string) {
    await signUp(name, email, password);
  }

  function logout() {
    signOut();
    clearAllDrafts();
    setTimeout(() => router.push("/"), 50);
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider");
  }

  return context;
}
