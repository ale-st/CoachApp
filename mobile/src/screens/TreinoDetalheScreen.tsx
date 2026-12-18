import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  CloudUpload,
  Plus,
  SkipForward,
  Timer,
  Trash2,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OfflineBanner } from "../components/OfflineBanner";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { useAuth } from "../contexts/AuthContext";
import { useWorkoutAutoSync } from "../hooks/useWorkoutAutoSync";
import type { RootStackParamList } from "../navigation/types";
import { ApiError, isNetworkError } from "../services/api";
import * as exerciciosService from "../services/exercicios.service";
import {
  cancelActiveWorkoutNotification,
  cancelRestTimerNotification,
  scheduleRestTimerNotification,
  showActiveWorkoutNotification,
} from "../services/notifications.service";
import {
  cacheTreinoDetail,
  computeLocalResumo,
  getCachedExercicios,
  getCachedTreinoDetail,
  getOfflineWorkoutById,
  isOfflineTreinoId,
  readWorkoutDraft,
  saveOfflineWorkout,
  writeWorkoutDraft,
} from "../services/offlineCache.service";
import * as treinosService from "../services/treinos.service";
import type {
  Execucao,
  Exercicio,
  SerieAnterior,
  SerieExecucao,
  TipoSerie,
  TreinoDetalhe,
  TreinoResumo,
} from "../types/api";

const REST_OPTIONS = [
  { label: "Off", seconds: 0 },
  { label: "30s", seconds: 30 },
  { label: "60s", seconds: 60 },
  { label: "90s", seconds: 90 },
  { label: "2m", seconds: 120 },
  { label: "3m", seconds: 180 },
];

const SET_TYPE_CYCLE: TipoSerie[] = ["normal", "warmup", "drop", "failure"];

function getSetTypeStyle(tipo: TipoSerie) {
  switch (tipo) {
    case "warmup":
      return {
        badge: "W",
        box: "border-amber-300 bg-amber-100",
        text: "text-amber-800",
      };
    case "drop":
      return {
        badge: "D",
        box: "border-sky-300 bg-sky-100",
        text: "text-sky-800",
      };
    case "failure":
      return {
        badge: "F",
        box: "border-rose-300 bg-rose-100",
        text: "text-rose-800",
      };
    default:
      return {
        badge: null,
        box: "border-border bg-muted",
        text: "text-foreground",
      };
  }
}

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

