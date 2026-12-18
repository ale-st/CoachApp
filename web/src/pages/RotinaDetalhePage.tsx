import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Play, Plus, Trash2 } from "lucide-react";
import * as rotinasService from "@/services/rotinas.service";
import * as exerciciosService from "@/services/exercicios.service";
import * as treinosService from "@/services/treinos.service";
import { ApiError } from "@/services/api";
import type {
  Exercicio,
  ModeloDeTreino,
  Rotina,
  TreinoListItem,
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

export function RotinaDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [rotina, setRotina] = useState<Rotina | null>(null);
  const [exercicios, setExercicios] = useState<Exercicio[]>([]);
  const [activeTreino, setActiveTreino] = useState<TreinoListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ModeloDeTreino | null>(null);
  const [exercicioId, setExercicioId] = useState("");
  const [seriesObj, setSeriesObj] = useState("3");
  const [repsObj, setRepsObj] = useState("10");
  const [cargaObj, setCargaObj] = useState("");
  const [ordem, setOrdem] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadData() {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [rot, exs, treinos] = await Promise.all([
        rotinasService.getRotinaById(id),
        exercicios.length > 0
          ? Promise.resolve(exercicios)
          : exerciciosService.listExercicios(),
        treinosService.listTreinos(),
      ]);
      setRotina(rot);
      setActiveTreino(treinos.find((t) => !t.concluido) ?? null);
      if (exercicios.length === 0) setExercicios(exs);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao carregar rotina."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function openAddDialog() {
    setEditingItem(null);
    setExercicioId(exercicios[0]?.id ?? "");
    setSeriesObj("3");
    setRepsObj("10");
    setCargaObj("");
    setOrdem(String((rotina?.itens.length ?? 0) + 1));
    setFormError(null);
    setDialogOpen(true);
  }

  function openEditDialog(item: ModeloDeTreino) {
    setEditingItem(item);
    setExercicioId(item.exercicio_id);
    setSeriesObj(String(item.series_objetivo));
    setRepsObj(String(item.repeticoes_objetivo));
    setCargaObj(item.carga_objetivo !== null ? String(item.carga_objetivo) : "");
    setOrdem(String(item.ordem));
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rotina) return;
    setFormError(null);

    if (!exercicioId) {
      setFormError("Selecione um exercício.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        exercicio_id: exercicioId,
        series_objetivo: Number(seriesObj),
        repeticoes_objetivo: Number(repsObj),
        carga_objetivo: cargaObj === "" ? null : Number(cargaObj),
        ordem: ordem ? Number(ordem) : undefined,
      };

      if (editingItem) {
        await rotinasService.updateModelo(editingItem.id, payload);
      } else {
        await rotinasService.createModelo({
          rotina_id: rotina.id,
          ...payload,
        });
      }

      setDialogOpen(false);
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Erro ao salvar item do modelo."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveItem(item: ModeloDeTreino) {
    if (!window.confirm(`Remover "${item.exercicio_nome}" desta rotina?`)) return;
    try {
      await rotinasService.removeModelo(item.id);
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao remover item."
      );
    }
  }

  async function handleStartTreino() {
    if (!rotina) return;
    if (activeTreino) {
      navigate(`/treinos/${activeTreino.id}`);
      return;
    }
    setStarting(true);
    try {
      const treino = await treinosService.createTreino({
        rotina_id: rotina.id,
        preencher_da_rotina: true,
      });
      navigate(`/treinos/${treino.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao iniciar treino."
      );
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        Carregando detalhes da rotina...
      </div>
    );
  }

  if (!rotina) {
    return (
      <div className="space-y-4">
        <Button variant="outline" asChild>
          <Link to="/rotinas">
            <ArrowLeft className="h-4 w-4" />
            Voltar para Rotinas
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/rotinas"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para Rotinas
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{rotina.nome}</h1>
          <p className="text-sm text-muted-foreground">
            Modelo de treino: defina exercícios, séries, repetições e cargas alvo.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={openAddDialog}>
            <Plus className="h-4 w-4" />
            Adicionar Exercício
          </Button>
          <Button
            onClick={handleStartTreino}
            disabled={starting || Boolean(activeTreino)}
            title={
              activeTreino
                ? "Finalize o treino em andamento antes de iniciar outro"
                : undefined
            }
          >
            <Play className="h-4 w-4" />
            {starting ? "Iniciando..." : "Iniciar Treino"}
          </Button>
        </div>
      </div>

      {activeTreino && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold">
                Treino em andamento: {activeTreino.rotina_nome ?? "Treino Livre"}
              </p>
              <p className="text-xs text-muted-foreground">
                Finalize o treino atual antes de iniciar outro.
              </p>
            </div>
            <Button size="sm" asChild>
              <Link to={`/treinos/${activeTreino.id}`}>
                <Play className="h-3.5 w-3.5" />
                Continuar Treino
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Exercícios Planejados</CardTitle>
          <CardDescription>
            {rotina.itens.length} item(ns) ordenados no modelo desta rotina
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rotina.itens.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Nenhum exercício adicionado ainda. Clique em "Adicionar Exercício".
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3">Ordem</th>
                    <th className="py-2 pr-3">Exercício</th>
                    <th className="py-2 pr-3">Grupo</th>
                    <th className="py-2 pr-3">Séries</th>
                    <th className="py-2 pr-3">Reps</th>
                    <th className="py-2 pr-3">Carga Alvo</th>
                    <th className="py-2 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rotina.itens.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3 font-medium">#{item.ordem}</td>
                      <td className="py-3 pr-3 font-medium">
                        {item.exercicio_nome}
                      </td>
                      <td className="py-3 pr-3">
                        {item.grupo_muscular_principal ? (
                          <Badge variant="secondary">
                            {item.grupo_muscular_principal}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 pr-3">{item.series_objetivo}</td>
                      <td className="py-3 pr-3">{item.repeticoes_objetivo}</td>
                      <td className="py-3 pr-3">
                        {item.carga_objetivo !== null
                          ? `${item.carga_objetivo} kg`
                          : "—"}
                      </td>
                      <td className="py-3 text-right space-x-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(item)}
                          aria-label="Editar modelo"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveItem(item)}
                          aria-label="Remover modelo"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Editar Exercício na Rotina" : "Adicionar Exercício"}
            </DialogTitle>
            <DialogDescription>
              Defina as metas de séries, repetições e carga para este exercício.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="mod-ex">Exercício *</Label>
              <select
                id="mod-ex"
                className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={exercicioId}
                onChange={(e) => setExercicioId(e.target.value)}
                required
              >
                <option value="">Selecione...</option>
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

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mod-series">Séries objetivo *</Label>
                <Input
                  id="mod-series"
                  type="number"
                  min={1}
                  value={seriesObj}
                  onChange={(e) => setSeriesObj(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mod-reps">Repetições objetivo *</Label>
                <Input
                  id="mod-reps"
                  type="number"
                  min={1}
                  value={repsObj}
                  onChange={(e) => setRepsObj(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mod-carga">Carga alvo (kg)</Label>
                <Input
                  id="mod-carga"
                  type="number"
                  min={0}
                  value={cargaObj}
                  onChange={(e) => setCargaObj(e.target.value)}
                  placeholder="Opcional"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mod-ordem">Ordem</Label>
                <Input
                  id="mod-ordem"
                  type="number"
                  min={1}
                  value={ordem}
                  onChange={(e) => setOrdem(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
