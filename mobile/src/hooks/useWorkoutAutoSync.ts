import NetInfo from "@react-native-community/netinfo";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, isNetworkError } from "../services/api";
import {
  isOfflineTreinoId,
  readWorkoutDraft,
  saveOfflineWorkout,
  writeWorkoutDraft,
} from "../services/offlineCache.service";
import * as treinosService from "../services/treinos.service";
import type { SerieExecucao, TipoSerie, TreinoDetalhe } from "../types/api";

export type WorkoutSyncState = "idle" | "saving" | "synced" | "offline" | "error";

export interface SerieDraftPayload {
  peso_utilizado: number;
  repeticoes_realizadas: number;
  concluida: boolean;
  tipo: TipoSerie;
}

export function useWorkoutAutoSync(
  treinoId: string | undefined,
  userId: string | undefined,
  onSyncCompleted?: () => void
) {
  const [syncState, setSyncState] = useState<WorkoutSyncState>("idle");
  const [lastError, setLastError] = useState<string | null>(null);

  const serieTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {}
  );
  const execNotasTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});
  const notasTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightCreatesRef = useRef<Record<string, Promise<string | null>>>({});
  const tempIdMapRef = useRef<Record<string, string>>({});
  const deletedTempIdsRef = useRef<Set<string>>(new Set());
  const inFlightCountRef = useRef(0);
  const onSyncCompletedRef = useRef(onSyncCompleted);
  onSyncCompletedRef.current = onSyncCompleted;

  const isOfflineWorkout = Boolean(treinoId && isOfflineTreinoId(treinoId));

  const recomputeStatus = useCallback(
    async (explicitError?: string | null) => {
      if (!treinoId) return;
      if (isOfflineTreinoId(treinoId)) {
        setSyncState("offline");
        setLastError(null);
        return;
      }

      const draft = await readWorkoutDraft(treinoId);
      const pending =
        Object.keys(draft.seriesUpdates).length +
        Object.keys(draft.execucaoNotas).length +
        (draft.anotacoes !== undefined ? 1 : 0) +
        (draft.concluidoUpdate !== undefined ? 1 : 0) +
        Object.keys(inFlightCreatesRef.current).length;

      if (explicitError) {
        setLastError(explicitError);
        setSyncState("error");
        return;
      }

      if (pending > 0 || inFlightCountRef.current > 0) {
        setLastError(null);
        setSyncState("saving");
      } else {
        setLastError(null);
        setSyncState((prev) => (prev === "idle" ? "idle" : "synced"));
      }
    },
    [treinoId]
  );

  const resolveSerieId = useCallback((id: string): string => {
    return tempIdMapRef.current[id] ?? id;
  }, []);

  const persistOfflineSnapshot = useCallback(
    async (treino: TreinoDetalhe) => {
      if (!userId) return;
      if (isOfflineTreinoId(treino.id)) {
        await saveOfflineWorkout(userId, treino);
        setSyncState("offline");
      }
    },
    [userId]
  );

  const syncSingleSerie = useCallback(
    async (rawSerieId: string): Promise<boolean> => {
      if (!treinoId || isOfflineTreinoId(treinoId)) return true;
      const serieId = resolveSerieId(rawSerieId);
      if (serieId.startsWith("temp-") || serieId.startsWith("offline-")) {
        return true;
      }

      const draft = await readWorkoutDraft(treinoId);
      const entry =
        draft.seriesUpdates[serieId] ?? draft.seriesUpdates[rawSerieId];
      if (!entry) {
        await recomputeStatus();
        return true;
      }

      const sentAt = entry.updatedAt;
      inFlightCountRef.current += 1;
      await recomputeStatus();

      try {
        await treinosService.updateSerie(serieId, {
          peso_utilizado: entry.peso_utilizado,
          repeticoes_realizadas: entry.repeticoes_realizadas,
          concluida: entry.concluida,
          tipo: entry.tipo,
        });

        const latestDraft = await readWorkoutDraft(treinoId);
        const latestEntry = latestDraft.seriesUpdates[serieId];
        if (latestEntry && latestEntry.updatedAt === sentAt) {
          delete latestDraft.seriesUpdates[serieId];
          await writeWorkoutDraft(treinoId, latestDraft);
        } else if (latestEntry) {
          if (serieTimersRef.current[serieId]) {
            clearTimeout(serieTimersRef.current[serieId]);
          }
          serieTimersRef.current[serieId] = setTimeout(() => {
            void syncSingleSerie(serieId);
          }, 400);
        }
        onSyncCompletedRef.current?.();
        return true;
      } catch (err) {
        if (isNetworkError(err)) {
          setSyncState("offline");
          setLastError("Sem internet · salvo localmente para upload posterior.");
        } else {
          const msg =
            err instanceof ApiError
              ? err.message
              : "Falha ao sincronizar série.";
          await recomputeStatus(msg);
        }
        return false;
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        const afterDraft = await readWorkoutDraft(treinoId);
        if (
          Object.keys(afterDraft.seriesUpdates).length === 0 &&
          inFlightCountRef.current === 0
        ) {
          await recomputeStatus();
        }
      }
    },
    [treinoId, resolveSerieId, recomputeStatus]
  );

  const syncExecucaoNotas = useCallback(
    async (execucaoId: string): Promise<boolean> => {
      if (!treinoId || isOfflineTreinoId(treinoId)) return true;
      if (execucaoId.startsWith("offline-")) return true;

      const draft = await readWorkoutDraft(treinoId);
      const entry = draft.execucaoNotas[execucaoId];
      if (!entry) {
        await recomputeStatus();
        return true;
      }

      const sentAt = entry.updatedAt;
      inFlightCountRef.current += 1;
      await recomputeStatus();

      try {
        await treinosService.updateExecucao(execucaoId, {
          anotacoes: entry.value,
        });
        const latestDraft = await readWorkoutDraft(treinoId);
        const latest = latestDraft.execucaoNotas[execucaoId];
        if (latest && latest.updatedAt === sentAt) {
          delete latestDraft.execucaoNotas[execucaoId];
          await writeWorkoutDraft(treinoId, latestDraft);
        }
        onSyncCompletedRef.current?.();
        return true;
      } catch (err) {
        if (isNetworkError(err)) {
          setSyncState("offline");
        } else {
          await recomputeStatus(
            err instanceof ApiError
              ? err.message
              : "Falha ao sincronizar notas do exercício."
          );
        }
        return false;
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        await recomputeStatus();
      }
    },
    [treinoId, recomputeStatus]
  );

  const syncAnotacoes = useCallback(async (): Promise<boolean> => {
    if (!treinoId || isOfflineTreinoId(treinoId)) return true;
    const draft = await readWorkoutDraft(treinoId);
    if (!draft.anotacoes && !draft.concluidoUpdate) {
      await recomputeStatus();
      return true;
    }

    const sentNotasAt = draft.anotacoes?.updatedAt;
    const sentConcluidoAt = draft.concluidoUpdate?.updatedAt;
    inFlightCountRef.current += 1;
    await recomputeStatus();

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

      const latestDraft = await readWorkoutDraft(treinoId);
      if (
        latestDraft.anotacoes &&
        latestDraft.anotacoes.updatedAt === sentNotasAt
      ) {
        delete latestDraft.anotacoes;
      }
      if (
        latestDraft.concluidoUpdate &&
        latestDraft.concluidoUpdate.updatedAt === sentConcluidoAt
      ) {
        delete latestDraft.concluidoUpdate;
      }
      await writeWorkoutDraft(treinoId, latestDraft);
      onSyncCompleted?.();
      return true;
    } catch (err) {
      if (isNetworkError(err)) {
        setSyncState("offline");
      } else {
        await recomputeStatus(
          err instanceof ApiError
            ? err.message
            : "Falha ao sincronizar treino."
        );
      }
      return false;
    } finally {
      inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      await recomputeStatus();
    }
  }, [treinoId, recomputeStatus]);

  const queueSerieUpdate = useCallback(
    async (
      rawSerieId: string,
      payload: SerieDraftPayload,
      immediate = false,
      updatedTreinoSnapshot?: TreinoDetalhe
    ) => {
      if (!treinoId) return;

      if (isOfflineTreinoId(treinoId)) {
        if (updatedTreinoSnapshot) {
          await persistOfflineSnapshot(updatedTreinoSnapshot);
        }
        setSyncState("offline");
        return;
      }

      const serieId = resolveSerieId(rawSerieId);
      const draft = await readWorkoutDraft(treinoId);
      draft.seriesUpdates[serieId] = {
        ...payload,
        updatedAt: Date.now(),
      };
      await writeWorkoutDraft(treinoId, draft);

      setSyncState("saving");
      await recomputeStatus();

      if (serieTimersRef.current[serieId]) {
        clearTimeout(serieTimersRef.current[serieId]);
        delete serieTimersRef.current[serieId];
      }

      if (serieId.startsWith("temp-")) return;

      if (immediate) {
        void syncSingleSerie(serieId);
      } else {
        serieTimersRef.current[serieId] = setTimeout(() => {
          delete serieTimersRef.current[serieId];
          void syncSingleSerie(serieId);
        }, 600);
      }
    },
    [
      treinoId,
      resolveSerieId,
      persistOfflineSnapshot,
      recomputeStatus,
      syncSingleSerie,
    ]
  );

  const queueExecucaoNotasUpdate = useCallback(
    async (
      execucaoId: string,
      anotacoes: string | null,
      immediate = false,
      updatedTreinoSnapshot?: TreinoDetalhe
    ) => {
      if (!treinoId) return;

      if (isOfflineTreinoId(treinoId)) {
        if (updatedTreinoSnapshot) {
          await persistOfflineSnapshot(updatedTreinoSnapshot);
        }
        setSyncState("offline");
        return;
      }

      const draft = await readWorkoutDraft(treinoId);
      draft.execucaoNotas[execucaoId] = {
        value: anotacoes,
        updatedAt: Date.now(),
      };
      await writeWorkoutDraft(treinoId, draft);
      setSyncState("saving");
      await recomputeStatus();

      if (execNotasTimersRef.current[execucaoId]) {
        clearTimeout(execNotasTimersRef.current[execucaoId]);
        delete execNotasTimersRef.current[execucaoId];
      }

      if (immediate) {
        void syncExecucaoNotas(execucaoId);
      } else {
        execNotasTimersRef.current[execucaoId] = setTimeout(() => {
          delete execNotasTimersRef.current[execucaoId];
          void syncExecucaoNotas(execucaoId);
        }, 800);
      }
    },
    [treinoId, persistOfflineSnapshot, recomputeStatus, syncExecucaoNotas]
  );

  const queueAnotacoesUpdate = useCallback(
    async (
      anotacoes: string | null,
      immediate = false,
      updatedTreinoSnapshot?: TreinoDetalhe
    ) => {
      if (!treinoId) return;

      if (isOfflineTreinoId(treinoId)) {
        if (updatedTreinoSnapshot) {
          await persistOfflineSnapshot(updatedTreinoSnapshot);
        }
        setSyncState("offline");
        return;
      }

      const draft = await readWorkoutDraft(treinoId);
      draft.anotacoes = { value: anotacoes, updatedAt: Date.now() };
      await writeWorkoutDraft(treinoId, draft);
      setSyncState("saving");
      await recomputeStatus();

      if (notasTimerRef.current) {
        clearTimeout(notasTimerRef.current);
        notasTimerRef.current = null;
      }

      if (immediate) {
        void syncAnotacoes();
      } else {
        notasTimerRef.current = setTimeout(() => {
          notasTimerRef.current = null;
          void syncAnotacoes();
        }, 800);
      }
    },
    [treinoId, persistOfflineSnapshot, recomputeStatus, syncAnotacoes]
  );

  const createSerieOptimistic = useCallback(
    (
      execucaoId: string,
      numeroSerie: number,
      initial: {
        peso_utilizado: number;
        repeticoes_realizadas: number;
        tipo?: TipoSerie;
      },
      onLocalInsert: (tempSerie: SerieExecucao) => TreinoDetalhe | null,
      onIdResolved: (tempId: string, realSerie: SerieExecucao) => void
    ) => {
      if (!treinoId) return;

      const isOff = isOfflineTreinoId(treinoId);
      const tempId = isOff
        ? `offline-serie-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        : `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const tempSerie: SerieExecucao = {
        id: tempId,
        execucao_id: execucaoId,
        numero_serie: numeroSerie,
        peso_utilizado: initial.peso_utilizado,
        repeticoes_realizadas: initial.repeticoes_realizadas,
        concluida: false,
        tipo: initial.tipo ?? "normal",
      };

      const snapshot = onLocalInsert(tempSerie);

      if (isOff) {
        if (snapshot) void persistOfflineSnapshot(snapshot);
        setSyncState("offline");
        return;
      }

      setSyncState("saving");

      const promise = (async (): Promise<string | null> => {
        inFlightCountRef.current += 1;
        await recomputeStatus();
        try {
          const created = await treinosService.addSerie(execucaoId, {
            numero_serie: numeroSerie,
            peso_utilizado: initial.peso_utilizado,
            repeticoes_realizadas: initial.repeticoes_realizadas,
            concluida: false,
            tipo: initial.tipo ?? "normal",
          });

          if (deletedTempIdsRef.current.has(tempId)) {
            deletedTempIdsRef.current.delete(tempId);
            await treinosService.removeSerie(created.id).catch(() => undefined);
            return null;
          }

          tempIdMapRef.current[tempId] = created.id;

          const draft = await readWorkoutDraft(treinoId);
          const pendingForTemp = draft.seriesUpdates[tempId];
          let finalSerie = created;

          if (pendingForTemp) {
            delete draft.seriesUpdates[tempId];
            draft.seriesUpdates[created.id] = pendingForTemp;
            await writeWorkoutDraft(treinoId, draft);
            finalSerie = {
              ...created,
              peso_utilizado: pendingForTemp.peso_utilizado,
              repeticoes_realizadas: pendingForTemp.repeticoes_realizadas,
              concluida: pendingForTemp.concluida,
              tipo: pendingForTemp.tipo,
            };
          }

          onIdResolved(tempId, finalSerie);
          if (pendingForTemp) {
            void syncSingleSerie(created.id);
          }

          return created.id;
        } catch (err) {
          if (isNetworkError(err)) {
            setSyncState("offline");
          } else {
            await recomputeStatus(
              err instanceof ApiError
                ? err.message
                : "Erro ao criar série no servidor."
            );
          }
          return null;
        } finally {
          delete inFlightCreatesRef.current[tempId];
          inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
          await recomputeStatus();
        }
      })();

      inFlightCreatesRef.current[tempId] = promise;
      void recomputeStatus();
    },
    [treinoId, persistOfflineSnapshot, recomputeStatus, syncSingleSerie]
  );

  const deleteSerieOptimistic = useCallback(
    async (
      rawSerieId: string,
      onLocalRemove: (serieId: string) => TreinoDetalhe | null
    ) => {
      if (!treinoId) return;

      if (isOfflineTreinoId(treinoId)) {
        const snapshot = onLocalRemove(rawSerieId);
        if (snapshot) await persistOfflineSnapshot(snapshot);
        return;
      }

      const resolvedId = resolveSerieId(rawSerieId);

      if (serieTimersRef.current[rawSerieId]) {
        clearTimeout(serieTimersRef.current[rawSerieId]);
        delete serieTimersRef.current[rawSerieId];
      }
      if (serieTimersRef.current[resolvedId]) {
        clearTimeout(serieTimersRef.current[resolvedId]);
        delete serieTimersRef.current[resolvedId];
      }

      const draft = await readWorkoutDraft(treinoId);
      delete draft.seriesUpdates[rawSerieId];
      delete draft.seriesUpdates[resolvedId];
      await writeWorkoutDraft(treinoId, draft);

      onLocalRemove(rawSerieId);
      if (resolvedId !== rawSerieId) {
        onLocalRemove(resolvedId);
      }

      if (resolvedId.startsWith("temp-")) {
        deletedTempIdsRef.current.add(resolvedId);
        await recomputeStatus();
        return;
      }

      inFlightCountRef.current += 1;
      await recomputeStatus();
      treinosService
        .removeSerie(resolvedId)
        .catch(async (err) => {
          if (isNetworkError(err)) {
            setSyncState("offline");
          } else {
            await recomputeStatus(
              err instanceof ApiError
                ? err.message
                : "Erro ao remover série."
            );
          }
        })
        .finally(async () => {
          inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
          await recomputeStatus();
        });
    },
    [treinoId, resolveSerieId, persistOfflineSnapshot, recomputeStatus]
  );

  const flushAll = useCallback(async (): Promise<boolean> => {
    if (!treinoId) return true;
    if (isOfflineTreinoId(treinoId)) return true;

    for (const key of Object.keys(serieTimersRef.current)) {
      clearTimeout(serieTimersRef.current[key]);
      delete serieTimersRef.current[key];
    }
    for (const key of Object.keys(execNotasTimersRef.current)) {
      clearTimeout(execNotasTimersRef.current[key]);
      delete execNotasTimersRef.current[key];
    }
    if (notasTimerRef.current) {
      clearTimeout(notasTimerRef.current);
      notasTimerRef.current = null;
    }

    const creates = Object.values(inFlightCreatesRef.current);
    if (creates.length > 0) {
      await Promise.all(creates);
    }

    const draft = await readWorkoutDraft(treinoId);
    const serieIds = Object.keys(draft.seriesUpdates).filter(
      (id) => !resolveSerieId(id).startsWith("temp-")
    );
    const execIds = Object.keys(draft.execucaoNotas);

    const results = await Promise.all([
      ...serieIds.map((id) => syncSingleSerie(id)),
      ...execIds.map((id) => syncExecucaoNotas(id)),
      draft.anotacoes || draft.concluidoUpdate
        ? syncAnotacoes()
        : Promise.resolve(true),
    ]);

    return results.every(Boolean);
  }, [treinoId, resolveSerieId, syncSingleSerie, syncExecucaoNotas, syncAnotacoes]);

  const mergeWithLocalDraft = useCallback(
    async (treino: TreinoDetalhe): Promise<TreinoDetalhe> => {
      if (isOfflineTreinoId(treino.id)) {
        setSyncState("offline");
        return treino;
      }

      const draft = await readWorkoutDraft(treino.id);
      const hasPending =
        Object.keys(draft.seriesUpdates).length > 0 ||
        Object.keys(draft.execucaoNotas).length > 0 ||
        draft.anotacoes !== undefined ||
        draft.concluidoUpdate !== undefined;

      if (!hasPending) return treino;

      const merged: TreinoDetalhe = {
        ...treino,
        anotacoes:
          draft.anotacoes !== undefined
            ? draft.anotacoes.value
            : treino.anotacoes,
        concluido:
          draft.concluidoUpdate !== undefined
            ? draft.concluidoUpdate.concluido
            : treino.concluido,
        concluido_em:
          draft.concluidoUpdate !== undefined
            ? draft.concluidoUpdate.concluido_em
            : treino.concluido_em,
        execucoes: treino.execucoes.map((ex) => ({
          ...ex,
          anotacoes:
            draft.execucaoNotas[ex.id] !== undefined
              ? draft.execucaoNotas[ex.id].value
              : ex.anotacoes,
          series: ex.series.map((s) => {
            const pending = draft.seriesUpdates[s.id];
            if (!pending) return s;
            return {
              ...s,
              peso_utilizado: pending.peso_utilizado,
              repeticoes_realizadas: pending.repeticoes_realizadas,
              concluida: pending.concluida,
              tipo: pending.tipo,
            };
          }),
        })),
      };

      setTimeout(() => {
        void flushAll();
      }, 200);

      return merged;
    },
    [flushAll]
  );

  // Sincroniza automaticamente ao recuperar internet
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(
        state.isConnected && state.isInternetReachable !== false
      );
      if (online && treinoId && !isOfflineTreinoId(treinoId)) {
        void flushAll();
      }
    });
    return () => unsubscribe();
  }, [treinoId, flushAll]);

  useEffect(() => {
    return () => {
      for (const key of Object.keys(serieTimersRef.current)) {
        clearTimeout(serieTimersRef.current[key]);
      }
      for (const key of Object.keys(execNotasTimersRef.current)) {
        clearTimeout(execNotasTimersRef.current[key]);
      }
      if (notasTimerRef.current) {
        clearTimeout(notasTimerRef.current);
      }
    };
  }, []);

  return {
    syncState,
    isOfflineWorkout,
    lastError,
    mergeWithLocalDraft,
    persistOfflineSnapshot,
    queueSerieUpdate,
    queueExecucaoNotasUpdate,
    queueAnotacoesUpdate,
    createSerieOptimistic,
    deleteSerieOptimistic,
    flushAll,
  };
}
