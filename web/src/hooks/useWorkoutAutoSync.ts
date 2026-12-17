import { useCallback, useEffect, useRef, useState } from "react";
import * as treinosService from "@/services/treinos.service";
import { ApiError } from "@/services/api";
import type { SerieExecucao, TipoSerie, TreinoDetalhe } from "@/types/api";

export type WorkoutSyncState = "idle" | "saving" | "synced" | "error";
export type SerieSyncStatus = "pending" | "syncing" | "synced" | "error";

export interface SerieDraftPayload {
  peso_utilizado: number;
  repeticoes_realizadas: number;
  concluida: boolean;
  tipo: TipoSerie;
}

interface PendingSerieUpdate extends SerieDraftPayload {
  updatedAt: number;
}

interface PendingWorkoutDraft {
  seriesUpdates: Record<string, PendingSerieUpdate>;
  execucaoNotas: Record<string, { value: string | null; updatedAt: number }>;
  anotacoes?: { value: string | null; updatedAt: number };
}

function getStorageKey(treinoId: string) {
  return `coachapp_workout_sync_${treinoId}`;
}

function readDraft(treinoId: string): PendingWorkoutDraft {
  try {
    const raw = localStorage.getItem(getStorageKey(treinoId));
    if (!raw) return { seriesUpdates: {}, execucaoNotas: {} };
    const parsed = JSON.parse(raw) as Partial<PendingWorkoutDraft>;
    return {
      seriesUpdates: parsed.seriesUpdates ?? {},
      execucaoNotas: parsed.execucaoNotas ?? {},
      anotacoes: parsed.anotacoes,
    };
  } catch {
    return { seriesUpdates: {}, execucaoNotas: {} };
  }
}

function writeDraft(treinoId: string, draft: PendingWorkoutDraft): void {
  const hasSeries = Object.keys(draft.seriesUpdates).length > 0;
  const hasExecNotas = Object.keys(draft.execucaoNotas).length > 0;
  const hasNotas = draft.anotacoes !== undefined;
  try {
    if (!hasSeries && !hasExecNotas && !hasNotas) {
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
  const execNotasTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});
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
        Object.keys(draft.execucaoNotas).length +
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
          concluida: entry.concluida,
          tipo: entry.tipo,
        });

        const latestDraft = readDraft(treinoId);
        const latestEntry = latestDraft.seriesUpdates[serieId];
        if (latestEntry && latestEntry.updatedAt === sentAt) {
          delete latestDraft.seriesUpdates[serieId];
          writeDraft(treinoId, latestDraft);
          setSeriesSyncMap((prev) => ({ ...prev, [serieId]: "synced" }));
        } else if (latestEntry) {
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

  const syncExecucaoNotas = useCallback(
    async (execucaoId: string): Promise<boolean> => {
      if (!treinoId) return true;
      const draft = readDraft(treinoId);
      const entry = draft.execucaoNotas[execucaoId];
      if (!entry) {
        recomputeStatus();
        return true;
      }

      const sentAt = entry.updatedAt;
      inFlightCountRef.current += 1;
      recomputeStatus();

      try {
        await treinosService.updateExecucao(execucaoId, {
          anotacoes: entry.value,
        });

        const latestDraft = readDraft(treinoId);
        const latest = latestDraft.execucaoNotas[execucaoId];
        if (latest && latest.updatedAt === sentAt) {
          delete latestDraft.execucaoNotas[execucaoId];
          writeDraft(treinoId, latestDraft);
        } else if (latest) {
          if (execNotasTimersRef.current[execucaoId]) {
            clearTimeout(execNotasTimersRef.current[execucaoId]);
          }
          execNotasTimersRef.current[execucaoId] = setTimeout(() => {
            void syncExecucaoNotas(execucaoId);
          }, 500);
        }
        return true;
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Falha ao sincronizar notas do exercício.";
        recomputeStatus(msg);
        return false;
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        recomputeStatus();
      }
    },
    [treinoId, recomputeStatus]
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
      payload: SerieDraftPayload,
      immediate = false
    ) => {
      if (!treinoId) return;
      const serieId = resolveSerieId(rawSerieId);
      const draft = readDraft(treinoId);
      draft.seriesUpdates[serieId] = {
        ...payload,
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

  const queueExecucaoNotasUpdate = useCallback(
    (execucaoId: string, anotacoes: string | null, immediate = false) => {
      if (!treinoId) return;
      const draft = readDraft(treinoId);
      draft.execucaoNotas[execucaoId] = {
        value: anotacoes,
        updatedAt: Date.now(),
      };
      writeDraft(treinoId, draft);
      setSyncState("saving");
      recomputeStatus();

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
    [treinoId, recomputeStatus, syncExecucaoNotas]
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
      initial: {
        peso_utilizado: number;
        repeticoes_realizadas: number;
        tipo?: TipoSerie;
      },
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
        concluida: false,
        tipo: initial.tipo ?? "normal",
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
            concluida: false,
            tipo: initial.tipo ?? "normal",
          });

          if (deletedTempIdsRef.current.has(tempId)) {
            deletedTempIdsRef.current.delete(tempId);
            await treinosService.removeSerie(created.id).catch(() => undefined);
            return null;
          }

          tempIdMapRef.current[tempId] = created.id;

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
              concluida: pendingForTemp.concluida,
              tipo: pendingForTemp.tipo,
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

    const draft = readDraft(treinoId);
    const serieIds = Object.keys(draft.seriesUpdates).filter(
      (id) => !resolveSerieId(id).startsWith("temp-")
    );
    const execIds = Object.keys(draft.execucaoNotas);

    const results = await Promise.all([
      ...serieIds.map((id) => syncSingleSerie(id)),
      ...execIds.map((id) => syncExecucaoNotas(id)),
      draft.anotacoes ? syncAnotacoes() : Promise.resolve(true),
    ]);

    return results.every(Boolean);
  }, [treinoId, resolveSerieId, syncSingleSerie, syncExecucaoNotas, syncAnotacoes]);

  const mergeWithLocalDraft = useCallback(
    (treino: TreinoDetalhe): TreinoDetalhe => {
      const draft = readDraft(treino.id);
      const hasPendingSeries = Object.keys(draft.seriesUpdates).length > 0;
      const hasPendingExecNotas = Object.keys(draft.execucaoNotas).length > 0;
      const hasPendingNotas = draft.anotacoes !== undefined;

      if (!hasPendingSeries && !hasPendingExecNotas && !hasPendingNotas) {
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
      }, 100);

      return merged;
    },
    [flushAll]
  );

  useEffect(() => {
    const onOnline = () => {
      void flushAll();
    };
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("online", onOnline);
    };
  }, [flushAll]);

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
    pendingCount,
    lastError,
    seriesSyncMap,
    mergeWithLocalDraft,
    queueSerieUpdate,
    queueExecucaoNotasUpdate,
    queueAnotacoesUpdate,
    createSerieOptimistic,
    deleteSerieOptimistic,
    flushAll,
  };
}
