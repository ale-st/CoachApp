import { useCallback, useEffect, useRef, useState } from "react";
import * as treinosService from "@/services/treinos.service";
import { ApiError } from "@/services/api";
import type { SerieExecucao, TreinoDetalhe } from "@/types/api";

export type WorkoutSyncState = "idle" | "saving" | "synced" | "error";
export type SerieSyncStatus = "pending" | "syncing" | "synced" | "error";

interface PendingSerieUpdate {
  peso_utilizado: number;
  repeticoes_realizadas: number;
  updatedAt: number;
}

interface PendingWorkoutDraft {
  seriesUpdates: Record<string, PendingSerieUpdate>;
  anotacoes?: { value: string | null; updatedAt: number };
}

function getStorageKey(treinoId: string) {
  return `coachapp_workout_sync_${treinoId}`;
}

function readDraft(treinoId: string): PendingWorkoutDraft {
  try {
    const raw = localStorage.getItem(getStorageKey(treinoId));
    if (!raw) return { seriesUpdates: {} };
    const parsed = JSON.parse(raw) as Partial<PendingWorkoutDraft>;
    return {
      seriesUpdates: parsed.seriesUpdates ?? {},
      anotacoes: parsed.anotacoes,
    };
  } catch {
    return { seriesUpdates: {} };
  }
}

