import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, Eye, Play, Plus, Trash2 } from "lucide-react";
import * as treinosService from "@/services/treinos.service";
import * as rotinasService from "@/services/rotinas.service";
import { ApiError } from "@/services/api";
import type { Rotina, TreinoListItem } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function TreinosPage() {
  const navigate = useNavigate();
  const [treinos, setTreinos] = useState<TreinoListItem[]>([]);
  const [rotinas, setRotinas] = useState<Rotina[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [rotinaId, setRotinaId] = useState("");
  const [anotacoes, setAnotacoes] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [trs, rots] = await Promise.all([
        treinosService.listTreinos(),
        rotinasService.listRotinas(),
      ]);
      setTreinos(trs);
      setRotinas(rots);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao carregar treinos."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const activeTreino = treinos.find((t) => !t.concluido) ?? null;

  function openNewDialog() {
    if (activeTreino) return;
    setRotinaId("");
    setAnotacoes("");
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleStartTreino(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setCreating(true);
    try {
      const created = await treinosService.createTreino({
        rotina_id: rotinaId || null,
        anotacoes: anotacoes.trim() || null,
        preencher_da_rotina: Boolean(rotinaId),
      });
      setDialogOpen(false);
      navigate(`/treinos/${created.id}`);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Erro ao iniciar treino."
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(t: TreinoListItem) {
    if (!window.confirm("Deseja excluir este registro de treino?")) return;
    try {
      await treinosService.removeTreino(t.id);
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao excluir treino."
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Histórico de Treinos</h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe treinos realizados, séries registradas e volume total.
          </p>
        </div>
        <Button
          onClick={openNewDialog}
          disabled={Boolean(activeTreino)}
          title={
            activeTreino
              ? "Finalize o treino em andamento antes de iniciar outro"
              : undefined
          }
        >
          <Plus className="h-4 w-4" />
          Iniciar Treino
        </Button>
      </div>

      {activeTreino && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold">
                Treino em andamento: {activeTreino.rotina_nome ?? "Treino Livre"}
              </p>
              <p className="text-xs text-muted-foreground">
                Finalize ou exclua o treino atual antes de iniciar outro.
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

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Carregando histórico de treinos...
        </div>
      ) : treinos.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Activity className="h-10 w-10 mx-auto text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              Nenhum treino registrado ainda.
            </p>
            <Button onClick={openNewDialog}>Iniciar primeiro treino</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {treinos.map((t) => (
            <Card key={t.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">
                    {t.rotina_nome ?? "Treino Livre"}
                  </CardTitle>
                  <Badge variant={t.concluido ? "success" : "secondary"}>
                    {t.concluido ? "Concluído" : "Em andamento"}
                  </Badge>
                </div>
                <CardDescription>
                  {t.iniciado_em
                    ? new Date(t.iniciado_em).toLocaleString("pt-BR")
                    : "Data não informada"}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1 space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-md bg-muted/60 p-2.5 text-center">
                  <div>
                    <p className="text-xs text-muted-foreground">Exercícios</p>
                    <p className="font-semibold text-sm">{t.total_exercicios}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Séries</p>
                    <p className="font-semibold text-sm">{t.total_series}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Volume</p>
                    <p className="font-semibold text-sm">
                      {t.volume_total_kg.toLocaleString("pt-BR")} kg
                    </p>
                  </div>
                </div>
                {t.anotacoes && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {t.anotacoes}
                  </p>
                )}
              </CardContent>

              <CardFooter className="gap-2 border-t pt-3">
                <Button variant="outline" size="sm" className="flex-1" asChild>
                  <Link to={`/treinos/${t.id}`}>
                    <Eye className="h-3.5 w-3.5" />
                    {t.concluido ? "Visualizar" : "Continuar Treino"}
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(t)}
                  aria-label="Excluir treino"
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Iniciar Novo Treino</DialogTitle>
            <DialogDescription>
              Escolha uma rotina para preencher os exercícios automaticamente ou deixe vazio para Treino Livre.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleStartTreino} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="treino-rotina">Rotina base (opcional)</Label>
              <select
                id="treino-rotina"
                className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={rotinaId}
                onChange={(e) => setRotinaId(e.target.value)}
              >
                <option value="">Treino Livre (sem rotina)</option>
                {rotinas.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nome} ({r.total_exercicios} exercício(s))
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="treino-notas">Anotações</Label>
              <Textarea
                id="treino-notas"
                value={anotacoes}
                onChange={(e) => setAnotacoes(e.target.value)}
                placeholder="Ex.: Foco em amplitude máxima..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={creating}>
                <Play className="h-4 w-4" />
                {creating ? "Iniciando..." : "Começar Agora"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
