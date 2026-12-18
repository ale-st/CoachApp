import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ApiErrorResponse, Usuario } from "../types/api";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || "https://coachapp-88r4.onrender.com"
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

function toPlainHeaders(raw?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  if (raw instanceof Headers) {
    raw.forEach((value, key) => {
      out[key] = value;
    });
    return out;
  }
  if (Array.isArray(raw)) {
    for (const [key, value] of raw) {
      out[key] = value;
    }
    return out;
  }
  for (const [key, value] of Object.entries(raw)) {
    if (value !== undefined) {
      out[key] = String(value);
    }
  }
  return out;
}

function parseResponseBody(status: number, text: string): unknown {
  if (status === 204 || !text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function uploadFormDataWithXhr<T>(
  url: string,
  method: string,
  body: FormData,
  headers: Record<string, string>,
  timeoutMs = 45000
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.timeout = timeoutMs;

    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === "content-type") continue;
      xhr.setRequestHeader(key, value);
    }

    xhr.onload = () => {
      if (xhr.status === 204) {
        resolve(undefined as T);
        return;
      }
      const data = parseResponseBody(xhr.status, xhr.responseText ?? "");
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data as T);
        return;
      }
      const errBody = data as ApiErrorResponse | null;
      const message =
        errBody?.error?.message ?? `Erro na requisição (${xhr.status}).`;
      const code = errBody?.error?.code ?? "HTTP_ERROR";
      reject(new ApiError(message, xhr.status, code));
    };

    xhr.ontimeout = () => {
      reject(
        new ApiError(
          "Tempo limite excedido ao conectar com o servidor.",
          0,
          "NETWORK_ERROR"
        )
      );
    };

    xhr.onerror = () => {
      reject(new ApiError("Sem conexão com o servidor.", 0, "NETWORK_ERROR"));
    };

    xhr.send(body);
  });
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken();
  const headers = toPlainHeaders(options.headers);

  if (!Object.keys(headers).some((k) => k.toLowerCase() === "accept")) {
    headers.Accept = "application/json";
  }
  if (
    token &&
    !Object.keys(headers).some((k) => k.toLowerCase() === "authorization")
  ) {
    headers.Authorization = `Bearer ${token}`;
  }

  const isFormData = options.body instanceof FormData;
  const url = `${API_BASE_URL}${path}`;

  if (isFormData) {
    return uploadFormDataWithXhr<T>(
      url,
      options.method ?? "POST",
      options.body as FormData,
      headers,
      45000
    );
  }

  if (
    options.body !== undefined &&
    !Object.keys(headers).some((k) => k.toLowerCase() === "content-type")
  ) {
    headers["Content-Type"] = "application/json";
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  let response: Response;
  try {
    response = await fetch(url, {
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
  const data = parseResponseBody(response.status, text);

  if (!response.ok) {
    const errBody = data as ApiErrorResponse | null;
    const message =
      errBody?.error?.message ?? `Erro na requisição (${response.status}).`;
    const code = errBody?.error?.code ?? "HTTP_ERROR";
    throw new ApiError(message, response.status, code);
  }

  return data as T;
}
