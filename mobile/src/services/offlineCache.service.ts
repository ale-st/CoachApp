import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  Execucao,
  Exercicio,
  GrupoMuscular,
  OfflineWorkoutDraft,
  Rotina,
  SerieExecucao,
  TreinoDetalhe,
  TreinoEstatisticas,
  TreinoListItem,
  TreinoResumo,
} from "../types/api";

export const SYNC_DRAFT_PREFIX = "coachapp_workout_sync_";

const keys = {
  exercicios: "coachapp_cache_exercicios",
  grupos: "coachapp_cache_grupos",
  rotinas: (userId: string) => `coachapp_cache_rotinas_${userId}`,
  treinos: (userId: string) => `coachapp_cache_treinos_${userId}`,
  stats: (userId: string) => `coachapp_cache_stats_${userId}`,
  treinoDetail: (treinoId: string) => `coachapp_cache_treino_${treinoId}`,
  offlineWorkouts: (userId: string) => `coachapp_offline_workouts_${userId}`,
  syncDraft: (treinoId: string) => `${SYNC_DRAFT_PREFIX}${treinoId}`,
};

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage error
  }
}

export async function cacheExercicios(data: Exercicio[]): Promise<void> {
  await writeJson(keys.exercicios, data);
}

export async function getCachedExercicios(): Promise<Exercicio[]> {
  return (await readJson<Exercicio[]>(keys.exercicios)) ?? [];
}

export async function cacheGruposMusculares(
  data: GrupoMuscular[]
): Promise<void> {
  await writeJson(keys.grupos, data);
}

export async function getCachedGruposMusculares(): Promise<GrupoMuscular[]> {
  return (await readJson<GrupoMuscular[]>(keys.grupos)) ?? [];
}

export async function cacheRotinas(
  userId: string,
  data: Rotina[]
): Promise<void> {
  await writeJson(keys.rotinas(userId), data);
}

export async function getCachedRotinas(userId: string): Promise<Rotina[]> {
  return (await readJson<Rotina[]>(keys.rotinas(userId))) ?? [];
}

export async function cacheTreinos(
  userId: string,
  data: TreinoListItem[]
): Promise<void> {
  await writeJson(keys.treinos(userId), data);
}

export async function getCachedTreinos(
  userId: string
): Promise<TreinoListItem[]> {
  return (await readJson<TreinoListItem[]>(keys.treinos(userId))) ?? [];
}

export async function cacheEstatisticas(
  userId: string,
  data: TreinoEstatisticas
): Promise<void> {
  await writeJson(keys.stats(userId), data);
}

export async function getCachedEstatisticas(
  userId: string
): Promise<TreinoEstatisticas | null> {
  return readJson<TreinoEstatisticas>(keys.stats(userId));
}

export async function cacheTreinoDetail(
  treino: TreinoDetalhe
): Promise<void> {
  await writeJson(keys.treinoDetail(treino.id), treino);
}

export async function getCachedTreinoDetail(
  treinoId: string
): Promise<TreinoDetalhe | null> {
  return readJson<TreinoDetalhe>(keys.treinoDetail(treinoId));
}

export async function getOfflineWorkouts(
  userId: string
): Promise<TreinoDetalhe[]> {
  return (await readJson<TreinoDetalhe[]>(keys.offlineWorkouts(userId))) ?? [];
}

export async function getOfflineWorkoutById(
  userId: string,
  treinoId: string
): Promise<TreinoDetalhe | null> {
  const list = await getOfflineWorkouts(userId);
  return list.find((t) => t.id === treinoId) ?? null;
}

export async function saveOfflineWorkout(
  userId: string,
  treino: TreinoDetalhe
): Promise<void> {
  const list = await getOfflineWorkouts(userId);
  const idx = list.findIndex((t) => t.id === treino.id);
  if (idx >= 0) {
    list[idx] = treino;
  } else {
    list.unshift(treino);
  }
  await writeJson(keys.offlineWorkouts(userId), list);
}

export async function removeOfflineWorkout(
  userId: string,
  treinoId: string
): Promise<void> {
  const list = await getOfflineWorkouts(userId);
  const filtered = list.filter((t) => t.id !== treinoId);
  await writeJson(keys.offlineWorkouts(userId), filtered);
}

