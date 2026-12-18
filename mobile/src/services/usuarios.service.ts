import { apiRequest } from "./api";
import type { Usuario } from "../types/api";

export async function listUsuarios(): Promise<Usuario[]> {
  return apiRequest<Usuario[]>("/api/usuarios");
}

export async function getUsuarioById(id: string): Promise<Usuario> {
  return apiRequest<Usuario>(`/api/usuarios/${id}`);
}

export async function createUsuario(payload: {
  nome: string;
  email: string;
  senha: string;
  admin?: boolean;
  foto_perfil?: string | null;
}): Promise<Usuario> {
  return apiRequest<Usuario>("/api/usuarios", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateUsuario(
  id: string,
  payload: {
    nome?: string;
    email?: string;
    senha?: string;
    admin?: boolean;
    foto_perfil?: string | null;
  }
): Promise<Usuario> {
  return apiRequest<Usuario>(`/api/usuarios/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function removeUsuario(id: string): Promise<void> {
  return apiRequest<void>(`/api/usuarios/${id}`, {
    method: "DELETE",
  });
}
