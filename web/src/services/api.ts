import type { ApiErrorResponse } from "@/types/api";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL ??
  (import.meta.env.PROD ? "" : "http://localhost:3000");

const TOKEN_STORAGE_KEY = "coachapp_token";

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

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function getAssetUrl(
  path: string | null,
  cacheBust?: number
): string | null {
  if (!path) return null;
  const full = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
  if (cacheBust !== undefined) {
    const sep = full.includes("?") ? "&" : "?";
    return `${full}${sep}t=${cacheBust}`;
  }
  return full;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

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
