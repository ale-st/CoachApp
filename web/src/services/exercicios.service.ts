import { apiRequest } from "./api";
import type { Exercicio, ExercicioExterno, GrupoMuscular } from "@/types/api";

export interface ExercicioInput {
  nome: string;
  descricao?: string | null;
  grupo_muscular_id?: number | null;
  cardio?: boolean;
  equipamento?: string | null;
  musculos_secundarios_ids?: number[];
  imagem?: File | null;
  imagem_externa_url?: string | null;
}

function buildExercicioFormData(input: ExercicioInput): FormData {
  const form = new FormData();
  form.append("nome", input.nome);
  form.append("descricao", input.descricao ?? "");
  form.append(
    "grupo_muscular_id",
    input.grupo_muscular_id !== undefined && input.grupo_muscular_id !== null
      ? String(input.grupo_muscular_id)
      : ""
  );
  form.append("cardio", String(Boolean(input.cardio)));
  form.append("equipamento", input.equipamento ?? "");
  form.append(
    "musculos_secundarios_ids",
    JSON.stringify(input.musculos_secundarios_ids ?? [])
  );
  if (input.imagem) {
    form.append("imagem", input.imagem);
  } else if (input.imagem_externa_url) {
    form.append("imagem_externa_url", input.imagem_externa_url);
  }
  return form;
}

export async function listGruposMusculares(): Promise<GrupoMuscular[]> {
  return apiRequest<GrupoMuscular[]>("/api/grupos-musculares");
}

export async function searchExerciciosExternos(
  search: string,
  limit = 9
): Promise<ExercicioExterno[]> {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  params.set("limit", String(limit));
  return apiRequest<ExercicioExterno[]>(
    `/api/exercicios/externos?${params.toString()}`
  );
}

export async function listExercicios(filters?: {
  search?: string;
  grupo_muscular_id?: number | "";
}): Promise<Exercicio[]> {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) {
    params.set("search", filters.search.trim());
  }
  if (
    filters?.grupo_muscular_id !== undefined &&
    filters.grupo_muscular_id !== ""
  ) {
    params.set("grupo_muscular_id", String(filters.grupo_muscular_id));
  }
  const qs = params.toString();
  return apiRequest<Exercicio[]>(`/api/exercicios${qs ? `?${qs}` : ""}`);
}

export async function getExercicioById(id: string): Promise<Exercicio> {
  return apiRequest<Exercicio>(`/api/exercicios/${id}`);
}

export async function createExercicio(
  input: ExercicioInput
): Promise<Exercicio> {
  if (input.imagem) {
    return apiRequest<Exercicio>("/api/exercicios", {
      method: "POST",
      body: buildExercicioFormData(input),
    });
  }
  return apiRequest<Exercicio>("/api/exercicios", {
    method: "POST",
    body: JSON.stringify({
      nome: input.nome,
      descricao: input.descricao ?? null,
      grupo_muscular_id: input.grupo_muscular_id ?? null,
      cardio: Boolean(input.cardio),
      equipamento: input.equipamento ?? null,
      musculos_secundarios_ids: input.musculos_secundarios_ids ?? [],
      ...(input.imagem_externa_url
        ? { imagem_externa_url: input.imagem_externa_url }
        : {}),
    }),
  });
}

export async function updateExercicio(
  id: string,
  input: ExercicioInput
): Promise<Exercicio> {
  if (input.imagem) {
    return apiRequest<Exercicio>(`/api/exercicios/${id}`, {
      method: "PUT",
      body: buildExercicioFormData(input),
    });
  }
  return apiRequest<Exercicio>(`/api/exercicios/${id}`, {
    method: "PUT",
    body: JSON.stringify({
      nome: input.nome,
      descricao: input.descricao ?? null,
      grupo_muscular_id: input.grupo_muscular_id ?? null,
      cardio: Boolean(input.cardio),
      equipamento: input.equipamento ?? null,
      musculos_secundarios_ids: input.musculos_secundarios_ids ?? [],
      ...(input.imagem_externa_url
        ? { imagem_externa_url: input.imagem_externa_url }
        : {}),
    }),
  });
}

export async function removeExercicio(id: string): Promise<void> {
  return apiRequest<void>(`/api/exercicios/${id}`, {
    method: "DELETE",
  });
}

export async function uploadExercicioImage(
  id: string,
  file: File
): Promise<Exercicio> {
  const form = new FormData();
  form.append("imagem", file);
  return apiRequest<Exercicio>(`/api/exercicios/${id}/imagem`, {
    method: "POST",
    body: form,
  });
}

export async function removeExercicioImage(id: string): Promise<void> {
  return apiRequest<void>(`/api/exercicios/${id}/imagem`, {
    method: "DELETE",
  });
}
