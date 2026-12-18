import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudUpload,
  Plus,
  SkipForward,
  Timer,
  Trash2,
} from "lucide-react";
import * as treinosService from "@/services/treinos.service";
import * as exerciciosService from "@/services/exercicios.service";
import { ApiError } from "@/services/api";
import { useWorkoutAutoSync } from "@/hooks/useWorkoutAutoSync";
import type {
  Exercicio,
  SerieAnterior,
  SerieExecucao,
  TipoSerie,
  TreinoDetalhe,
  TreinoResumo,
} from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const REST_OPTIONS = [
  { label: "Desligado", seconds: 0 },
  { label: "30s", seconds: 30 },
  { label: "60s", seconds: 60 },
  { label: "90s", seconds: 90 },
  { label: "2m", seconds: 120 },
  { label: "3m", seconds: 180 },
];

const SET_TYPE_CYCLE: TipoSerie[] = ["normal", "warmup", "drop", "failure"];

const SET_TYPE_META: Record<
  TipoSerie,
  { badge: string | null; title: string; className: string }
> = {
  normal: {
    badge: null,
    title: "Série Normal (clique para alterar tipo)",
    className: "bg-muted text-foreground hover:bg-muted/80",
  },
  warmup: {
    badge: "W",
    title: "Aquecimento (Warm-up) — clique para alterar",
    className: "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200/80",
  },
  drop: {
    badge: "D",
    title: "Drop Set (sem descanso automático) — clique para alterar",
    className: "bg-sky-100 text-sky-800 border-sky-300 hover:bg-sky-200/80",
  },
  failure: {
    badge: "F",
    title: "Série até a Falha — clique para alterar",
    className: "bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200/80",
  },
};

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getRestPreference(exercicioId: string): number {
  try {
    const raw = localStorage.getItem(`coachapp_rest_${exercicioId}`);
    if (raw === null) return 90;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : 90;
  } catch {
    return 90;
  }
}

function setRestPreference(exercicioId: string, seconds: number): void {
  try {
    localStorage.setItem(`coachapp_rest_${exercicioId}`, String(seconds));
  } catch {
    // Ignore storage error
  }
}

function playRestFinishedBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Silencioso se navegador bloquear autoplay de áudio
  }
}