export function isOfflineTreinoId(treinoId: string): boolean {
  return treinoId.startsWith("offline-");
}

export async function buildLocalOfflineWorkout(
  userId: string,
  rotina?: Rotina | null,
  anotacoes?: string | null
): Promise<TreinoDetalhe> {
  const nowIso = new Date().toISOString();
  const treinoId = `offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const execucoes: Execucao[] = (rotina?.itens ?? []).map((item, idx) => {
    const execId = `offline-exec-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    const series: SerieExecucao[] = Array.from(
      { length: Math.max(1, item.series_objetivo) },
      (_, sIdx) => ({
        id: `offline-serie-${Date.now()}-${idx}-${sIdx}-${Math.random().toString(36).slice(2, 6)}`,
        execucao_id: execId,
        numero_serie: sIdx + 1,
        peso_utilizado: item.carga_objetivo ?? 0,
        repeticoes_realizadas: item.repeticoes_objetivo,
        concluida: false,
        tipo: "normal",
      })
    );

    return {
      id: execId,
      treino_id: treinoId,
      exercicio_id: item.exercicio_id,
      exercicio_nome: item.exercicio_nome,
      grupo_muscular_principal: item.grupo_muscular_principal,
      ordem: item.ordem,
      anotacoes: null,
      series,
      series_anteriores: [],
    };
  });

  const treino: TreinoDetalhe = {
    id: treinoId,
    usuario_id: userId,
    rotina_id: rotina?.id ?? null,
    rotina_nome: rotina?.nome ?? null,
    iniciado_em: nowIso,
    concluido_em: null,
    concluido: false,
    anotacoes: anotacoes ?? null,
    execucoes,
  };

  await saveOfflineWorkout(userId, treino);
  return treino;
}

export function offlineWorkoutToListItem(t: TreinoDetalhe): TreinoListItem {
  let totalExercicios = 0;
  let totalSeries = 0;
  let volume = 0;
  for (const ex of t.execucoes) {
    const completed = ex.series.filter((s) => Boolean(s.concluida));
    if (completed.length > 0) {
      totalExercicios += 1;
    }
    for (const s of completed) {
      totalSeries += 1;
      volume += (s.peso_utilizado ?? 0) * (s.repeticoes_realizadas ?? 0);
    }
  }
  return {
    id: t.id,
    usuario_id: t.usuario_id,
    rotina_id: t.rotina_id,
    rotina_nome: t.rotina_nome,
    iniciado_em: t.iniciado_em,
    concluido_em: t.concluido_em,
    concluido: t.concluido,
    anotacoes: t.anotacoes,
    total_exercicios: totalExercicios,
    total_series: totalSeries,
    volume_total_kg: volume,
    isOfflinePending: true,
  };
}

export function computeLocalResumo(treino: TreinoDetalhe): TreinoResumo {
  let totalSeries = 0;
  let totalReps = 0;
  let volumeTotal = 0;
  const grupoMap = new Map<string, number>();

  const porExercicio: TreinoResumo["por_exercicio"] = [];

  for (const ex of treino.execucoes) {
    const completedSeries = ex.series.filter((s) => Boolean(s.concluida));
    if (completedSeries.length === 0) continue;

    const grupo = ex.grupo_muscular_principal ?? "Sem grupo";
    let exSeries = 0;
    let exReps = 0;
    let exVolume = 0;
    let maiorCarga = 0;
    let melhor1RM = 0;

    for (const s of completedSeries) {
      const peso = s.peso_utilizado ?? 0;
      const reps = s.repeticoes_realizadas ?? 0;
      exSeries += 1;
      exReps += reps;
      exVolume += peso * reps;
      if (peso > maiorCarga) maiorCarga = peso;
      if (peso > 0 && reps > 0) {
        const est =
          reps === 1
            ? peso
            : Math.round(peso * (1 + reps / 30) * 100) / 100;
        if (est > melhor1RM) melhor1RM = est;
      }
    }

    totalSeries += exSeries;
    totalReps += exReps;
    volumeTotal += exVolume;
    grupoMap.set(grupo, (grupoMap.get(grupo) ?? 0) + exVolume);

    porExercicio.push({
      exercicio_id: ex.exercicio_id,
      exercicio_nome: ex.exercicio_nome,
      grupo_muscular: grupo,
      total_series: exSeries,
      total_repeticoes: exReps,
      volume_kg: exVolume,
      maior_carga_kg: maiorCarga,
      melhor_1rm_estimado_kg: melhor1RM,
    });
  }

  const porGrupo = Array.from(grupoMap.entries())
    .map(([grupo_muscular, volume_kg]) => ({
      grupo_muscular,
      volume_kg,
      percentual_volume:
        volumeTotal > 0
          ? Math.round((volume_kg / volumeTotal) * 10000) / 100
          : 0,
    }))
    .sort((a, b) => b.volume_kg - a.volume_kg);

  let duracaoMin: number | null = null;
  if (treino.iniciado_em && treino.concluido_em) {
    const start = new Date(treino.iniciado_em).getTime();
    const end = new Date(treino.concluido_em).getTime();
    if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
      duracaoMin = Math.round(((end - start) / 60000) * 100) / 100;
    }
  }

  return {
    treino_id: treino.id,
    rotina_nome: treino.rotina_nome ?? "Treino Livre",
    duracao_minutos: duracaoMin,
    concluido: treino.concluido,
    total_exercicios: porExercicio.length,
    total_series: totalSeries,
    total_repeticoes: totalReps,
    volume_total_kg: volumeTotal,
    por_exercicio: porExercicio,
    por_grupo_muscular: porGrupo,
  };
}

