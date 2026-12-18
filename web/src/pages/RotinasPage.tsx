import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ClipboardList,
  Eye,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import * as rotinasService from "@/services/rotinas.service";
import * as treinosService from "@/services/treinos.service";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RotinasPage() {
  const navigate = useNavigate();
  const [rotinas, setRotinas] = useState<Rotina[]>([]);
  const [activeTreino, setActiveTreino] = useState<TreinoListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Rotina | null>(null);
  const [nome, setNome] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);

  async function loadRotinas() {
    setLoading(true);
    setError(null);
    try {
      const [data, treinos] = await Promise.all([
        rotinasService.listRotinas(),
        treinosService.listTreinos(),
      ]);
      setRotinas(data);
      setActiveTreino(treinos.find((t) => !t.concluido) ?? null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao carregar rotinas."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRotinas();
  }, []);

  function openCreate() {
    setEditing(null);
    setNome("");
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(rotina: Rotina) {
    setEditing(rotina);
    setNome(rotina.nome);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!nome.trim()) {
      setFormError("Informe o nome da rotina.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await rotinasService.updateRotina(editing.id, { nome: nome.trim() });
        setDialogOpen(false);
        await loadRotinas();
      } else {
        const created = await rotinasService.createRotina({ nome: nome.trim() });
        setDialogOpen(false);
        navigate(`/rotinas/${created.id}`);
      }
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Erro ao salvar rotina."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(rotina: Rotina) {
    if (!window.confirm(`Deseja excluir a rotina "${rotina.nome}"?`)) return;
    try {
      await rotinasService.removeRotina(rotina.id);
      await loadRotinas();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao excluir rotina."
      );
    }
  }

  async function handleStartTreino(rotina: Rotina) {
    if (activeTreino) {
      navigate(`/treinos/${activeTreino.id}`);
      return;
    }
    setStartingId(rotina.id);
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
      setStartingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rotinas de Treino</h1>
          <p className="text-sm text-muted-foreground">
            Monte suas fichas (Treino A, B, C...) e inicie sessões com preenchimento automático.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Nova Rotina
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
                Finalize o treino atual antes de iniciar uma nova rotina.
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
          Carregando rotinas...
        </div>
      ) : rotinas.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <ClipboardList className="h-10 w-10 mx-auto text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              Você ainda não tem rotinas cadastradas.
            </p>
            <Button onClick={openCreate}>Criar primeira rotina</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rotinas.map((rotina) => (
            <Card key={rotina.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{rotina.nome}</CardTitle>
                  <Badge variant="secondary">
                    {rotina.total_exercicios} exercício(s)
                  </Badge>
                </div>
                <CardDescription>
                  Criada em{" "}
                  {new Date(rotina.criado_em).toLocaleDateString("pt-BR")}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1">
                {rotina.itens.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhum exercício adicionado ao modelo ainda.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-sm">
                    {rotina.itens.slice(0, 4).map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between text-xs border-b last:border-b-0 pb-1"
                      >
                        <span className="font-medium truncate pr-2">
                          {item.ordem}. {item.exercicio_nome}
                        </span>
                        <span className="text-muted-foreground shrink-0">
                          {item.series_objetivo}×{item.repeticoes_objetivo}
                          {item.carga_objetivo ? ` · ${item.carga_objetivo}kg` : ""}
                        </span>
                      </li>
                    ))}
                    {rotina.itens.length > 4 && (
                      <li className="text-xs text-muted-foreground">
                        + {rotina.itens.length - 4} outro(s)...
                      </li>
                    )}
                  </ul>
                )}
              </CardContent>

              <CardFooter className="flex-wrap gap-2 border-t pt-3">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => handleStartTreino(rotina)}
                  disabled={startingId === rotina.id || Boolean(activeTreino)}
                  title={
                    activeTreino
                      ? "Finalize o treino em andamento antes de iniciar outro"
                      : undefined
                  }
                >
                  <Play className="h-3.5 w-3.5" />
                  {startingId === rotina.id ? "Iniciando..." : "Treinar"}
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/rotinas/${rotina.id}`}>
                    <Eye className="h-3.5 w-3.5" />
                    Modelo
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openEdit(rotina)}
                  aria-label="Renomear rotina"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(rotina)}
                  aria-label="Excluir rotina"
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
            <DialogTitle>
              {editing ? "Renomear Rotina" : "Nova Rotina"}
            </DialogTitle>
            <DialogDescription>
              Dê um nome para sua rotina (ex.: Treino A - Peito e Tríceps).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="rotina-nome">Nome *</Label>
              <Input
                id="rotina-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Treino A - Superior"
                required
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
