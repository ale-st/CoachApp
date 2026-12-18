export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  admin: boolean;
  foto_perfil: string | null;
}

export interface AuthResponse {
  token: string;
  usuario: Usuario;
}

export interface GrupoMuscular {
  id: number;
  nome: string;
}

export interface Exercicio {
  id: string;
  nome: string;
  descricao: string | null;
  grupo_muscular_id: number | null;
  grupo_muscular_principal: string | null;
  cardio: boolean;
  equipamento: string | null;
  tem_imagem: boolean;
  imagem_url: string | null;
  grupos_musculares_secundarios: GrupoMuscular[];
}

export interface ExercicioExterno {
  id: string;
  nome: string;
  equipamento: string | null;
  musculos_principais: string[];
  imagens: string[];
}

export interface ModeloDeTreino {
  id: string;
  rotina_id: string;
  rotina_nome?: string;
  exercicio_id: string;
  exercicio_nome: string;
  grupo_muscular_principal: string | null;
  series_objetivo: number;
  repeticoes_objetivo: number;
  carga_objetivo: number | null;
  ordem: number;
}

export interface Rotina {
  id: string;
  nome: string;
  usuario_id: string;
  criado_em: string;
  total_exercicios: number;
  itens: ModeloDeTreino[];
}

export type TipoSerie = "normal" | "warmup" | "drop" | "failure";

export interface SerieExecucao {
  id: string;
  execucao_id: string;
  numero_serie: number;
  peso_utilizado: number | null;
  repeticoes_realizadas: number | null;
  concluida: boolean;
  tipo: TipoSerie;
}

export interface SerieAnterior {
  numero_serie: number;
  peso_utilizado: number | null;
  repeticoes_realizadas: number | null;
}

export interface Execucao {
  id: string;
  treino_id: string;
  exercicio_id: string;
  exercicio_nome: string;
  grupo_muscular_principal: string | null;
  ordem: number | null;
  anotacoes: string | null;
  series: SerieExecucao[];
  series_anteriores?: SerieAnterior[];
}

export interface TreinoListItem {
  id: string;
  usuario_id: string;
  rotina_id: string | null;
  rotina_nome: string | null;
  iniciado_em: string | null;
  concluido_em: string | null;
  concluido: boolean;
  anotacoes: string | null;
  total_exercicios: number;
  total_series: number;
  volume_total_kg: number;
  isOfflinePending?: boolean;
}

export interface TreinoDetalhe {
  id: string;
  usuario_id: string;
  rotina_id: string | null;
  rotina_nome: string | null;
  iniciado_em: string | null;
  concluido_em: string | null;
  concluido: boolean;
  anotacoes: string | null;
  execucoes: Execucao[];
}

export interface TreinoResumo {
  treino_id: string;
  rotina_nome: string;
  duracao_minutos: number | null;
  concluido: boolean;
  total_exercicios: number;
  total_series: number;
  total_repeticoes: number;
  volume_total_kg: number;
  por_exercicio: Array<{
    exercicio_id: string;
    exercicio_nome: string;
    grupo_muscular: string;
    total_series: number;
    total_repeticoes: number;
    volume_kg: number;
    maior_carga_kg: number;
    melhor_1rm_estimado_kg: number;
  }>;
  por_grupo_muscular: Array<{
    grupo_muscular: string;
    volume_kg: number;
    percentual_volume: number;
  }>;
}

export interface TreinoEstatisticas {
  total_treinos: number;
  treinos_concluidos: number;
  volume_total_historico_kg: number;
  media_volume_por_treino_kg: number;
  duracao_media_minutos: number | null;
  distribuicao_grupos_musculares: Array<{
    grupo_muscular: string;
    total_series: number;
    volume_kg: number;
    percentual_volume: number;
  }>;
  recordes_pessoais: Array<{
    exercicio_id: string;
    exercicio_nome: string;
    maior_peso_kg: number;
    melhor_1rm_estimado_kg: number;
  }>;
  evolucao_recente: Array<{
    treino_id: string;
    data: string | null;
    rotina_nome: string;
    volume_total_kg: number;
    total_series: number;
  }>;
}

export interface PendingSerieUpdate {
  peso_utilizado: number;
  repeticoes_realizadas: number;
  concluida: boolean;
  tipo: TipoSerie;
  updatedAt: number;
}

export interface OfflineWorkoutDraft {
  seriesUpdates: Record<string, PendingSerieUpdate>;
  execucaoNotas: Record<string, { value: string | null; updatedAt: number }>;
  anotacoes?: { value: string | null; updatedAt: number };
  concluidoUpdate?: {
    concluido: boolean;
    concluido_em: string;
    updatedAt: number;
  };
}