function SerieRowMobile({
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

  const tipoStyle = getSetTypeStyle(serie.tipo ?? "normal");
  const tipoLabel = tipoStyle.badge ?? String(normalIndex);

  return (
    <View
      className={`flex-row items-center py-2 px-1.5 rounded-lg border-b border-border ${
        serie.concluida ? "bg-emerald-50" : ""
      }`}
    >
      {/* Tipo / Número */}
      <View className="w-11 items-center">
        <Pressable
          disabled={readOnly}
          onPress={() =>
            onCycleType(serie, parseNumeric(pesoStr), parseNumeric(repsStr))
          }
          className={`h-9 w-9 rounded-md border items-center justify-center ${tipoStyle.box} ${
            readOnly ? "opacity-80" : ""
          }`}
        >
          <Text className={`text-sm font-bold ${tipoStyle.text}`}>
            {tipoLabel}
          </Text>
        </Pressable>
      </View>

      {/* Anterior */}
      <View className="w-20 items-center px-1">
        {anterior &&
        anterior.peso_utilizado !== null &&
        anterior.repeticoes_realizadas !== null ? (
          readOnly ? (
            <View className="px-1.5 py-1.5 rounded bg-muted/40">
              <Text className="text-xs text-muted-foreground font-medium">
                {anterior.peso_utilizado}×{anterior.repeticoes_realizadas}
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={() =>
                onApplyPrevious(
                  serie,
                  anterior.peso_utilizado ?? 0,
                  anterior.repeticoes_realizadas ?? 0
                )
              }
              className="px-1.5 py-1.5 rounded bg-muted/60"
            >
              <Text className="text-xs text-muted-foreground font-medium">
                {anterior.peso_utilizado}×{anterior.repeticoes_realizadas}
              </Text>
            </Pressable>
          )
        ) : (
          <Text className="text-xs text-muted-foreground">—</Text>
        )}
      </View>

      {/* kg */}
      <View className="flex-1 px-1">
        <TextInput
          editable={!readOnly}
          value={pesoStr}
          onChangeText={(raw) => {
            setPesoStr(raw);
            onChangeValues(serie, parseNumeric(raw), parseNumeric(repsStr));
          }}
          onBlur={() =>
            onBlurValues(serie, parseNumeric(pesoStr), parseNumeric(repsStr))
          }
          keyboardType="numeric"
          className={`h-11 rounded-md border py-0 px-1 text-center text-base font-bold text-foreground ${
            readOnly
              ? serie.concluida
                ? "border-emerald-300 bg-emerald-50/70"
                : "border-input bg-muted/40"
              : serie.concluida
                ? "border-emerald-300 bg-white"
                : "border-input bg-card"
          }`}
          style={{
            paddingVertical: 0,
            textAlignVertical: "center",
            includeFontPadding: false,
          }}
        />
      </View>

      {/* Reps */}
      <View className="flex-1 px-1">
        <TextInput
          editable={!readOnly}
          value={repsStr}
          onChangeText={(raw) => {
            setRepsStr(raw);
            onChangeValues(serie, parseNumeric(pesoStr), parseNumeric(raw));
          }}
          onBlur={() =>
            onBlurValues(serie, parseNumeric(pesoStr), parseNumeric(repsStr))
          }
          keyboardType="numeric"
          className={`h-11 rounded-md border py-0 px-1 text-center text-base font-bold text-foreground ${
            readOnly
              ? serie.concluida
                ? "border-emerald-300 bg-emerald-50/70"
                : "border-input bg-muted/40"
              : serie.concluida
                ? "border-emerald-300 bg-white"
                : "border-input bg-card"
          }`}
          style={{
            paddingVertical: 0,
            textAlignVertical: "center",
            includeFontPadding: false,
          }}
        />
      </View>

      {/* Check + Excluir */}
      <View className="w-[84px] flex-row items-center justify-end gap-1.5">
        <Pressable
          disabled={readOnly}
          onPress={() =>
            onToggleComplete(
              serie,
              parseNumeric(pesoStr),
              parseNumeric(repsStr)
            )
          }
          className={`h-10 w-10 rounded-md border items-center justify-center ${
            serie.concluida
              ? "border-emerald-600 bg-emerald-600"
              : "border-input bg-card"
          } ${readOnly ? "opacity-85" : ""}`}
        >
          <Check
            size={18}
            color={serie.concluida ? "#ffffff" : "#64748b"}
            strokeWidth={2.5}
          />
        </Pressable>

        {!readOnly && (
          <Pressable
            onPress={() => onDelete(serie.id)}
            className="h-10 w-8 items-center justify-center"
          >
            <Trash2 size={16} color="#ef4444" />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function TreinoDetalheScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "TreinoDetalhe">>();
  const { treinoId, rotinaNome } = route.params;
  const { user, refreshPendingCount } = useAuth();
  const insets = useSafeAreaInsets();

  const {
    syncState,
    lastError,
    mergeWithLocalDraft,
    persistOfflineSnapshot,
    queueSerieUpdate,
    queueExecucaoNotasUpdate,
    queueAnotacoesUpdate,
    createSerieOptimistic,
    deleteSerieOptimistic,
    flushAll,
  } = useWorkoutAutoSync(treinoId, user?.id, refreshPendingCount);

  const [treino, setTreino] = useState<TreinoDetalhe | null>(null);
  const [resumo, setResumo] = useState<TreinoResumo | null>(null);
  const [exercicios, setExercicios] = useState<Exercicio[]>([]);
  const [anotacoes, setAnotacoes] = useState("");
  const [activeTab, setActiveTab] = useState<"execucao" | "resumo">("execucao");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [finishingTreino, setFinishingTreino] = useState(false);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restSecondsByEx, setRestSecondsByEx] = useState<
    Record<string, number>
  >({});
  const [restTimer, setRestTimer] = useState<{
    exercicioNome: string;
    totalSeconds: number;
    remainingSeconds: number;
    finished: boolean;
  } | null>(null);
  const restDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const notifiedTreinoIdRef = useRef<string | null>(null);

  const [addExOpen, setAddExOpen] = useState(false);
  const [exSearch, setExSearch] = useState("");
  const [newExId, setNewExId] = useState("");
  const [newExNotas, setNewExNotas] = useState("");
  const [addingEx, setAddingEx] = useState(false);

  const filteredModalExercicios = useMemo(() => {
    const q = exSearch.trim().toLowerCase();
    if (!q) return exercicios;
    return exercicios.filter(
      (ex) =>
        ex.nome.toLowerCase().includes(q) ||
        (ex.grupo_muscular_principal ?? "").toLowerCase().includes(q)
    );
  }, [exercicios, exSearch]);

  const loadRestPreferences = useCallback(async (execucoes: Execucao[]) => {
    const map: Record<string, number> = {};
    for (const ex of execucoes) {
      try {
        const raw = await AsyncStorage.getItem(
          `coachapp_rest_${ex.exercicio_id}`
        );
        map[ex.exercicio_id] = raw !== null ? Number(raw) : 90;
      } catch {
        map[ex.exercicio_id] = 90;
      }
    }
    setRestSecondsByEx(map);
  }, []);

  const loadAll = useCallback(async () => {
    if (!user?.id) return;
    setError(null);

    try {
      if (isOfflineTreinoId(treinoId)) {
        const [offTreino, cachedExs] = await Promise.all([
          getOfflineWorkoutById(user.id, treinoId),
          getCachedExercicios(),
        ]);
        if (!offTreino) {
          setError("Treino offline não encontrado no armazenamento local.");
          setLoading(false);
          return;
        }
        setTreino(offTreino);
        setAnotacoes(offTreino.anotacoes ?? "");
        setResumo(computeLocalResumo(offTreino));
        setExercicios(cachedExs);
        setNewExId(cachedExs[0]?.id ?? "");
        await loadRestPreferences(offTreino.execucoes);
        if (!offTreino.concluido && notifiedTreinoIdRef.current !== offTreino.id) {
          notifiedTreinoIdRef.current = offTreino.id;
          await showActiveWorkoutNotification(
            offTreino.id,
            offTreino.rotina_nome ?? "Treino Livre"
          );
        }
        setLoading(false);
        return;
      }

      const [tr, res, exs] = await Promise.all([
        treinosService.getTreinoById(treinoId),
        treinosService.getTreinoResumo(treinoId),
        exerciciosService.listExercicios(),
      ]);

      const merged = await mergeWithLocalDraft(tr);
      setTreino(merged);
      setAnotacoes(merged.anotacoes ?? "");
      setResumo(res);
      setExercicios(exs);
      setNewExId(exs[0]?.id ?? "");
      await cacheTreinoDetail(merged);
      await loadRestPreferences(merged.execucoes);
      navigation.setOptions({ title: merged.rotina_nome ?? "Treino Livre" });

      if (!merged.concluido && notifiedTreinoIdRef.current !== merged.id) {
        notifiedTreinoIdRef.current = merged.id;
        await showActiveWorkoutNotification(
          merged.id,
          merged.rotina_nome ?? "Treino Livre"
        );
      }
    } catch (err) {
      const [cachedTr, cachedExs] = await Promise.all([
        getCachedTreinoDetail(treinoId),
        getCachedExercicios(),
      ]);

      if (cachedTr) {
        const merged = await mergeWithLocalDraft(cachedTr);
        setTreino(merged);
        setAnotacoes(merged.anotacoes ?? "");
        setResumo(computeLocalResumo(merged));
        setExercicios(cachedExs);
        setNewExId(cachedExs[0]?.id ?? "");
        await loadRestPreferences(merged.execucoes);
      } else if (!isNetworkError(err)) {
        setError(
          err instanceof ApiError ? err.message : "Erro ao carregar treino."
        );
      } else {
        setError("Treino ainda não está disponível no cache offline.");
      }
    } finally {
      setLoading(false);
    }
  }, [
    treinoId,
    user?.id,
    mergeWithLocalDraft,
    loadRestPreferences,
    navigation,
  ]);

  useEffect(() => {
    if (rotinaNome) {
      navigation.setOptions({ title: rotinaNome });
    }
    void loadAll();
  }, [loadAll, navigation, rotinaNome]);

  // Cronômetro ao vivo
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

    const update = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [treino?.iniciado_em, treino?.concluido, treino?.concluido_em]);

  // Timer de descanso regressivo
  useEffect(() => {
    if (!restTimer || restTimer.finished) return;
    const interval = setInterval(() => {
      setRestTimer((prev) => {
        if (!prev || prev.finished) return prev;
        if (prev.remainingSeconds <= 1) {
          return { ...prev, remainingSeconds: 0, finished: true };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [restTimer?.finished, Boolean(restTimer)]);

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

  async function startRestTimer(exercicioId: string, exercicioNome: string) {
    const seconds = restSecondsByEx[exercicioId] ?? 90;
    if (seconds <= 0) return;
    setRestTimer({
      exercicioNome,
      totalSeconds: seconds,
      remainingSeconds: seconds,
      finished: false,
    });
    await scheduleRestTimerNotification(seconds, exercicioNome);
  }

  async function handleCycleRestOption(exercicioId: string) {
    const current = restSecondsByEx[exercicioId] ?? 90;
    const idx = REST_OPTIONS.findIndex((o) => o.seconds === current);
    const next = REST_OPTIONS[(idx + 1) % REST_OPTIONS.length];
    setRestSecondsByEx((prev) => ({ ...prev, [exercicioId]: next.seconds }));
    await AsyncStorage.setItem(
      `coachapp_rest_${exercicioId}`,
      String(next.seconds)
    ).catch(() => undefined);
  }

  async function handleSwitchTab(nextTab: "execucao" | "resumo") {
    setActiveTab(nextTab);
    if (nextTab === "resumo" && treino) {
      setResumo((prev) => prev ?? computeLocalResumo(treino));
      if (isOfflineTreinoId(treino.id)) {
        setResumo(computeLocalResumo(treino));
        return;
      }
      try {
        await flushAll();
        const res = await treinosService.getTreinoResumo(treino.id);
        setResumo(res);
      } catch {
        setResumo(computeLocalResumo(treino));
      }
    }
  }

  async function handleFinishTreino() {
    if (!treino || treino.concluido || !user?.id) return;
    setFinishingTreino(true);
    setError(null);
    const nowIso = new Date().toISOString();

    try {
      notifiedTreinoIdRef.current = null;
      await cancelActiveWorkoutNotification();
      await cancelRestTimerNotification();
      setRestTimer(null);

      if (isOfflineTreinoId(treino.id)) {
        const finished: TreinoDetalhe = {
          ...treino,
          concluido: true,
          concluido_em: nowIso,
          anotacoes: anotacoes.trim() || null,
        };
        await saveOfflineWorkout(user.id, finished);
        setTreino(finished);
        setResumo(computeLocalResumo(finished));
        await refreshPendingCount();
        return;
      }

      await flushAll();
      try {
        const updated = await treinosService.updateTreino(treino.id, {
          anotacoes: anotacoes.trim() || null,
          concluido: true,
          concluido_em: nowIso,
        });
        setTreino(updated);
        await cacheTreinoDetail(updated);
        const res = await treinosService.getTreinoResumo(treino.id);
        setResumo(res);
      } catch (err) {
        if (isNetworkError(err)) {
          const draft = await readWorkoutDraft(treino.id);
          draft.concluidoUpdate = {
            concluido: true,
            concluido_em: nowIso,
            updatedAt: Date.now(),
          };
          await writeWorkoutDraft(treino.id, draft);
          const localFinished: TreinoDetalhe = {
            ...treino,
            concluido: true,
            concluido_em: nowIso,
            anotacoes: anotacoes.trim() || null,
          };
          setTreino(localFinished);
          await cacheTreinoDetail(localFinished);
          setResumo(computeLocalResumo(localFinished));
          await refreshPendingCount();
        } else {
          throw err;
        }
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao finalizar treino."
      );
    } finally {
      setFinishingTreino(false);
    }
  }

  async function handleAddExercicio() {
    if (!treino || treino.concluido || !newExId || !user?.id) return;
    setAddingEx(true);
    const chosenEx = exercicios.find((e) => e.id === newExId);

    try {
      if (isOfflineTreinoId(treino.id)) {
        const execId = `offline-exec-${Date.now()}`;
        const newExec: Execucao = {
          id: execId,
          treino_id: treino.id,
          exercicio_id: newExId,
          exercicio_nome: chosenEx?.nome ?? "Exercício",
          grupo_muscular_principal: chosenEx?.grupo_muscular_principal ?? null,
          ordem: treino.execucoes.length + 1,
          anotacoes: newExNotas.trim() || null,
          series: [
            {
              id: `offline-serie-${Date.now()}`,
              execucao_id: execId,
              numero_serie: 1,
              peso_utilizado: 0,
              repeticoes_realizadas: 10,
              concluida: false,
              tipo: "normal",
            },
          ],
          series_anteriores: [],
        };
        const updated: TreinoDetalhe = {
          ...treino,
          execucoes: [...treino.execucoes, newExec],
        };
        setTreino(updated);
        await persistOfflineSnapshot(updated);
        setAddExOpen(false);
        setNewExNotas("");
        return;
      }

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
      await loadAll();
      setAddExOpen(false);
      setNewExNotas("");
    } catch (err) {
      Alert.alert(
        "Erro",
        err instanceof ApiError
          ? err.message
          : "Erro ao adicionar exercício."
      );
    } finally {
      setAddingEx(false);
    }
  }

  function handleRemoveExecucao(execId: string) {
    if (!treino || treino.concluido) return;
    Alert.alert("Remover exercício", "Remover este exercício do treino?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          try {
            if (!isOfflineTreinoId(treino.id) && !execId.startsWith("offline-")) {
              await treinosService.removeExecucao(execId);
            }
            const updated: TreinoDetalhe = {
              ...treino,
              execucoes: treino.execucoes.filter((ex) => ex.id !== execId),
            };
            setTreino(updated);
            await persistOfflineSnapshot(updated);
          } catch (err) {
            Alert.alert(
              "Erro",
              err instanceof ApiError
                ? err.message
                : "Erro ao remover execução."
            );
          }
        },
      },
    ]);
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
        let nextSnapshot: TreinoDetalhe | null = null;
        setTreino((prev) => {
          if (!prev) return prev;
          nextSnapshot = {
            ...prev,
            execucoes: prev.execucoes.map((ex) =>
              ex.id === execId
                ? { ...ex, series: [...ex.series, tempSerie] }
                : ex
            ),
          };
          return nextSnapshot;
        });
        return nextSnapshot;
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

  function applyLocalSeriePatch(
    serieId: string,
    patch: Partial<
      Pick<
        SerieExecucao,
        "peso_utilizado" | "repeticoes_realizadas" | "concluida" | "tipo"
      >
    >
  ): TreinoDetalhe | null {
    if (!treino) return null;
    const next: TreinoDetalhe = {
      ...treino,
      execucoes: treino.execucoes.map((ex) => ({
        ...ex,
        series: ex.series.map((s) =>
          s.id === serieId ? { ...s, ...patch } : s
        ),
      })),
    };
    setTreino(next);
    return next;
  }

  function handleChangeSerie(serie: SerieExecucao, peso: number, reps: number) {
    if (treino?.concluido) return;
    const next = applyLocalSeriePatch(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
    });
    void queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: Boolean(serie.concluida),
        tipo: serie.tipo ?? "normal",
      },
      false,
      next ?? undefined
    );
  }

  function handleBlurSerie(serie: SerieExecucao, peso: number, reps: number) {
    if (treino?.concluido) return;
    const next = applyLocalSeriePatch(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
    });
    void queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: Boolean(serie.concluida),
        tipo: serie.tipo ?? "normal",
      },
      true,
      next ?? undefined
    );
  }

  function handleToggleComplete(
    exercicioId: string,
    exercicioNome: string,
    serie: SerieExecucao,
    peso: number,
    reps: number
  ) {
    if (treino?.concluido) return;
    const nextConcluida = !serie.concluida;
    const next = applyLocalSeriePatch(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
      concluida: nextConcluida,
    });
    void queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: nextConcluida,
        tipo: serie.tipo ?? "normal",
      },
      true,
      next ?? undefined
    );

    if (nextConcluida && serie.tipo !== "drop") {
      void startRestTimer(exercicioId, exercicioNome);
    }
  }

  function handleCycleType(serie: SerieExecucao, peso: number, reps: number) {
    if (treino?.concluido) return;
    const idx = SET_TYPE_CYCLE.indexOf(serie.tipo ?? "normal");
    const nextTipo = SET_TYPE_CYCLE[(idx + 1) % SET_TYPE_CYCLE.length];
    const next = applyLocalSeriePatch(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
      tipo: nextTipo,
    });
    void queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: Boolean(serie.concluida),
        tipo: nextTipo,
      },
      true,
      next ?? undefined
    );
  }

  function handleApplyPrevious(
    serie: SerieExecucao,
    peso: number,
    reps: number
  ) {
    if (treino?.concluido) return;
    const next = applyLocalSeriePatch(serie.id, {
      peso_utilizado: peso,
      repeticoes_realizadas: reps,
    });
    void queueSerieUpdate(
      serie.id,
      {
        peso_utilizado: peso,
        repeticoes_realizadas: reps,
        concluida: Boolean(serie.concluida),
        tipo: serie.tipo ?? "normal",
      },
      true,
      next ?? undefined
    );
  }

  function handleDeleteSerie(serieId: string) {
    if (treino?.concluido) return;
    void deleteSerieOptimistic(serieId, (removedId) => {
      if (!treino) return null;
      const next: TreinoDetalhe = {
        ...treino,
        execucoes: treino.execucoes.map((ex) => ({
          ...ex,
          series: ex.series.filter((s) => s.id !== removedId),
        })),
      };
      setTreino(next);
      return next;
    });
  }

  if (loading && !treino) {
    return (
      <View className="flex-1 bg-background items-center justify-center">
        <Text className="text-sm text-muted-foreground">
          Carregando treino...
        </Text>
      </View>
    );
  }

  if (!treino) {
    return (
      <View className="flex-1 bg-background items-center justify-center p-6">
        <Text className="text-sm text-destructive text-center">
          {error ?? "Treino não encontrado."}
        </Text>
      </View>
    );
  }

  const isReadOnly = Boolean(treino.concluido);

  return (
    <View className="flex-1 bg-background">
      <OfflineBanner />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          padding: 16,
          gap: 14,
          paddingBottom: restTimer
            ? Math.max(insets.bottom, 12) + 128
            : Math.max(insets.bottom, 16) + 16,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Status & Ações */}
        <View className="flex-row items-center justify-between flex-wrap gap-2">
          <View className="flex-row items-center gap-2 flex-wrap">
            <Badge
              variant={treino.concluido ? "success" : "secondary"}
              label={treino.concluido ? "Concluído" : "Em andamento"}
            />
            {isReadOnly && <Badge variant="outline" label="Somente leitura" />}

            {syncState === "offline" && (
              <Badge variant="warning">
                <CloudOff size={12} color="#92400e" />
                <Text className="text-[11px] font-semibold text-amber-800">
                  Salvo offline
                </Text>
              </Badge>
            )}
            {syncState === "saving" && (
              <Badge variant="outline">
                <CloudUpload size={12} color="#64748b" />
                <Text className="text-[11px] font-semibold text-muted-foreground">
                  Sincronizando...
                </Text>
              </Badge>
            )}
            {syncState === "synced" && (
              <Badge variant="success">
                <Cloud size={12} color="#065f46" />
                <Text className="text-[11px] font-semibold text-emerald-800">
                  Sincronizado
                </Text>
              </Badge>
            )}
            {syncState === "error" && (
              <Badge variant="destructive">
                <AlertCircle size={12} color="#ffffff" />
                <Text className="text-[11px] font-semibold text-white">
                  Falha sync
                </Text>
              </Badge>
            )}
          </View>

          {!isReadOnly && (
            <View className="flex-row gap-2">
              <Button
                size="sm"
                variant="outline"
                onPress={() => {
                  setExSearch("");
                  setAddExOpen(true);
                }}
              >
                <Plus size={16} color="#0f172a" />
                <Text className="text-sm font-semibold text-foreground">
                  Exercício
                </Text>
              </Button>
              <Button
                size="sm"
                loading={finishingTreino}
                onPress={() => void handleFinishTreino()}
              >
                <CheckCircle2 size={16} color="#ffffff" />
                <Text className="text-sm font-semibold text-primary-foreground">
                  Finalizar
                </Text>
              </Button>
            </View>
          )}
        </View>

        {lastError && (
          <Text className="text-xs text-destructive">{lastError}</Text>
        )}

        {/* Barra de Métricas Ao Vivo Estilo Hevy */}
        <Card>
          <CardContent className="pt-3.5 pb-3.5 flex-row">
            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center gap-1">
                <Clock size={13} color="#0d9468" />
                <Text className="text-xs text-muted-foreground">
                  Duração
                </Text>
              </View>
              <Text className="text-lg font-bold text-foreground">
                {formatSeconds(elapsedSeconds)}
              </Text>
            </View>
            <View className="flex-1 border-x border-border px-3 gap-0.5">
              <Text className="text-xs text-muted-foreground">Volume</Text>
              <Text className="text-lg font-bold text-foreground">
                {liveStats.completedVolume.toLocaleString("pt-BR")} kg
              </Text>
            </View>
            <View className="flex-1 pl-3 gap-0.5">
              <Text className="text-xs text-muted-foreground">Séries</Text>
              <Text className="text-lg font-bold text-foreground">
                {liveStats.completedSets} / {liveStats.totalSets}
              </Text>
            </View>
          </CardContent>
        </Card>

        {/* Anotações gerais (auto-save) */}
        <Card>
          <CardContent className="pt-3 gap-1.5">
            <View className="flex-row justify-between items-center">
              <Label className="mb-0">Anotações do Treino</Label>
              {!isReadOnly && (
                <Text className="text-[11px] text-muted-foreground">
                  Auto-save
                </Text>
              )}
            </View>
            <Textarea
              editable={!isReadOnly}
              value={anotacoes}
              onChangeText={(val) => {
                if (treino.concluido) return;
                setAnotacoes(val);
                const next = { ...treino, anotacoes: val.trim() || null };
                setTreino(next);
                void queueAnotacoesUpdate(val.trim() || null, false, next);
              }}
              onBlur={() => {
                if (treino.concluido) return;
                const next = {
                  ...treino,
                  anotacoes: anotacoes.trim() || null,
                };
                void queueAnotacoesUpdate(anotacoes.trim() || null, true, next);
              }}
              placeholder={
                isReadOnly
                  ? "Sem anotações registradas."
                  : "Sensação de fadiga, ajustes..."
              }
              className={`min-h-[56px] ${isReadOnly ? "bg-muted/40" : ""}`}
            />
          </CardContent>
        </Card>

        {/* Tabs Execução / Resumo */}
        <View className="flex-row rounded-lg bg-muted p-1">
          <Pressable
            onPress={() => void handleSwitchTab("execucao")}
            className="flex-1 items-center py-2.5 rounded-md"
            style={
              activeTab === "execucao"
                ? {
                    backgroundColor: "#ffffff",
                    elevation: 1,
                    shadowColor: "#0f172a",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.08,
                    shadowRadius: 2,
                  }
                : undefined
            }
          >
            <Text
              className={`text-sm font-semibold ${
                activeTab === "execucao"
                  ? "text-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Execução ({treino.execucoes.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleSwitchTab("resumo")}
            className="flex-1 items-center py-2.5 rounded-md"
            style={
              activeTab === "resumo"
                ? {
                    backgroundColor: "#ffffff",
                    elevation: 1,
                    shadowColor: "#0f172a",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.08,
                    shadowRadius: 2,
                  }
                : undefined
            }
          >
            <Text
              className={`text-sm font-semibold ${
                activeTab === "resumo"
                  ? "text-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Resumo & Cálculos
            </Text>
          </Pressable>
        </View>

        {activeTab === "execucao" ? (
          treino.execucoes.length === 0 ? (
            <Card>
              <CardContent className="py-10 items-center gap-3">
                <Text className="text-sm text-muted-foreground text-center">
                  Nenhum exercício adicionado neste treino ainda.
                </Text>
                {!isReadOnly && (
                  <Button
                    size="sm"
                    onPress={() => {
                      setExSearch("");
                      setAddExOpen(true);
                    }}
                  >
                    <Plus size={16} color="#ffffff" />
                    <Text className="text-sm font-semibold text-primary-foreground">
                      Adicionar Exercício
                    </Text>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            treino.execucoes.map((ex) => {
              const restSec = restSecondsByEx[ex.exercicio_id] ?? 90;
              const restLabel =
                REST_OPTIONS.find((o) => o.seconds === restSec)?.label ??
                `${restSec}s`;
              let normalCounter = 0;

              return (
                <Card key={ex.id}>
                  <CardHeader className="gap-2">
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1">
                        <CardTitle>
                          {ex.ordem ? `${ex.ordem}. ` : ""}
                          {ex.exercicio_nome}
                        </CardTitle>
                        <CardDescription>
                          {ex.grupo_muscular_principal ?? "Sem grupo muscular"}
                        </CardDescription>
                      </View>
                      {!isReadOnly && (
                        <View className="flex-row items-center gap-1.5">
                          <Pressable
                            onPress={() =>
                              void handleCycleRestOption(ex.exercicio_id)
                            }
                            className="flex-row items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1"
                          >
                            <Timer size={13} color="#0d9468" />
                            <Text className="text-[11px] font-semibold text-foreground">
                              {restLabel}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => handleRemoveExecucao(ex.id)}
                            className="p-1.5"
                          >
                            <Trash2 size={16} color="#ef4444" />
                          </Pressable>
                        </View>
                      )}
                    </View>

                    {(!isReadOnly || ex.anotacoes) && (
                      <Input
                        editable={!isReadOnly}
                        value={ex.anotacoes ?? ""}
                        onChangeText={(val) => {
                          if (treino.concluido) return;
                          const next: TreinoDetalhe = {
                            ...treino,
                            execucoes: treino.execucoes.map((item) =>
                              item.id === ex.id
                                ? { ...item, anotacoes: val || null }
                                : item
                            ),
                          };
                          setTreino(next);
                          void queueExecucaoNotasUpdate(
                            ex.id,
                            val.trim() || null,
                            false,
                            next
                          );
                        }}
                        onBlur={() => {
                          if (treino.concluido) return;
                          void queueExecucaoNotasUpdate(
                            ex.id,
                            ex.anotacoes?.trim() || null,
                            true,
                            treino
                          );
                        }}
                        placeholder="Notas do exercício..."
                        className={`h-11 text-sm ${
                          isReadOnly ? "bg-muted/40" : "bg-muted/30"
                        }`}
                      />
                    )}
                  </CardHeader>

                  <CardContent className="gap-2">
                    {ex.series.length > 0 && (
                      <>
                        {/* Cabeçalho da Tabela de Séries */}
                        <View className="flex-row items-center pb-1 border-b border-border px-1.5">
                          <Text className="w-11 text-center text-xs font-semibold text-muted-foreground">
                            Série
                          </Text>
                          <Text className="w-20 text-center text-xs font-semibold text-muted-foreground">
                            Anterior
                          </Text>
                          <Text className="flex-1 text-center text-xs font-semibold text-muted-foreground">
                            kg
                          </Text>
                          <Text className="flex-1 text-center text-xs font-semibold text-muted-foreground">
                            Reps
                          </Text>
                          <Text className="w-[84px] text-right text-xs font-semibold text-muted-foreground pr-2">
                            ✓
                          </Text>
                        </View>

                        {ex.series.map((s, idx) => {
                          if ((s.tipo ?? "normal") === "normal") {
                            normalCounter += 1;
                          }
                          const anterior = ex.series_anteriores?.[idx];
                          return (
                            <SerieRowMobile
                              key={s.id}
                              serie={s}
                              normalIndex={normalCounter}
                              anterior={anterior}
                              readOnly={isReadOnly}
                              onChangeValues={handleChangeSerie}
                              onBlurValues={handleBlurSerie}
                              onToggleComplete={(serie, peso, reps) =>
                                handleToggleComplete(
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
                      </>
                    )}

                    {!isReadOnly && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-1"
                        onPress={() => handleAddSerie(ex.id)}
                      >
                        <Plus size={16} color="#0f172a" />
                        <Text className="text-sm font-semibold text-secondary-foreground">
                          Adicionar Série
                        </Text>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )
        ) : resumo ? (
          <View className="gap-3">
            <View className="flex-row flex-wrap gap-3">
              <Card className="w-[48%]">
                <CardHeader className="pb-1">
                  <CardDescription>Volume Total</CardDescription>
                </CardHeader>
                <CardContent>
                  <Text className="text-lg font-bold text-foreground">
                    {resumo.volume_total_kg.toLocaleString("pt-BR")} kg
                  </Text>
                </CardContent>
              </Card>
              <Card className="w-[48%]">
                <CardHeader className="pb-1">
                  <CardDescription>Duração</CardDescription>
                </CardHeader>
                <CardContent>
                  <Text className="text-lg font-bold text-foreground">
                    {resumo.duracao_minutos !== null
                      ? `${resumo.duracao_minutos} min`
                      : "—"}
                  </Text>
                </CardContent>
              </Card>
              <Card className="w-[48%]">
                <CardHeader className="pb-1">
                  <CardDescription>Séries</CardDescription>
                </CardHeader>
                <CardContent>
                  <Text className="text-lg font-bold text-foreground">
                    {resumo.total_series}
                  </Text>
                </CardContent>
              </Card>
              <Card className="w-[48%]">
                <CardHeader className="pb-1">
                  <CardDescription>Repetições</CardDescription>
                </CardHeader>
                <CardContent>
                  <Text className="text-lg font-bold text-foreground">
                    {resumo.total_repeticoes}
                  </Text>
                </CardContent>
              </Card>
            </View>

            <Card>
              <CardHeader>
                <CardTitle>Desempenho por Exercício</CardTitle>
                <CardDescription>Estimativa de 1RM via Epley</CardDescription>
              </CardHeader>
              <CardContent className="gap-2">
                {resumo.por_exercicio.length === 0 ? (
                  <Text className="text-sm text-muted-foreground">
                    Nenhuma série concluída neste treino ainda.
                  </Text>
                ) : (
                  resumo.por_exercicio.map((item) => (
                    <View
                      key={item.exercicio_id}
                      className="py-2 border-b border-border gap-1"
                    >
                      <View className="flex-row items-center justify-between">
                        <Text className="text-sm font-semibold text-foreground">
                          {item.exercicio_nome}
                        </Text>
                        <Badge
                          variant="success"
                          label={`1RM: ${item.melhor_1rm_estimado_kg} kg`}
                        />
                      </View>
                      <Text className="text-xs text-muted-foreground">
                        {item.total_series} séries · {item.total_repeticoes} reps ·
                        Volume {item.volume_kg} kg · Maior carga{" "}
                        {item.maior_carga_kg} kg
                      </Text>
                    </View>
                  ))
                )}
              </CardContent>
            </Card>
          </View>
        ) : null}
      </ScrollView>

      {/* Barra Flutuante do Timer de Descanso */}
      {restTimer && (
        <View
          className="absolute left-3 right-3 rounded-2xl border border-border bg-card"
          style={{
            bottom: Math.max(insets.bottom, 12) + 8,
            elevation: 8,
            shadowColor: "#0f172a",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.12,
            shadowRadius: 8,
          }}
        >
          <View className="p-3 gap-2.5">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2.5 flex-1">
                <View
                  className={`h-9 w-9 rounded-lg items-center justify-center ${
                    restTimer.finished ? "bg-emerald-100" : "bg-accent"
                  }`}
                >
                  <Timer size={18} color="#0d9468" />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-foreground">
                    {restTimer.finished
                      ? "Descanso concluído!"
                      : `Descanso · ${formatSeconds(restTimer.remainingSeconds)}`}
                  </Text>
                  <Text
                    className="text-xs text-muted-foreground"
                    numberOfLines={1}
                  >
                    {restTimer.exercicioNome}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-1.5">
                {!restTimer.finished && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        const next = Math.max(0, restTimer.remainingSeconds - 15);
                        setRestTimer({
                          ...restTimer,
                          remainingSeconds: next,
                          finished: next <= 0,
                        });
                        void scheduleRestTimerNotification(
                          next,
                          restTimer.exercicioNome
                        );
                      }}
                    >
                      -15s
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        const next = restTimer.remainingSeconds + 15;
                        setRestTimer({
                          ...restTimer,
                          totalSeconds: Math.max(restTimer.totalSeconds, next),
                          remainingSeconds: next,
                        });
                        void scheduleRestTimerNotification(
                          next,
                          restTimer.exercicioNome
                        );
                      }}
                    >
                      +15s
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  onPress={() => {
                    setRestTimer(null);
                    void cancelRestTimerNotification();
                  }}
                >
                  <SkipForward size={14} color="#ffffff" />
                  <Text className="text-xs font-semibold text-primary-foreground">
                    {restTimer.finished ? "Fechar" : "Pular"}
                  </Text>
                </Button>
              </View>
            </View>

            <View className="h-2 w-full rounded-full bg-secondary overflow-hidden">
              <View
                className={`h-full rounded-full ${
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
            </View>
          </View>
        </View>
      )}

      {/* Modal Adicionar Exercício */}
      <Modal
        visible={addExOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAddExOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <Card className="rounded-b-none max-h-[90%]">
            <CardHeader>
              <CardTitle>Adicionar Exercício ao Treino</CardTitle>
            </CardHeader>
            <CardContent className="gap-3">
              <Label>Exercício *</Label>
              <Input
                value={exSearch}
                onChangeText={setExSearch}
                placeholder="Buscar exercício..."
              />
              <ScrollView
                className="max-h-64 rounded-lg border border-border p-1.5"
                keyboardShouldPersistTaps="handled"
              >
                {filteredModalExercicios.length === 0 ? (
                  <Text className="text-sm text-muted-foreground text-center py-6">
                    Nenhum exercício encontrado.
                  </Text>
                ) : (
                  filteredModalExercicios.map((ex) => {
                    const selected = ex.id === newExId;
                    return (
                      <Pressable
                        key={ex.id}
                        onPress={() => setNewExId(ex.id)}
                        className={`px-3.5 py-3.5 rounded-lg border-b border-border/50 flex-row items-center justify-between gap-2 ${
                          selected ? "bg-accent" : ""
                        }`}
                      >
                        <View className="flex-1">
                          <Text
                            className={`text-base font-medium ${
                              selected
                                ? "text-accent-foreground"
                                : "text-foreground"
                            }`}
                          >
                            {ex.nome}
                          </Text>
                          {ex.grupo_muscular_principal ? (
                            <Text className="text-xs text-muted-foreground mt-0.5">
                              {ex.grupo_muscular_principal}
                            </Text>
                          ) : null}
                        </View>
                        {selected && <Check size={18} color="#0d9468" />}
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
              <View>
                <Label>Observação (opcional)</Label>
                <Input
                  value={newExNotas}
                  onChangeText={setNewExNotas}
                  placeholder="Ex.: Drop-set na última"
                />
              </View>
            </CardContent>
            <CardFooter
              className="justify-end"
              style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            >
              <Button
                variant="outline"
                size="default"
                onPress={() => setAddExOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                size="default"
                loading={addingEx}
                onPress={() => void handleAddExercicio()}
              >
                Adicionar
              </Button>
            </CardFooter>
          </Card>
        </View>
      </Modal>
    </View>
  );
}
