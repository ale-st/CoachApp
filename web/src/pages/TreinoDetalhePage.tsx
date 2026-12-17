import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import * as treinosService from "@/services/treinos.service";
import * as exerciciosService from "@/services/exercicios.service";
import { ApiError } from "@/services/api";
import {
  useWorkoutAutoSync,
  type SerieSyncStatus,
} from "@/hooks/useWorkoutAutoSync";
import type {
  Exercicio,
  SerieExecucao,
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

function SerieRow({
  serie,
  syncStatus,
  onChangeValues,
  onBlurValues,
  onDelete,
}: {
  serie: SerieExecucao;
  syncStatus?: SerieSyncStatus;
  onChangeValues: (serieId: string, peso: number, reps: number) => void;
  onBlurValues: (serieId: string, peso: number, reps: number) => void;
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

  // Sincroniza o estado local dos inputs quando a série vem do banco/merge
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
    onChangeValues(serie.id, parseNumeric(raw), parseNumeric(repsStr));
  }

  function handleRepsChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    setRepsStr(raw);
    onChangeValues(serie.id, parseNumeric(pesoStr), parseNumeric(raw));
  }

  function handleBlur() {
    onBlurValues(serie.id, parseNumeric(pesoStr), parseNumeric(repsStr));
  }

  return (
    <tr className="border-b last:border-b-0">
      <td className="py-2 pr-3 text-sm font-medium">#{serie.numero_serie}</td>
      <td className="py-2 pr-3 w-32">
        <Input
          type="number"
          min={0}
          value={pesoStr}
          onChange={handlePesoChange}
          onBlur={handleBlur}
          className="h-8"
          aria-label={`Peso série ${serie.numero_serie}`}
        />
      </td>
      <td className="py-2 pr-3 w-32">
        <Input
          type="number"
          min={0}
          value={repsStr}
          onChange={handleRepsChange}
          onBlur={handleBlur}
          className="h-8"
          aria-label={`Repetições série ${serie.numero_serie}`}
        />
      </td>
      <td className="py-2 text-right">
        <div className="inline-flex items-center justify-end gap-2">
          <span
            className="inline-flex items-center justify-center w-5 h-5"
            title={
              syncStatus === "syncing" || syncStatus === "pending"
                ? "Salvo localmente · enviando..."
                : syncStatus === "error"
                  ? "Falha ao enviar para o servidor"
                  : "Sincronizado"
            }
          >
            {syncStatus === "syncing" || syncStatus === "pending" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
            ) : syncStatus === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 text-destructive" />
            ) : (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            )}
          </span>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => onDelete(serie.id)}
            aria-label="Remover série"
          >
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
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
    seriesSyncMap,
    mergeWithLocalDraft,
    queueSerieUpdate,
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
    setAnotacoes(value);
    setTreino((prev) =>
      prev ? { ...prev, anotacoes: value.trim() || null } : prev
    );
    queueAnotacoesUpdate(value.trim() || null, false);
  }

  function handleAnotacoesBlur() {
    queueAnotacoesUpdate(anotacoes.trim() || null, true);
  }

  async function handleFinishTreino() {
    if (!treino) return;
    setFinishingTreino(true);
    setError(null);
    try {
      await flushAll();
      const updated = await treinosService.updateTreino(treino.id, {
        anotacoes: anotacoes.trim() || null,
        concluido: true,
      });
      setTreino(updated);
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
    if (!treino || !newExId) return;
    setAddingEx(true);
    setError(null);
    try {
      const createdExec = await treinosService.createExecucao({
        treino_id: treino.id,
        exercicio_id: newExId,
        anotacoes: newExNotas.trim() || null,
        series: [
          { numero_serie: 1, peso_utilizado: 0, repeticoes_realizadas: 10 },
        ],
      });
      setTreino((prev) =>
        prev
          ? { ...prev, execucoes: [...prev.execucoes, createdExec] }
          : prev
      );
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
    if (!treino) return;
    const exec = treino.execucoes.find((item) => item.id === execId);
    if (!exec) return;

    const lastSerie = exec.series[exec.series.length - 1];
    const nextNum =
      exec.series.reduce(
        (max, s) => (s.numero_serie > max ? s.numero_serie : max),
        0
      ) + 1;

    const initialValues = {
      peso_utilizado: lastSerie?.peso_utilizado ?? 0,
      repeticoes_realizadas: lastSerie?.repeticoes_realizadas ?? 10,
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

  function updateLocalSerie(serieId: string, peso: number, reps: number) {
    setTreino((prev) =>
      prev
        ? {
            ...prev,
            execucoes: prev.execucoes.map((ex) => ({
              ...ex,
              series: ex.series.map((s) =>
                s.id === serieId
                  ? {
                      ...s,
                      peso_utilizado: peso,
                      repeticoes_realizadas: reps,
                    }
                  : s
              ),
            })),
          }
        : prev
    );
  }

  function handleChangeSerie(serieId: string, peso: number, reps: number) {
    updateLocalSerie(serieId, peso, reps);
    queueSerieUpdate(serieId, peso, reps, false);
  }

  function handleBlurSerie(serieId: string, peso: number, reps: number) {
    updateLocalSerie(serieId, peso, reps);
    queueSerieUpdate(serieId, peso, reps, true);
  }

  function handleDeleteSerie(serieId: string) {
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

  return (
    <div className="space-y-6">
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
          <p className="text-xs text-muted-foreground">
            Iniciado em:{" "}
            {treino.iniciado_em
              ? new Date(treino.iniciado_em).toLocaleString("pt-BR")
              : "—"}
            {treino.concluido_em
              ? ` · Concluído em: ${new Date(
                  treino.concluido_em
                ).toLocaleString("pt-BR")}`
              : ""}
          </p>
          {lastError && (
            <p className="text-xs text-destructive">{lastError}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setAddExOpen(true)}>
            <Plus className="h-4 w-4" />
            Adicionar Exercício
          </Button>
          {!treino.concluido && (
            <Button onClick={handleFinishTreino} disabled={finishingTreino}>
              <CheckCircle2 className="h-4 w-4" />
              {finishingTreino ? "Finalizando..." : "Finalizar Treino"}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Anotações (auto-save) */}
      <Card>
        <CardContent className="pt-5 space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="treino-anotacoes">Anotações do Treino</Label>
            <span className="text-xs text-muted-foreground">
              Salvamento automático
            </span>
          </div>
          <Textarea
            id="treino-anotacoes"
            value={anotacoes}
            onChange={(e) => handleAnotacoesChange(e.target.value)}
            onBlur={handleAnotacoesBlur}
            placeholder="Como foi o treino, sensação de fadiga, ajustes para a próxima sessão..."
            className="min-h-[60px]"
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
                <Button onClick={() => setAddExOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Adicionar Exercício
                </Button>
              </CardContent>
            </Card>
          ) : (
            treino.execucoes.map((ex) => (
              <Card key={ex.id}>
                <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      {ex.ordem ? `${ex.ordem}. ` : ""}
                      {ex.exercicio_nome}
                    </CardTitle>
                    <CardDescription>
                      {ex.grupo_muscular_principal ?? "Sem grupo muscular"}
                      {ex.anotacoes ? ` · ${ex.anotacoes}` : ""}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleAddSerie(ex.id)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Série
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleRemoveExecucao(ex.id)}
                      aria-label="Remover exercício do treino"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {ex.series.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Nenhuma série registrada. Clique em "+ Série".
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-left text-xs text-muted-foreground">
                            <th className="py-2 pr-3">Série</th>
                            <th className="py-2 pr-3">Peso (kg)</th>
                            <th className="py-2 pr-3">Repetições</th>
                            <th className="py-2 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ex.series.map((s) => (
                            <SerieRow
                              key={s.id}
                              serie={s}
                              syncStatus={seriesSyncMap[s.id]}
                              onChangeValues={handleChangeSerie}
                              onBlurValues={handleBlurSerie}
                              onDelete={handleDeleteSerie}
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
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
                      Sem dados de exercícios neste treino.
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
