import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { ApiError } from "./api";
import * as treinosService from "./treinos.service";
import {
  SYNC_DRAFT_PREFIX,
  countPendingOfflineItems,
  getOfflineWorkouts,
  readWorkoutDraft,
  removeOfflineWorkout,
  writeWorkoutDraft,
} from "./offlineCache.service";

export interface SyncReport {
  syncedWorkouts: number;
  syncedEdits: number;
  remainingPending: number;
}

let syncInFlight: Promise<SyncReport> | null = null;

export async function syncAllPendingOfflineData(
  userId: string
): Promise<SyncReport> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async (): Promise<SyncReport> => {
    const net = await NetInfo.fetch();
    const connected = Boolean(
      net.isConnected && net.isInternetReachable !== false
    );
    if (!connected) {
      const remaining = await countPendingOfflineItems(userId);
      return { syncedWorkouts: 0, syncedEdits: 0, remainingPending: remaining };
    }

    let syncedWorkouts = 0;
    let syncedEdits = 0;

    // 1. Upload de treinos criados offline
    const offlineList = await getOfflineWorkouts(userId);
    for (const offTreino of offlineList) {
      try {
        const created = await treinosService.createTreino({
          rotina_id: offTreino.rotina_id,
          iniciado_em: offTreino.iniciado_em ?? undefined,
          anotacoes: offTreino.anotacoes,
          concluido: false,
          preencher_da_rotina: false,
        });

        for (const exec of offTreino.execucoes) {
          await treinosService.createExecucao({
            treino_id: created.id,
            exercicio_id: exec.exercicio_id,
            ordem: exec.ordem ?? undefined,
            anotacoes: exec.anotacoes,
            series: exec.series.map((s) => ({
              numero_serie: s.numero_serie,
              peso_utilizado: s.peso_utilizado,
              repeticoes_realizadas: s.repeticoes_realizadas,
              concluida: s.concluida,
              tipo: s.tipo,
            })),
          });
        }

        if (offTreino.concluido) {
          await treinosService.updateTreino(created.id, {
            concluido: true,
            concluido_em: offTreino.concluido_em ?? new Date().toISOString(),
            anotacoes: offTreino.anotacoes,
          });
        }

        await removeOfflineWorkout(userId, offTreino.id);
        syncedWorkouts += 1;
      } catch {
        // Mantém na fila offline para tentar novamente depois
      }
    }

    // 2. Upload de edições pendentes em treinos já existentes no servidor
    const allKeys = await AsyncStorage.getAllKeys();
    const draftKeys = allKeys.filter((k) => k.startsWith(SYNC_DRAFT_PREFIX));

    for (const fullKey of draftKeys) {
      const treinoId = fullKey.slice(SYNC_DRAFT_PREFIX.length);
      const draft = await readWorkoutDraft(treinoId);

      for (const serieId of Object.keys(draft.seriesUpdates)) {
        if (serieId.startsWith("temp-")) continue;
        const entry = draft.seriesUpdates[serieId];
        try {
          await treinosService.updateSerie(serieId, {
            peso_utilizado: entry.peso_utilizado,
            repeticoes_realizadas: entry.repeticoes_realizadas,
            concluida: entry.concluida,
            tipo: entry.tipo,
          });
          delete draft.seriesUpdates[serieId];
          syncedEdits += 1;
        } catch (err) {
          if (
            err instanceof ApiError &&
            err.status === 409 &&
            err.code === "TREINO_CONCLUIDO"
          ) {
            delete draft.seriesUpdates[serieId];
          }
          // Mantém pendente para outros erros
        }
      }

      for (const execId of Object.keys(draft.execucaoNotas)) {
        const entry = draft.execucaoNotas[execId];
        try {
          await treinosService.updateExecucao(execId, {
            anotacoes: entry.value,
          });
          delete draft.execucaoNotas[execId];
          syncedEdits += 1;
        } catch (err) {
          if (
            err instanceof ApiError &&
            err.status === 409 &&
            err.code === "TREINO_CONCLUIDO"
          ) {
            delete draft.execucaoNotas[execId];
          }
          // Mantém pendente para outros erros
        }
      }

      if (draft.anotacoes || draft.concluidoUpdate) {
        try {
          await treinosService.updateTreino(treinoId, {
            ...(draft.anotacoes ? { anotacoes: draft.anotacoes.value } : {}),
            ...(draft.concluidoUpdate
              ? {
                  concluido: draft.concluidoUpdate.concluido,
                  concluido_em: draft.concluidoUpdate.concluido_em,
                }
              : {}),
          });
          delete draft.anotacoes;
          delete draft.concluidoUpdate;
          syncedEdits += 1;
        } catch (err) {
          if (
            err instanceof ApiError &&
            err.status === 409 &&
            err.code === "TREINO_CONCLUIDO"
          ) {
            delete draft.anotacoes;
            delete draft.concluidoUpdate;
          }
          // Mantém pendente para outros erros
        }
      }

      await writeWorkoutDraft(treinoId, draft);
    }

    const remainingPending = await countPendingOfflineItems(userId);
    return { syncedWorkouts, syncedEdits, remainingPending };
  })().finally(() => {
    syncInFlight = null;
  });

  return syncInFlight;
}