function SerieRow({
  serie,
  normalIndex,
  anterior,
  readOnly = false,
  onChangeValues,
  onBlurValues,
  onToggleComplete,
  onCycleType,
  onApplyPrevious,
  onDelete,
}: {
  serie: SerieExecucao;
  normalIndex: number;
  anterior?: SerieAnterior;
  readOnly?: boolean;
  onChangeValues: (serie: SerieExecucao, peso: number, reps: number) => void;
  onBlurValues: (serie: SerieExecucao, peso: number, reps: number) => void;
  onToggleComplete: (serie: SerieExecucao, peso: number, reps: number) => void;
  onCycleType: (serie: SerieExecucao, peso: number, reps: number) => void;
  onApplyPrevious: (
    serie: SerieExecucao,
    peso: number,
    reps: number
  ) => void;
  onDelete: (serieId: string) => void;
}) {
  const [pesoStr, setPesoStr] = useState(
    serie.peso_utilizado !== null ? String(serie.peso_utilizado) : "0"
  );
  const [repsStr, setRepsStr] = useState(
    serie.repeticoes_realizadas !== null
      ? String(serie.repeticoes_realizadas)
      : "0"
  );

  useEffect(() => {
    setPesoStr(
      serie.peso_utilizado !== null ? String(serie.peso_utilizado) : "0"
    );
    setRepsStr(
      serie.repeticoes_realizadas !== null
        ? String(serie.repeticoes_realizadas)
        : "0"
    );
  }, [serie.id, serie.peso_utilizado, serie.repeticoes_realizadas]);

  function parseNumeric(val: string): number {
    if (!val.trim()) return 0;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  }

  function handlePesoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    setPesoStr(raw);
    onChangeValues(serie, parseNumeric(raw), parseNumeric(repsStr));
  }

  function handleRepsChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    setRepsStr(raw);
    onChangeValues(serie, parseNumeric(pesoStr), parseNumeric(raw));
  }

  function handleBlur() {
    onBlurValues(serie, parseNumeric(pesoStr), parseNumeric(repsStr));
  }

  const tipoMeta = SET_TYPE_META[serie.tipo ?? "normal"];
  const tipoLabel = tipoMeta.badge ?? String(normalIndex);

  return (
    <tr
      className={`border-b last:border-b-0 transition-colors ${
        serie.concluida ? "bg-emerald-50/80" : ""
      }`}
    >
      {/* Tipo / Número da Série */}
      <td className="py-2 pr-2">
        <button
          type="button"
          disabled={readOnly}
          title={readOnly ? "Treino concluído (somente leitura)" : tipoMeta.title}
          onClick={() =>
            onCycleType(serie, parseNumeric(pesoStr), parseNumeric(repsStr))
          }
          className={`inline-flex h-7 w-7 items-center justify-center rounded-md border text-xs font-bold transition-colors ${tipoMeta.className} ${
            readOnly ? "cursor-default opacity-80" : ""
          }`}
        >
          {tipoLabel}
        </button>
      </td>

      {/* Anterior */}
      <td className="py-2 pr-2 text-xs text-muted-foreground whitespace-nowrap">
        {anterior &&
        anterior.peso_utilizado !== null &&
        anterior.repeticoes_realizadas !== null ? (
          readOnly ? (
            <span className="px-1.5 py-0.5">
              {anterior.peso_utilizado} kg × {anterior.repeticoes_realizadas}
            </span>
          ) : (
            <button
              type="button"
              title="Clique para copiar carga e repetições anteriores"
              onClick={() =>
                onApplyPrevious(
                  serie,
                  anterior.peso_utilizado ?? 0,
                  anterior.repeticoes_realizadas ?? 0
                )
              }
              className="rounded px-1.5 py-0.5 hover:bg-muted hover:text-foreground transition-colors"
            >
              {anterior.peso_utilizado} kg × {anterior.repeticoes_realizadas}
            </button>
          )
        ) : (
          <span className="px-1.5">—</span>
        )}
      </td>

      {/* Peso */}
      <td className="py-2 pr-2 w-24 sm:w-28">
        <Input
          type="number"
          min={0}
          disabled={readOnly}
          value={pesoStr}
          onChange={handlePesoChange}
          onBlur={handleBlur}
          className={`h-8 text-center ${
            serie.concluida ? "bg-white/90 border-emerald-300" : ""
          }`}
          aria-label={`Peso série ${serie.numero_serie}`}
        />
      </td>

      {/* Repetições */}
      <td className="py-2 pr-2 w-24 sm:w-28">
        <Input
          type="number"
          min={0}
          disabled={readOnly}
          value={repsStr}
          onChange={handleRepsChange}
          onBlur={handleBlur}
          className={`h-8 text-center ${
            serie.concluida ? "bg-white/90 border-emerald-300" : ""
          }`}
          aria-label={`Repetições série ${serie.numero_serie}`}
        />
      </td>

      {/* Botão Concluir Série (Estilo Hevy) */}
      <td className="py-2 text-right">
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            disabled={readOnly}
            onClick={() =>
              onToggleComplete(
                serie,
                parseNumeric(pesoStr),
                parseNumeric(repsStr)
              )
            }
            title={
              readOnly
                ? "Treino concluído (somente leitura)"
                : serie.concluida
                  ? "Desmarcar série concluída"
                  : "Marcar série como concluída"
            }
            aria-label={
              serie.concluida
                ? `Desmarcar série ${serie.numero_serie}`
                : `Concluir série ${serie.numero_serie}`
            }
            aria-pressed={serie.concluida}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-all ${
              serie.concluida
                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                : "border-input bg-card text-muted-foreground"
            } ${
              readOnly
                ? "cursor-default opacity-85"
                : serie.concluida
                  ? "hover:bg-emerald-700"
                  : "hover:border-emerald-500 hover:text-emerald-600"
            }`}
          >
            <Check className="h-4 w-4 stroke-[2.5]" />
          </button>

          {!readOnly && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onDelete(serie.id)}
              aria-label="Remover série"
            >
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

export function TreinoDetalhePage() {
  const { id } = useParams<{ id: string }>();

  const {
    syncState,
    lastError,
    mergeWithLocalDraft,
    queueSerieUpdate,
    queueExecucaoNotasUpdate,
    queueAnotacoesUpdate,
    createSerieOptimistic,
    deleteSerieOptimistic,
    flushAll,
  } = useWorkoutAutoSync(id);

  const [treino, setTreino] = useState<TreinoDetalhe | null>(null);
  const [resumo, setResumo] = useState<TreinoResumo | null>(null);
  const [exercicios, setExercicios] = useState<Exercicio[]>([]);
  const [anotacoes, setAnotacoes] = useState("");
  const [activeTab, setActiveTab] = useState("execucao");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [finishingTreino, setFinishingTreino] = useState(false);

  // Cronômetro do treino ativo
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Seletor de descanso por exercício
  const [restSecondsByEx, setRestSecondsByEx] = useState<
    Record<string, number>
  >({});

  // Timer de descanso flutuante
  const [restTimer, setRestTimer] = useState<{
    exercicioNome: string;
    totalSeconds: number;
    remainingSeconds: number;
    finished: boolean;
  } | null>(null);
  const restDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const [addExOpen, setAddExOpen] = useState(false);
  const [newExId, setNewExId] = useState("");
  const [newExNotas, setNewExNotas] = useState("");
  const [addingEx, setAddingEx] = useState(false);

  async function loadAll() {
    if (!id) return;
    setError(null);
    try {
      const [tr, res, exs] = await Promise.all([
        treinosService.getTreinoById(id),
        treinosService.getTreinoResumo(id),
        exercicios.length > 0
          ? Promise.resolve(exercicios)
          : exerciciosService.listExercicios(),
      ]);
      const merged = mergeWithLocalDraft(tr);
      setTreino(merged);
      setAnotacoes(merged.anotacoes ?? "");
      setResumo(res);

      const initialRest: Record<string, number> = {};
      for (const ex of merged.execucoes) {
        initialRest[ex.exercicio_id] = getRestPreference(ex.exercicio_id);
      }
      setRestSecondsByEx(initialRest);

      if (exercicios.length === 0) {
        setExercicios(exs);
        setNewExId(exs[0]?.id ?? "");
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao carregar treino."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Cronômetro em tempo real do treino
  useEffect(() => {
    if (!treino?.iniciado_em) return;
    const startMs = new Date(treino.iniciado_em).getTime();
    if (Number.isNaN(startMs)) return;

    if (treino.concluido && treino.concluido_em) {
      const endMs = new Date(treino.concluido_em).getTime();
      if (!Number.isNaN(endMs) && endMs >= startMs) {
        setElapsedSeconds(Math.floor((endMs - startMs) / 1000));
      }
      return;
    }

    const updateElapsed = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    updateElapsed();
    const interval = setInterval(updateElapsed, 1000);
    return () => clearInterval(interval);
  }, [treino?.iniciado_em, treino?.concluido, treino?.concluido_em]);

  // Contagem regressiva do Timer de Descanso
  useEffect(() => {
    if (!restTimer || restTimer.finished) return;

    const interval = setInterval(() => {
      setRestTimer((prev) => {
        if (!prev || prev.finished) return prev;
        if (prev.remainingSeconds <= 1) {
          playRestFinishedBeep();
          return { ...prev, remainingSeconds: 0, finished: true };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [restTimer?.finished, Boolean(restTimer)]);

  // Auto-oculta banner de descanso concluído após 4s
  useEffect(() => {
    if (restDismissTimerRef.current) {
      clearTimeout(restDismissTimerRef.current);
      restDismissTimerRef.current = null;
    }
    if (restTimer?.finished) {
      restDismissTimerRef.current = setTimeout(() => {
        setRestTimer(null);
      }, 4000);
    }
    return () => {
      if (restDismissTimerRef.current) {
        clearTimeout(restDismissTimerRef.current);
      }
    };
  }, [restTimer?.finished]);

  // Métricas ao vivo estilo Hevy (volume e séries concluídas)
  const liveStats = useMemo(() => {
    if (!treino) {
      return { completedSets: 0, totalSets: 0, completedVolume: 0 };
    }
    let completedSets = 0;
    let totalSets = 0;
    let completedVolume = 0;

    for (const ex of treino.execucoes) {
      for (const s of ex.series) {
        totalSets += 1;
        if (s.concluida) {
          completedSets += 1;
          completedVolume +=
            (s.peso_utilizado ?? 0) * (s.repeticoes_realizadas ?? 0);
        }
      }
    }
    return { completedSets, totalSets, completedVolume };
  }, [treino]);

  function startRestTimer(exercicioId: string, exercicioNome: string) {
    const seconds = restSecondsByEx[exercicioId] ?? getRestPreference(exercicioId);
    if (seconds <= 0) return;
    setRestTimer({
      exercicioNome,
      totalSeconds: seconds,
      remainingSeconds: seconds,
      finished: false,
    });
  }

  function handleChangeRestPreference(exercicioId: string, seconds: number) {
    setRestPreference(exercicioId, seconds);
    setRestSecondsByEx((prev) => ({ ...prev, [exercicioId]: seconds }));
  }

  async function refreshResumo() {
    if (!id) return;
    try {
      await flushAll();
      const res = await treinosService.getTreinoResumo(id);
      setResumo(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Erro ao atualizar resumo do treino."
      );
    }
  }

  function handleTabChange(nextTab: string) {
    setActiveTab(nextTab);
    if (nextTab === "resumo") {
      void refreshResumo();
    }
  }

  function handleAnotacoesChange(value: string) {
    if (treino?.concluido) return;
    setAnotacoes(value);
    setTreino((prev) =>
      prev ? { ...prev, anotacoes: value.trim() || null } : prev
    );
    queueAnotacoesUpdate(value.trim() || null, false);
  }

  function handleAnotacoesBlur() {
    if (treino?.concluido) return;
    queueAnotacoesUpdate(anotacoes.trim() || null, true);
  }

  function handleExecNotasChange(execucaoId: string, value: string) {
    if (treino?.concluido) return;
    setTreino((prev) =>
      prev
        ? {
            ...prev,
            execucoes: prev.execucoes.map((ex) =>
              ex.id === execucaoId ? { ...ex, anotacoes: value || null } : ex
            ),
          }
        : prev
    );
    queueExecucaoNotasUpdate(execucaoId, value.trim() || null, false);
  }

  function handleExecNotasBlur(execucaoId: string, value: string) {
    if (treino?.concluido) return;
    queueExecucaoNotasUpdate(execucaoId, value.trim() || null, true);
  }

  async function handleFinishTreino() {
    if (!treino || treino.concluido) return;
    setFinishingTreino(true);
    setError(null);
    try {
      await flushAll();
      const updated = await treinosService.updateTreino(treino.id, {
        anotacoes: anotacoes.trim() || null,
        concluido: true,
      });
      setTreino(updated);
      setRestTimer(null);
      const res = await treinosService.getTreinoResumo(treino.id);
      setResumo(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao finalizar treino."
      );
    } finally {
      setFinishingTreino(false);
    }
  }

  async function handleAddExercicio(e: React.FormEvent) {
    e.preventDefault();
    if (!treino || treino.concluido || !newExId) return;
    setAddingEx(true);
    setError(null);
    try {
      await treinosService.createExecucao({
        treino_id: treino.id,
        exercicio_id: newExId,
        anotacoes: newExNotas.trim() || null,
        series: [
          {
            numero_serie: 1,
            peso_utilizado: 0,
            repeticoes_realizadas: 10,
            concluida: false,
            tipo: "normal",
          },
        ],
      });
      // Recarrega para obter também series_anteriores desse exercício
      const refreshed = mergeWithLocalDraft(
        await treinosService.getTreinoById(treino.id)
      );
      setTreino(refreshed);
      setRestSecondsByEx((prev) => ({
        ...prev,
        [newExId]: prev[newExId] ?? getRestPreference(newExId),
      }));
      setAddExOpen(false);
      setNewExNotas("");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Erro ao adicionar exercício ao treino."
      );
    } finally {
      setAddingEx(false);
    }
  }

  async function handleRemoveExecucao(execId: string) {
    if (treino?.concluido) return;
    if (!window.confirm("Remover este exercício do treino?")) return;
    try {
      await treinosService.removeExecucao(execId);
      setTreino((prev) =>
        prev
          ? {
              ...prev,
              execucoes: prev.execucoes.filter((ex) => ex.id !== execId),
            }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao remover execução."
      );
    }
  }

  function handleAddSerie(execId: string) {
    if (!treino || treino.concluido) return;
    const exec = treino.execucoes.find((item) => item.id === execId);
    if (!exec) return;

    const lastSerie = exec.series[exec.series.length - 1];
    const nextNum =
      exec.series.reduce(
        (max, s) => (s.numero_serie > max ? s.numero_serie : max),
        0
      ) + 1;

    const prevFallback = exec.series_anteriores?.[exec.series.length];
    const initialValues = {
      peso_utilizado:
        lastSerie?.peso_utilizado ?? prevFallback?.peso_utilizado ?? 0,
      repeticoes_realizadas:
        lastSerie?.repeticoes_realizadas ??
        prevFallback?.repeticoes_realizadas ??
        10,
      tipo: "normal" as TipoSerie,
    };

    createSerieOptimistic(
      execId,
      nextNum,
      initialValues,
      (tempSerie) => {
        setTreino((prev) =>
          prev
            ? {
                ...prev,
                execucoes: prev.execucoes.map((ex) =>
                  ex.id === execId
                    ? { ...ex, series: [...ex.series, tempSerie] }
                    : ex
                ),
              }
            : prev
        );
      },
      (tempId, realSerie) => {
        setTreino((prev) =>
          prev
            ? {
                ...prev,
                execucoes: prev.execucoes.map((ex) =>
                  ex.id === execId
                    ? {
                        ...ex,
                        series: ex.series.map((s) =>
                          s.id === tempId ? realSerie : s
                        ),
                      }
                    : ex
                ),
              }
            : prev
        );
      }
    );
  }

  function updateLocalSerie(
    serieId: string,
    patch: Partial<Pick<SerieExecucao, "peso_utilizado" | "repeticoes_realizadas" | "concluida" | "tipo">>
  ) {
    setTreino((prev) =>
      prev
        ? {
            ...prev,
            execucoes: prev.execucoes.map((ex) => ({
              ...ex,
              series: ex.series.map((s) =>
                s.id === serieId ? { ...s, ...patch } : s
              ),
            })),
          }
        : prev
    );
  }

  function handleChangeSerie(serie: SerieExecucao, peso: number, reps: number) {
    if (treino?.concluido) return;
    updateLocalSerie(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
    });
    queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: Boolean(serie.concluida),
        tipo: serie.tipo ?? "normal",
      },
      false
    );
  }

  function handleBlurSerie(serie: SerieExecucao, peso: number, reps: number) {
    if (treino?.concluido) return;
    updateLocalSerie(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
    });
    queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: Boolean(serie.concluida),
        tipo: serie.tipo ?? "normal",
      },
      true
    );
  }

  function handleToggleComplete(
    execucaoId: string,
    exercicioId: string,
    exercicioNome: string,
    serie: SerieExecucao,
    peso: number,
    reps: number
  ) {
    if (treino?.concluido) return;
    const nextConcluida = !serie.concluida;
    updateLocalSerie(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
      concluida: nextConcluida,
    });
    queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: nextConcluida,
        tipo: serie.tipo ?? "normal",
      },
      true
    );

    if (nextConcluida && serie.tipo !== "drop") {
      // Inicia timer de descanso estilo Hevy (exceto Drop Set)
      void execucaoId;
      startRestTimer(exercicioId, exercicioNome);
    }
  }

  function handleCycleType(serie: SerieExecucao, peso: number, reps: number) {
    if (treino?.concluido) return;
    const currentIdx = SET_TYPE_CYCLE.indexOf(serie.tipo ?? "normal");
    const nextTipo =
      SET_TYPE_CYCLE[(currentIdx + 1) % SET_TYPE_CYCLE.length];

    updateLocalSerie(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
      tipo: nextTipo,
    });
    queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: Boolean(serie.concluida),
        tipo: nextTipo,
      },
      true
    );
  }

  function handleApplyPrevious(
    serie: SerieExecucao,
    peso: number,
    reps: number
  ) {
    if (treino?.concluido) return;
    updateLocalSerie(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
    });
    queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: Boolean(serie.concluida),
        tipo: serie.tipo ?? "normal",
      },
      true
    );
  }

  function handleDeleteSerie(serieId: string) {
    if (treino?.concluido) return;
    deleteSerieOptimistic(serieId, (removedId) => {
      setTreino((prev) =>
        prev
          ? {
              ...prev,
              execucoes: prev.execucoes.map((ex) => ({
                ...ex,
                series: ex.series.filter((s) => s.id !== removedId),
              })),
            }
          : prev
      );
    });
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        Carregando treino...
      </div>
    );
  }

  if (!treino) {
    return (
      <div className="space-y-4">
        <Button variant="outline" asChild>
          <Link to="/treinos">
            <ArrowLeft className="h-4 w-4" />
            Voltar para Treinos
          </Link>
        </Button>
        {error && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}
      </div>
    );
  }

  const isReadOnly = Boolean(treino.concluido);

  return (
    <div className={`space-y-5 ${restTimer ? "pb-24" : ""}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/treinos"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para Treinos
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">
              {treino.rotina_nome ?? "Treino Livre"}
            </h1>
            <Badge variant={treino.concluido ? "success" : "secondary"}>
              {treino.concluido ? "Concluído" : "Em andamento"}
            </Badge>
            {isReadOnly && (
              <Badge variant="outline" className="text-muted-foreground">
                Somente leitura
              </Badge>
            )}

            {syncState === "saving" && (
              <Badge variant="outline" className="gap-1.5 text-muted-foreground">
                <CloudUpload className="h-3.5 w-3.5 animate-pulse" />
                Salvo localmente · Sincronizando...
              </Badge>
            )}
            {syncState === "synced" && (
              <Badge variant="success" className="gap-1.5">
                <Cloud className="h-3.5 w-3.5" />
                Sincronizado
              </Badge>
            )}
            {syncState === "error" && (
              <div className="inline-flex items-center gap-2">
                <Badge variant="destructive" className="gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Salvo localmente · Falha ao enviar
                </Badge>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void flushAll()}
                >
                  Tentar agora
                </Button>
              </div>
            )}
          </div>
          {lastError && (
            <p className="text-xs text-destructive">{lastError}</p>
          )}
        </div>

        {!isReadOnly && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setAddExOpen(true)}>
              <Plus className="h-4 w-4" />
              Adicionar Exercício
            </Button>
            <Button onClick={handleFinishTreino} disabled={finishingTreino}>
              <CheckCircle2 className="h-4 w-4" />
              {finishingTreino ? "Finalizando..." : "Finalizar Treino"}
            </Button>
          </div>
        )}
      </div>

      {/* Barra de Métricas Ao Vivo (Estilo Hevy) */}
      <div className="grid grid-cols-3 gap-3 rounded-lg border bg-card p-3.5 shadow-sm">
        <div className="space-y-0.5">
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-primary" />
            Duração
          </p>
          <p className="text-lg font-bold tabular-nums">
            {formatSeconds(elapsedSeconds)}
          </p>
        </div>
        <div className="space-y-0.5 border-x px-3">
          <p className="text-xs text-muted-foreground">Volume Concluído</p>
          <p className="text-lg font-bold tabular-nums">
            {liveStats.completedVolume.toLocaleString("pt-BR")} kg
          </p>
        </div>
        <div className="space-y-0.5 pl-1">
          <p className="text-xs text-muted-foreground">Séries</p>
          <p className="text-lg font-bold tabular-nums">
            {liveStats.completedSets} / {liveStats.totalSets}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Anotações gerais do treino (auto-save) */}
      <Card>
        <CardContent className="pt-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="treino-anotacoes">Anotações do Treino</Label>
            {!isReadOnly && (
              <span className="text-xs text-muted-foreground">
                Salvamento automático
              </span>
            )}
          </div>
          <Textarea
            id="treino-anotacoes"
            disabled={isReadOnly}
            value={anotacoes}
            onChange={(e) => handleAnotacoesChange(e.target.value)}
            onBlur={handleAnotacoesBlur}
            placeholder={
              isReadOnly
                ? "Sem anotações registradas."
                : "Como foi o treino, sensação de fadiga, ajustes para a próxima sessão..."
            }
            className="min-h-[56px]"
          />
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="execucao">
            Execução ({treino.execucoes.length} exercício(s))
          </TabsTrigger>
          <TabsTrigger value="resumo">Resumo & Cálculos</TabsTrigger>
        </TabsList>

        <TabsContent value="execucao" className="space-y-4">
          {treino.execucoes.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  Nenhum exercício adicionado neste treino ainda.
                </p>
                {!isReadOnly && (
                  <Button onClick={() => setAddExOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Adicionar Exercício
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            treino.execucoes.map((ex) => {
              const restValue =
                restSecondsByEx[ex.exercicio_id] ??
                getRestPreference(ex.exercicio_id);

              let normalCounter = 0;

              return (
                <Card key={ex.id}>
                  <CardHeader className="pb-3 space-y-2.5">
                    <div className="flex flex-row items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">
                          {ex.ordem ? `${ex.ordem}. ` : ""}
                          {ex.exercicio_nome}
                        </CardTitle>
                        <CardDescription>
                          {ex.grupo_muscular_principal ?? "Sem grupo muscular"}
                        </CardDescription>
                      </div>
                      {!isReadOnly && (
                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-1 text-xs">
                            <Timer className="h-3.5 w-3.5 text-primary" />
                            <select
                              value={restValue}
                              onChange={(e) =>
                                handleChangeRestPreference(
                                  ex.exercicio_id,
                                  Number(e.target.value)
                                )
                              }
                              aria-label={`Descanso para ${ex.exercicio_nome}`}
                              className="bg-transparent font-medium focus:outline-none cursor-pointer"
                            >
                              {REST_OPTIONS.map((opt) => (
                                <option key={opt.seconds} value={opt.seconds}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleRemoveExecucao(ex.id)}
                            aria-label="Remover exercício do treino"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Notas por exercício */}
                    {(!isReadOnly || ex.anotacoes) && (
                      <Input
                        disabled={isReadOnly}
                        value={ex.anotacoes ?? ""}
                        onChange={(e) =>
                          handleExecNotasChange(ex.id, e.target.value)
                        }
                        onBlur={(e) =>
                          handleExecNotasBlur(ex.id, e.target.value)
                        }
                        placeholder="Adicionar notas do exercício..."
                        className="h-8 text-xs bg-muted/30"
                      />
                    )}
                  </CardHeader>

                  <CardContent className="space-y-3">
                    {ex.series.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Nenhuma série registrada.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                              <th className="py-2 pr-2">Série</th>
                              <th className="py-2 pr-2">Anterior</th>
                              <th className="py-2 pr-2 text-center">kg</th>
                              <th className="py-2 pr-2 text-center">Reps</th>
                              <th className="py-2 text-right">Concluir</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ex.series.map((s, idx) => {
                              if ((s.tipo ?? "normal") === "normal") {
                                normalCounter += 1;
                              }
                              const anterior = ex.series_anteriores?.[idx];
                              return (
                                <SerieRow
                                  key={s.id}
                                  serie={s}
                                  normalIndex={normalCounter}
                                  anterior={anterior}
                                  readOnly={isReadOnly}
                                  onChangeValues={handleChangeSerie}
                                  onBlurValues={handleBlurSerie}
                                  onToggleComplete={(serie, peso, reps) =>
                                    handleToggleComplete(
                                      ex.id,
                                      ex.exercicio_id,
                                      ex.exercicio_nome,
                                      serie,
                                      peso,
                                      reps
                                    )
                                  }
                                  onCycleType={handleCycleType}
                                  onApplyPrevious={handleApplyPrevious}
                                  onDelete={handleDeleteSerie}
                                />
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {!isReadOnly && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => handleAddSerie(ex.id)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar Série
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="resumo" className="space-y-4">
          {resumo && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="pb-1">
                    <CardDescription>Volume Total</CardDescription>
                  </CardHeader>
                  <CardContent className="text-xl font-bold">
                    {resumo.volume_total_kg.toLocaleString("pt-BR")} kg
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-1">
                    <CardDescription>Duração</CardDescription>
                  </CardHeader>
                  <CardContent className="text-xl font-bold">
                    {resumo.duracao_minutos !== null
                      ? `${resumo.duracao_minutos} min`
                      : "—"}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-1">
                    <CardDescription>Total de Séries</CardDescription>
                  </CardHeader>
                  <CardContent className="text-xl font-bold">
                    {resumo.total_series}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-1">
                    <CardDescription>Total de Repetições</CardDescription>
                  </CardHeader>
                  <CardContent className="text-xl font-bold">
                    {resumo.total_repeticoes}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Desempenho por Exercício (com 1RM Estimado)
                  </CardTitle>
                  <CardDescription>
                    Processamento calculado no backend via Fórmula de Epley
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {resumo.por_exercicio.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhuma série concluída neste treino ainda.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-left text-xs text-muted-foreground">
                            <th className="py-2 pr-3">Exercício</th>
                            <th className="py-2 pr-3">Grupo</th>
                            <th className="py-2 pr-3">Séries</th>
                            <th className="py-2 pr-3">Reps</th>
                            <th className="py-2 pr-3">Volume</th>
                            <th className="py-2 pr-3">Maior Carga</th>
                            <th className="py-2">1RM Estimado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {resumo.por_exercicio.map((item) => (
                            <tr key={item.exercicio_id}>
                              <td className="py-2.5 pr-3 font-medium">
                                {item.exercicio_nome}
                              </td>
                              <td className="py-2.5 pr-3">
                                <Badge variant="secondary">
                                  {item.grupo_muscular}
                                </Badge>
                              </td>
                              <td className="py-2.5 pr-3">{item.total_series}</td>
                              <td className="py-2.5 pr-3">
                                {item.total_repeticoes}
                              </td>
                              <td className="py-2.5 pr-3">
                                {item.volume_kg.toLocaleString("pt-BR")} kg
                              </td>
                              <td className="py-2.5 pr-3">
                                {item.maior_carga_kg} kg
                              </td>
                              <td className="py-2.5">
                                <Badge variant="success">
                                  {item.melhor_1rm_estimado_kg} kg
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Divisão por Grupo Muscular
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {resumo.por_grupo_muscular.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Sem distribuição muscular calculada.
                    </p>
                  ) : (
                    resumo.por_grupo_muscular.map((g) => (
                      <div key={g.grupo_muscular} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{g.grupo_muscular}</span>
                          <span className="text-xs text-muted-foreground">
                            {g.volume_kg.toLocaleString("pt-BR")} kg (
                            {g.percentual_volume}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-secondary overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{
                              width: `${Math.min(100, g.percentual_volume)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Barra Flutuante do Timer de Descanso (Hevy Rest Timer) */}
      {restTimer && (
        <div className="fixed bottom-4 left-4 right-4 md:left-72 md:right-8 z-40 rounded-xl border bg-card shadow-lg overflow-hidden">
          <div className="h-1.5 w-full bg-secondary">
            <div
              className={`h-full transition-all duration-500 ${
                restTimer.finished ? "bg-emerald-500" : "bg-primary"
              }`}
              style={{
                width: `${
                  restTimer.totalSeconds > 0
                    ? Math.min(
                        100,
                        (restTimer.remainingSeconds / restTimer.totalSeconds) *
                          100
                      )
                    : 0
                }%`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  restTimer.finished
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-primary/15 text-primary"
                }`}
              >
                <Timer className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold tabular-nums">
                  {restTimer.finished
                    ? "Descanso concluído!"
                    : `Descanso · ${formatSeconds(restTimer.remainingSeconds)}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {restTimer.exercicioNome}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!restTimer.finished && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setRestTimer((prev) =>
                        prev
                          ? {
                              ...prev,
                              remainingSeconds: Math.max(
                                0,
                                prev.remainingSeconds - 15
                              ),
                              finished: prev.remainingSeconds - 15 <= 0,
                            }
                          : null
                      )
                    }
                  >
                    -15s
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setRestTimer((prev) =>
                        prev
                          ? {
                              ...prev,
                              totalSeconds: Math.max(
                                prev.totalSeconds,
                                prev.remainingSeconds + 15
                              ),
                              remainingSeconds: prev.remainingSeconds + 15,
                            }
                          : null
                      )
                    }
                  >
                    +15s
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="default"
                onClick={() => setRestTimer(null)}
              >
                <SkipForward className="h-3.5 w-3.5" />
                {restTimer.finished ? "Fechar" : "Pular"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Adicionar Exercício */}
      <Dialog open={addExOpen} onOpenChange={setAddExOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Exercício ao Treino</DialogTitle>
            <DialogDescription>
              Selecione um exercício para registrar séries nesta sessão.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddExercicio} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="exec-ex">Exercício *</Label>
              <select
                id="exec-ex"
                className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={newExId}
                onChange={(e) => setNewExId(e.target.value)}
                required
              >
                {exercicios.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.nome}
                    {ex.grupo_muscular_principal
                      ? ` (${ex.grupo_muscular_principal})`
                      : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exec-notas">Observação (opcional)</Label>
              <Input
                id="exec-notas"
                value={newExNotas}
                onChange={(e) => setNewExNotas(e.target.value)}
                placeholder="Ex.: Drop-set na última série"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddExOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={addingEx}>
                {addingEx ? "Adicionando..." : "Adicionar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