export async function readWorkoutDraft(
  treinoId: string
): Promise<OfflineWorkoutDraft> {
  const parsed = await readJson<Partial<OfflineWorkoutDraft>>(
    keys.syncDraft(treinoId)
  );
  return {
    seriesUpdates: parsed?.seriesUpdates ?? {},
    execucaoNotas: parsed?.execucaoNotas ?? {},
    anotacoes: parsed?.anotacoes,
    concluidoUpdate: parsed?.concluidoUpdate,
  };
}

export async function writeWorkoutDraft(
  treinoId: string,
  draft: OfflineWorkoutDraft
): Promise<void> {
  const hasSeries = Object.keys(draft.seriesUpdates).length > 0;
  const hasExecNotas = Object.keys(draft.execucaoNotas).length > 0;
  const hasNotas = draft.anotacoes !== undefined;
  const hasConcluido = draft.concluidoUpdate !== undefined;

  if (!hasSeries && !hasExecNotas && !hasNotas && !hasConcluido) {
    await AsyncStorage.removeItem(keys.syncDraft(treinoId));
  } else {
    await writeJson(keys.syncDraft(treinoId), draft);
  }
}

export async function countPendingOfflineItems(
  userId: string
): Promise<number> {
  const offlineWorkouts = await getOfflineWorkouts(userId);
  let count = offlineWorkouts.length;

  const allKeys = await AsyncStorage.getAllKeys();
  const draftKeys = allKeys.filter((k) => k.startsWith(SYNC_DRAFT_PREFIX));
  for (const k of draftKeys) {
    const raw = await AsyncStorage.getItem(k);
    if (!raw) continue;
    try {
      const d = JSON.parse(raw) as Partial<OfflineWorkoutDraft>;
      count += Object.keys(d.seriesUpdates ?? {}).length;
      count += Object.keys(d.execucaoNotas ?? {}).length;
      if (d.anotacoes !== undefined) count += 1;
      if (d.concluidoUpdate !== undefined) count += 1;
    } catch {
      // Ignore
    }
  }
  return count;
}

export async function findLocalActiveWorkout(
  userId: string
): Promise<{ id: string; rotina_nome: string | null } | null> {
  const offlineWorkouts = await getOfflineWorkouts(userId);
  const offlineActive = offlineWorkouts.find((w) => !w.concluido);
  if (offlineActive) {
    return {
      id: offlineActive.id,
      rotina_nome: offlineActive.rotina_nome,
    };
  }

  const cachedTreinos = await getCachedTreinos(userId);
  for (const t of cachedTreinos) {
    if (t.concluido) continue;
    const draft = await readWorkoutDraft(t.id);
    if (draft.concluidoUpdate?.concluido) continue;
    return {
      id: t.id,
      rotina_nome: t.rotina_nome,
    };
  }

  return null;
}