function writeDraft(treinoId: string, draft: PendingWorkoutDraft): void {
  const hasSeries = Object.keys(draft.seriesUpdates).length > 0;
  const hasNotas = draft.anotacoes !== undefined;
  try {
    if (!hasSeries && !hasNotas) {
      localStorage.removeItem(getStorageKey(treinoId));
    } else {
      localStorage.setItem(getStorageKey(treinoId), JSON.stringify(draft));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function useWorkoutAutoSync(treinoId: string | undefined) {
  const [syncState, setSyncState] = useState<WorkoutSyncState>("idle");
  const [pendingCount, setPendingCount] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const [seriesSyncMap, setSeriesSyncMap] = useState<
    Record<string, SerieSyncStatus>
  >({});

  const serieTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {}
  );
  const notasTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightCreatesRef = useRef<Record<string, Promise<string | null>>>({});
  const tempIdMapRef = useRef<Record<string, string>>({});
  const deletedTempIdsRef = useRef<Set<string>>(new Set());
  const inFlightCountRef = useRef(0);

  const recomputeStatus = useCallback(
    (explicitError?: string | null) => {
      if (!treinoId) return;
      const draft = readDraft(treinoId);
      const pendingEntries =
        Object.keys(draft.seriesUpdates).length +
        (draft.anotacoes !== undefined ? 1 : 0) +
        Object.keys(inFlightCreatesRef.current).length;

      setPendingCount(pendingEntries);

      if (explicitError) {
        setLastError(explicitError);
        setSyncState("error");
        return;
      }

      if (pendingEntries > 0 || inFlightCountRef.current > 0) {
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

  const syncSingleSerie = useCallback(
    async (rawSerieId: string): Promise<boolean> => {
      if (!treinoId) return true;
      const serieId = resolveSerieId(rawSerieId);
      if (serieId.startsWith("temp-")) {
        return true;
      }

      const draft = readDraft(treinoId);
      const entry =
        draft.seriesUpdates[serieId] ?? draft.seriesUpdates[rawSerieId];
      if (!entry) {
        recomputeStatus();
        return true;
      }

      const sentAt = entry.updatedAt;
      setSeriesSyncMap((prev) => ({ ...prev, [serieId]: "syncing" }));
      inFlightCountRef.current += 1;
      recomputeStatus();

      try {
        await treinosService.updateSerie(serieId, {
          peso_utilizado: entry.peso_utilizado,
          repeticoes_realizadas: entry.repeticoes_realizadas,
        });

        const latestDraft = readDraft(treinoId);
        const latestEntry = latestDraft.seriesUpdates[serieId];
        if (latestEntry && latestEntry.updatedAt === sentAt) {
          delete latestDraft.seriesUpdates[serieId];
          writeDraft(treinoId, latestDraft);
          setSeriesSyncMap((prev) => ({ ...prev, [serieId]: "synced" }));
        } else if (latestEntry) {
          // Usuário editou novamente enquanto o PUT estava em voo
          if (serieTimersRef.current[serieId]) {
            clearTimeout(serieTimersRef.current[serieId]);
          }
          serieTimersRef.current[serieId] = setTimeout(() => {
            void syncSingleSerie(serieId);
          }, 400);
        }

        return true;
      } catch (err) {
        setSeriesSyncMap((prev) => ({ ...prev, [serieId]: "error" }));
        const msg =
          err instanceof ApiError
            ? err.message
            : "Falha ao sincronizar série com o servidor.";
        recomputeStatus(msg);
        return false;
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        const afterDraft = readDraft(treinoId);
        const hasErr =
          Object.keys(afterDraft.seriesUpdates).length > 0 &&
          inFlightCountRef.current === 0;
        if (!hasErr) {
          recomputeStatus();
        }
      }
    },
    [treinoId, resolveSerieId, recomputeStatus]
  );

  const syncAnotacoes = useCallback(async (): Promise<boolean> => {
    if (!treinoId) return true;
    const draft = readDraft(treinoId);
    if (!draft.anotacoes) {
      recomputeStatus();
      return true;
    }

    const sentAt = draft.anotacoes.updatedAt;
    const valueToSend = draft.anotacoes.value;
    inFlightCountRef.current += 1;
    recomputeStatus();

    try {
      await treinosService.updateTreino(treinoId, { anotacoes: valueToSend });

      const latestDraft = readDraft(treinoId);
      if (latestDraft.anotacoes && latestDraft.anotacoes.updatedAt === sentAt) {
        delete latestDraft.anotacoes;
        writeDraft(treinoId, latestDraft);
      } else if (latestDraft.anotacoes) {
        if (notasTimerRef.current) clearTimeout(notasTimerRef.current);
        notasTimerRef.current = setTimeout(() => {
          void syncAnotacoes();
        }, 500);
      }

      return true;
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Falha ao sincronizar anotações.";
      recomputeStatus(msg);
      return false;
    } finally {
      inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      recomputeStatus();
    }
  }, [treinoId, recomputeStatus]);

  const queueSerieUpdate = useCallback(
    (
      rawSerieId: string,
      peso: number,
      reps: number,
      immediate = false
    ) => {
      if (!treinoId) return;
      const serieId = resolveSerieId(rawSerieId);
      const draft = readDraft(treinoId);
      draft.seriesUpdates[serieId] = {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        updatedAt: Date.now(),
      };
      writeDraft(treinoId, draft);

      setSeriesSyncMap((prev) => ({ ...prev, [serieId]: "pending" }));
      setSyncState("saving");
      recomputeStatus();

      if (serieTimersRef.current[serieId]) {
        clearTimeout(serieTimersRef.current[serieId]);
        delete serieTimersRef.current[serieId];
      }

      if (serieId.startsWith("temp-")) {
        // Será sincronizado automaticamente assim que o POST resolver o ID real
        return;
      }

      if (immediate) {
        void syncSingleSerie(serieId);
      } else {
        serieTimersRef.current[serieId] = setTimeout(() => {
          delete serieTimersRef.current[serieId];
          void syncSingleSerie(serieId);
        }, 600);
      }
    },
    [treinoId, resolveSerieId, recomputeStatus, syncSingleSerie]
  );

  const queueAnotacoesUpdate = useCallback(
    (anotacoes: string | null, immediate = false) => {
      if (!treinoId) return;
      const draft = readDraft(treinoId);
      draft.anotacoes = {
        value: anotacoes,
        updatedAt: Date.now(),
      };
      writeDraft(treinoId, draft);
      setSyncState("saving");
      recomputeStatus();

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
    [treinoId, recomputeStatus, syncAnotacoes]
  );

  const createSerieOptimistic = useCallback(
    (
      execucaoId: string,
      numeroSerie: number,
      initial: { peso_utilizado: number; repeticoes_realizadas: number },
      onLocalInsert: (tempSerie: SerieExecucao) => void,
      onIdResolved: (tempId: string, realSerie: SerieExecucao) => void
    ) => {
      if (!treinoId) return;

      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const tempSerie: SerieExecucao = {
        id: tempId,
        execucao_id: execucaoId,
        numero_serie: numeroSerie,
        peso_utilizado: initial.peso_utilizado,
        repeticoes_realizadas: initial.repeticoes_realizadas,
      };

      onLocalInsert(tempSerie);
      setSeriesSyncMap((prev) => ({ ...prev, [tempId]: "syncing" }));
      setSyncState("saving");

      const promise = (async (): Promise<string | null> => {
        inFlightCountRef.current += 1;
        recomputeStatus();
        try {
          const created = await treinosService.addSerie(execucaoId, {
            numero_serie: numeroSerie,
            peso_utilizado: initial.peso_utilizado,
            repeticoes_realizadas: initial.repeticoes_realizadas,
          });

          if (deletedTempIdsRef.current.has(tempId)) {
            deletedTempIdsRef.current.delete(tempId);
            await treinosService.removeSerie(created.id).catch(() => undefined);
            return null;
          }

          tempIdMapRef.current[tempId] = created.id;

          // Verifica se o usuário editou peso/reps enquanto o POST estava em voo
          const draft = readDraft(treinoId);
          const pendingForTemp = draft.seriesUpdates[tempId];
          let finalSerie = created;

          if (pendingForTemp) {
            delete draft.seriesUpdates[tempId];
            draft.seriesUpdates[created.id] = pendingForTemp;
            writeDraft(treinoId, draft);
            finalSerie = {
              ...created,
              peso_utilizado: pendingForTemp.peso_utilizado,
              repeticoes_realizadas: pendingForTemp.repeticoes_realizadas,
            };
          }

          onIdResolved(tempId, finalSerie);
          setSeriesSyncMap((prev) => {
            const next = { ...prev };
            delete next[tempId];
            next[created.id] = pendingForTemp ? "pending" : "synced";
            return next;
          });

          if (pendingForTemp) {
            void syncSingleSerie(created.id);
          }

          return created.id;
        } catch (err) {
          setSeriesSyncMap((prev) => ({ ...prev, [tempId]: "error" }));
          const msg =
            err instanceof ApiError
              ? err.message
              : "Erro ao criar série no servidor.";
          recomputeStatus(msg);
          return null;
        } finally {
          delete inFlightCreatesRef.current[tempId];
          inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
          recomputeStatus();
        }
      })();

      inFlightCreatesRef.current[tempId] = promise;
      recomputeStatus();
    },
    [treinoId, recomputeStatus, syncSingleSerie]
  );

  const deleteSerieOptimistic = useCallback(
    (rawSerieId: string, onLocalRemove: (serieId: string) => void) => {
      if (!treinoId) return;
      const resolvedId = resolveSerieId(rawSerieId);

      if (serieTimersRef.current[rawSerieId]) {
        clearTimeout(serieTimersRef.current[rawSerieId]);
        delete serieTimersRef.current[rawSerieId];
      }
      if (serieTimersRef.current[resolvedId]) {
        clearTimeout(serieTimersRef.current[resolvedId]);
        delete serieTimersRef.current[resolvedId];
      }

      const draft = readDraft(treinoId);
      delete draft.seriesUpdates[rawSerieId];
      delete draft.seriesUpdates[resolvedId];
      writeDraft(treinoId, draft);

      onLocalRemove(rawSerieId);
      if (resolvedId !== rawSerieId) {
        onLocalRemove(resolvedId);
      }

      setSeriesSyncMap((prev) => {
        const next = { ...prev };
        delete next[rawSerieId];
        delete next[resolvedId];
        return next;
      });

      if (resolvedId.startsWith("temp-")) {
        deletedTempIdsRef.current.add(resolvedId);
        recomputeStatus();
        return;
      }

      inFlightCountRef.current += 1;
      recomputeStatus();
      treinosService
        .removeSerie(resolvedId)
        .catch((err) => {
          const msg =
            err instanceof ApiError
              ? err.message
              : "Erro ao remover série do servidor.";
          recomputeStatus(msg);
        })
        .finally(() => {
          inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
          recomputeStatus();
        });
    },
    [treinoId, resolveSerieId, recomputeStatus]
  );

  const flushAll = useCallback(async (): Promise<boolean> => {
    if (!treinoId) return true;

    // Cancela timers pendentes para enviar imediatamente
    for (const key of Object.keys(serieTimersRef.current)) {
      clearTimeout(serieTimersRef.current[key]);
      delete serieTimersRef.current[key];
    }
    if (notasTimerRef.current) {
      clearTimeout(notasTimerRef.current);
      notasTimerRef.current = null;
    }

    // Aguarda criações de séries que estejam em voo
    const creates = Object.values(inFlightCreatesRef.current);
    if (creates.length > 0) {
      await Promise.all(creates);
    }

    const draft = readDraft(treinoId);
    const serieIds = Object.keys(draft.seriesUpdates).filter(
      (id) => !resolveSerieId(id).startsWith("temp-")
    );

    const results = await Promise.all([
      ...serieIds.map((id) => syncSingleSerie(id)),
      draft.anotacoes ? syncAnotacoes() : Promise.resolve(true),
    ]);

    return results.every(Boolean);
  }, [treinoId, resolveSerieId, syncSingleSerie, syncAnotacoes]);

  const mergeWithLocalDraft = useCallback(
    (treino: TreinoDetalhe): TreinoDetalhe => {
      const draft = readDraft(treino.id);
      const hasPendingSeries = Object.keys(draft.seriesUpdates).length > 0;
      const hasPendingNotas = draft.anotacoes !== undefined;

      if (!hasPendingSeries && !hasPendingNotas) {
        return treino;
      }

      const merged: TreinoDetalhe = {
        ...treino,
        anotacoes:
          draft.anotacoes !== undefined
            ? draft.anotacoes.value
            : treino.anotacoes,
        execucoes: treino.execucoes.map((ex) => ({
          ...ex,
          series: ex.series.map((s) => {
            const pending = draft.seriesUpdates[s.id];
            if (!pending) return s;
            return {
              ...s,
              peso_utilizado: pending.peso_utilizado,
              repeticoes_realizadas: pending.repeticoes_realizadas,
            };
          }),
        })),
      };

      // Dispara sincronização em background dos itens recuperados do rascunho local
      setTimeout(() => {
        void flushAll();
      }, 100);

      return merged;
    },
    [flushAll]
  );

  // Sincroniza automaticamente se a conexão voltar
  useEffect(() => {
    const onOnline = () => {
      void flushAll();
    };
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("online", onOnline);
    };
  }, [flushAll]);

  // Limpa timers ao desmontar (rascunho local fica preservado no localStorage)
  useEffect(() => {
    return () => {
      for (const key of Object.keys(serieTimersRef.current)) {
        clearTimeout(serieTimersRef.current[key]);
      }
      if (notasTimerRef.current) {
        clearTimeout(notasTimerRef.current);
      }
    };
  }, []);

  return {
    syncState,
    pendingCount,
    lastError,
    seriesSyncMap,
    mergeWithLocalDraft,
    queueSerieUpdate,
    queueAnotacoesUpdate,
    createSerieOptimistic,
    deleteSerieOptimistic,
    flushAll,
  };
}
