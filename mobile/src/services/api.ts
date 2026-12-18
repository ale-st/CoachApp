import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ApiErrorResponse, Usuario } from "../types/api";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || "https://coachappb.vercel.app"
).replace(/\/$/, "");

const TOKEN_STORAGE_KEY = "coachapp_token";
const USER_STORAGE_KEY = "coachapp_user_cache";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function isNetworkError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return err.status === 0 || err.code === "NETWORK_ERROR";
  }
  if (err instanceof TypeError) {
    return true;
  }
  return false;
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_STORAGE_KEY);
}

export async function setToken(token: string): Promise<void> {
  await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export async function clearToken(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
}

export async function getCachedUser(): Promise<Usuario | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Usuario) : null;
  } catch {
    return null;
  }
}

export async function setCachedUser(usuario: Usuario): Promise<void> {
  await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(usuario));
}

export async function clearCachedUser(): Promise<void> {
  await AsyncStorage.removeItem(USER_STORAGE_KEY);
}

export function getAssetUrl(
  path: string | null,
  cacheBust?: number
): string | null {
  if (!path) return null;
  const full = path.startsWith("http") || path.startsWith("data:")
    ? path
    : `${API_BASE_URL}${path}`;
  if (cacheBust !== undefined && !full.startsWith("data:")) {
    const sep = full.includes("?") ? "&" : "?";
    return `${full}${sep}t=${cacheBust}`;
  }
  return full;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken();
  const headers = new Headers(options.headers);

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: options.signal ?? controller.signal,
    });
  } catch (err) {
    clearTimeout(timeout);
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Tempo limite excedido ao conectar com o servidor."
        : "Sem conexão com o servidor.";
    throw new ApiError(msg, 0, "NETWORK_ERROR");
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errBody = data as ApiErrorResponse | null;
    const message =
      errBody?.error?.message ?? `Erro na requisição (${response.status}).`;
    const code = errBody?.error?.code ?? "HTTP_ERROR";
    throw new ApiError(message, response.status, code);
  }

  return data as T;
}
