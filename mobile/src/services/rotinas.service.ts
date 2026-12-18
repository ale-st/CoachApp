import { apiRequest } from "./api";
import type { ModeloDeTreino, Rotina } from "../types/api";

export async function listRotinas(): Promise<Rotina[]> {
  return apiRequest<Rotina[]>("/api/rotinas");
}

export async function getRotinaById(id: string): Promise<Rotina> {
  return apiRequest<Rotina>(`/api/rotinas/${id}`);
}

export async function createRotina(payload: { nome: string }): Promise<Rotina> {
  return apiRequest<Rotina>("/api/rotinas", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateRotina(
  id: string,
  payload: { nome: string }
): Promise<Rotina> {
  return apiRequest<Rotina>(`/api/rotinas/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function removeRotina(id: string): Promise<void> {
  return apiRequest<void>(`/api/rotinas/${id}`, {
    method: "DELETE",
  });
}

export async function createModelo(payload: {
  rotina_id: string;
  exercicio_id: string;
  series_objetivo: number;
  repeticoes_objetivo: number;
  carga_objetivo?: number | null;
  ordem?: number;
}): Promise<ModeloDeTreino> {
  return apiRequest<ModeloDeTreino>("/api/modelos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateModelo(
  id: string,
  payload: {
    exercicio_id?: string;
    series_objetivo?: number;
    repeticoes_objetivo?: number;
    carga_objetivo?: number | null;
    ordem?: number;
  }
): Promise<ModeloDeTreino> {
  return apiRequest<ModeloDeTreino>(`/api/modelos/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function removeModelo(id: string): Promise<void> {
  return apiRequest<void>(`/api/modelos/${id}`, {
    method: "DELETE",
  });
}
