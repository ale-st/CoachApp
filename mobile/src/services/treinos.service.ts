import { apiRequest } from "./api";
import type {
  Execucao,
  SerieExecucao,
  TipoSerie,
  TreinoDetalhe,
  TreinoEstatisticas,
  TreinoListItem,
  TreinoResumo,
} from "../types/api";

export async function listTreinos(): Promise<TreinoListItem[]> {
  return apiRequest<TreinoListItem[]>("/api/treinos");
}

export async function getTreinoById(id: string): Promise<TreinoDetalhe> {
  return apiRequest<TreinoDetalhe>(`/api/treinos/${id}`);
}

export async function createTreino(payload: {
  rotina_id?: string | null;
  anotacoes?: string | null;
  iniciado_em?: string;
  concluido_em?: string;
  concluido?: boolean;
  preencher_da_rotina?: boolean;
}): Promise<TreinoDetalhe> {
  return apiRequest<TreinoDetalhe>("/api/treinos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTreino(
  id: string,
  payload: {
    iniciado_em?: string;
    concluido_em?: string;
    concluido?: boolean;
    anotacoes?: string | null;
  }
): Promise<TreinoDetalhe> {
  return apiRequest<TreinoDetalhe>(`/api/treinos/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function removeTreino(id: string): Promise<void> {
  return apiRequest<void>(`/api/treinos/${id}`, {
    method: "DELETE",
  });
}

export async function getTreinoResumo(id: string): Promise<TreinoResumo> {
  return apiRequest<TreinoResumo>(`/api/treinos/${id}/resumo`);
}

export async function getTreinoEstatisticas(): Promise<TreinoEstatisticas> {
  return apiRequest<TreinoEstatisticas>("/api/treinos/estatisticas");
}

export async function createExecucao(payload: {
  treino_id: string;
  exercicio_id: string;
  ordem?: number;
  anotacoes?: string | null;
  series?: Array<{
    numero_serie?: number;
    peso_utilizado?: number | null;
    repeticoes_realizadas?: number | null;
    concluida?: boolean;
    tipo?: TipoSerie;
  }>;
}): Promise<Execucao> {
  return apiRequest<Execucao>("/api/execucoes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateExecucao(
  id: string,
  payload: {
    ordem?: number | null;
    anotacoes?: string | null;
  }
): Promise<Execucao> {
  return apiRequest<Execucao>(`/api/execucoes/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function removeExecucao(id: string): Promise<void> {
  return apiRequest<void>(`/api/execucoes/${id}`, {
    method: "DELETE",
  });
}

export async function addSerie(
  execucaoId: string,
  payload: {
    numero_serie?: number;
    peso_utilizado: number | null;
    repeticoes_realizadas: number | null;
    concluida?: boolean;
    tipo?: TipoSerie;
  }
): Promise<SerieExecucao> {
  return apiRequest<SerieExecucao>(`/api/execucoes/${execucaoId}/series`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateSerie(
  serieId: string,
  payload: {
    numero_serie?: number;
    peso_utilizado?: number | null;
    repeticoes_realizadas?: number | null;
    concluida?: boolean;
    tipo?: TipoSerie;
  }
): Promise<SerieExecucao> {
  return apiRequest<SerieExecucao>(`/api/series/${serieId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function removeSerie(serieId: string): Promise<void> {
  return apiRequest<void>(`/api/series/${serieId}`, {
    method: "DELETE",
  });
}
