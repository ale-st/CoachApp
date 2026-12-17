import { apiRequest } from "./api";
import type { AuthResponse, Usuario } from "@/types/api";

export async function login(payload: {
  email: string;
  senha: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function register(payload: {
  nome: string;
  email: string;
  senha: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getMe(): Promise<Usuario> {
  return apiRequest<Usuario>("/api/auth/me");
}
