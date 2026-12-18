import { apiRequest } from "./api";
import type { AuthResponse, Usuario } from "../types/api";

export interface SelectedImageFile {
  uri: string;
  name?: string;
  mimeType?: string;
}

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

export async function updateProfile(input: {
  nome?: string;
  email?: string;
  senha?: string;
  foto_perfil?: string | null;
  fotoFile?: SelectedImageFile | null;
}): Promise<Usuario> {
  if (input.fotoFile) {
    const form = new FormData();
    if (input.nome !== undefined) form.append("nome", input.nome);
    if (input.email !== undefined) form.append("email", input.email);
    if (input.senha !== undefined && input.senha !== "") {
      form.append("senha", input.senha);
    }
    form.append("foto_perfil", {
      uri: input.fotoFile.uri,
      name: input.fotoFile.name ?? `perfil-${Date.now()}.jpg`,
      type: input.fotoFile.mimeType ?? "image/jpeg",
    } as unknown as Blob);

    return apiRequest<Usuario>("/api/auth/me", {
      method: "PUT",
      body: form,
    });
  }

  return apiRequest<Usuario>("/api/auth/me", {
    method: "PUT",
    body: JSON.stringify({
      ...(input.nome !== undefined ? { nome: input.nome } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.senha !== undefined && input.senha !== ""
        ? { senha: input.senha }
        : {}),
      ...(input.foto_perfil !== undefined
        ? { foto_perfil: input.foto_perfil }
        : {}),
    }),
  });
}
