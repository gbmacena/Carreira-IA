import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { User } from "@/types";
import { endSession, hasSession, onSession, startSession } from "./session";

const TIMEOUT = 30000;
/** O servidor gratuito dorme e leva cerca de um minuto para acordar. */
const WAKE_TIMEOUT = 90000;

interface Session {
  user: User;
  accessToken: string;
}

/** Só na memória da página. */
let accessToken: string | null = null;
let refreshing: Promise<Session> | null = null;

/**
 * As rotas de sessão passam pelo próprio site (next.config.js). Assim o cookie
 * é do mesmo domínio, e o navegador não o bloqueia.
 */
const auth = axios.create({ baseURL: "/api/auth", timeout: TIMEOUT });

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001",
  headers: { "Content-Type": "application/json" },
  timeout: TIMEOUT,
});

const begin = async (request: Promise<{ data: Session }>) => {
  const { data } = await request;
  accessToken = data.accessToken;
  startSession(data.user);
  return data;
};

// Sair em uma aba tira o acesso de todas.
if (typeof window !== "undefined") {
  onSession((user) => {
    if (!user) accessToken = null;
  });
}

export const signIn = (email: string, password: string) =>
  begin(auth.post("/login", { email, password }));

export const signUp = (name: string, email: string, password: string) =>
  begin(auth.post("/register", { name, email, password }));

/** Pedidos simultâneos esperam a mesma renovação. */
export function refreshSession(): Promise<Session> {
  refreshing ??= begin(auth.post("/refresh", null, { timeout: WAKE_TIMEOUT }))
    .catch((error) => {
      // Servidor fora do ar não encerra a sessão; só cookie recusado.
      if (error.response?.status === 401) endSession();
      throw error;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export function signOut() {
  endSession();
  // Sai na hora, mesmo que a API demore ou falhe.
  auth.post("/logout").catch(() => {});
}

api.interceptors.request.use(async (config) => {
  // Página recém-aberta: espera a sessão, para não levar um 401 à toa.
  if (!accessToken && hasSession()) await refreshSession().catch(() => {});
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const request = error.config as
    | (InternalAxiosRequestConfig & { retried?: boolean })
    | undefined;
  const canRetry = request && !request.retried && hasSession();
  if (error.response?.status !== 401 || !canRetry) throw error;

  request.retried = true;
  await refreshSession();
  return api(request);
});

export default api;
