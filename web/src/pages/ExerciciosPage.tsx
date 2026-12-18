import React, { useEffect, useMemo, useState } from "react";
import {
  Dumbbell,
  Globe,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import * as exerciciosService from "@/services/exercicios.service";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError, getAssetUrl } from "@/services/api";
import type { Exercicio, ExercicioExterno, GrupoMuscular } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
import { Textarea } from "@/components/ui/textarea";

export function ExerciciosPage() {
  const { user } = useAuth();
  const isAdmin = Boolean(user?.admin);

  const [exercicios, setExercicios] = useState<Exercicio[]>([]);
  const [grupos, setGrupos] = useState<GrupoMuscular[]>([]);
  const [search, setSearch] = useState("");
  const [grupoFiltro, setGrupoFiltro] = useState<number | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgVersion, setImgVersion] = useState(() => Date.now());

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Exercicio | null>(null);
  const [detailExercicio, setDetailExercicio] = useState<Exercicio | null>(
    null
  );

  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [grupoPrincipalId, setGrupoPrincipalId] = useState<string>("");
  const [equipamento, setEquipamento] = useState("");
  const [cardio, setCardio] = useState(false);
  const [secundariosIds, setSecundariosIds] = useState<number[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedExternalUrl, setSelectedExternalUrl] = useState<string | null>(
    null
  );
  const [extQuery, setExtQuery] = useState("");
  const [extResults, setExtResults] = useState<ExercicioExterno[]>([]);
  const [extLoading, setExtLoading] = useState(false);
  const [extSearched, setExtSearched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const previewUrl = useMemo(() => {
    if (!selectedFile) return null;
    return URL.createObjectURL(selectedFile);
  }, [selectedFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function loadData(currentSearch = search, currentGrupo = grupoFiltro) {
    setLoading(true);
    setError(null);
    try {
      const [exs, gms] = await Promise.all([
        exerciciosService.listExercicios({
          search: currentSearch,
          grupo_muscular_id: currentGrupo,
        }),
        grupos.length > 0
          ? Promise.resolve(grupos)
          : exerciciosService.listGruposMusculares(),
      ]);
      setExercicios(exs);
      if (grupos.length === 0) setGrupos(gms);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao carregar exercícios."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData("", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openCreateDialog() {
    setEditing(null);
    setNome("");
    setDescricao("");
    setGrupoPrincipalId("");
    setEquipamento("");
    setCardio(false);
    setSecundariosIds([]);
    setSelectedFile(null);
    setSelectedExternalUrl(null);
    setExtQuery("");
    setExtResults([]);
    setExtSearched(false);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEditDialog(ex: Exercicio) {
    setEditing(ex);
    setNome(ex.nome);
    setDescricao(ex.descricao ?? "");
    setGrupoPrincipalId(
      ex.grupo_muscular_id !== null ? String(ex.grupo_muscular_id) : ""
    );
    setEquipamento(ex.equipamento ?? "");
    setCardio(ex.cardio);
    setSecundariosIds(ex.grupos_musculares_secundarios.map((g) => g.id));
    setSelectedFile(null);
    setSelectedExternalUrl(null);
    setExtQuery(ex.nome);
    setExtResults([]);
    setExtSearched(false);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSearchExternal() {
    const query = (extQuery || nome).trim();
    if (!query) return;
    setExtLoading(true);
    setFormError(null);
    try {
      const results = await exerciciosService.searchExerciciosExternos(query, 9);
      setExtResults(results);
      setExtSearched(true);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Erro ao consultar biblioteca externa."
      );
    } finally {
      setExtLoading(false);
    }
  }

  function toggleSecundario(id: number) {
    setSecundariosIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!nome.trim()) {
      setFormError("O nome do exercício é obrigatório.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        grupo_muscular_id: grupoPrincipalId ? Number(grupoPrincipalId) : null,
        equipamento: equipamento.trim() || null,
        cardio,
        musculos_secundarios_ids: secundariosIds,
        imagem: selectedFile,
        imagem_externa_url: selectedFile ? null : selectedExternalUrl,
      };

      if (editing) {
        await exerciciosService.updateExercicio(editing.id, payload);
      } else {
        await exerciciosService.createExercicio(payload);
      }

      setImgVersion(Date.now());
      setDialogOpen(false);
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Erro ao salvar exercício."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveSavedImage() {
    if (!editing) return;
    setSaving(true);
    setFormError(null);
    try {
      await exerciciosService.removeExercicioImage(editing.id);
      setEditing({ ...editing, tem_imagem: false, imagem_url: null });
      setImgVersion(Date.now());
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Erro ao remover imagem."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(ex: Exercicio) {
    if (!window.confirm(`Deseja excluir o exercício "${ex.nome}"?`)) return;
    try {
      await exerciciosService.removeExercicio(ex.id);
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao excluir exercício."
      );
    }
  }

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    loadData(search, grupoFiltro);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Exercícios</h1>
          <p className="text-sm text-muted-foreground">
            Biblioteca de exercícios, grupos musculares e demonstração por imagem.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            Novo Exercício
          </Button>
        )}
      </div>

      {/* Filtros */}
      <form
        onSubmit={handleFilterSubmit}
        className="flex flex-col sm:flex-row gap-3 rounded-lg border bg-card p-3"
      >
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar exercício por nome..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="h-9 rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={grupoFiltro}
          onChange={(e) => {
            const val = e.target.value ? Number(e.target.value) : "";
            setGrupoFiltro(val);
            loadData(search, val);
          }}
        >
          <option value="">Todos os grupos musculares</option>
          {grupos.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nome}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary">
          Filtrar
        </Button>
      </form>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-muted-foreground py-8 text-center">
          Carregando exercícios...
        </div>
      ) : exercicios.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Nenhum exercício encontrado.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {exercicios.map((ex) => {
            const imgSrc = ex.tem_imagem
              ? getAssetUrl(ex.imagem_url, imgVersion)
              : null;

            return (
              <Card
                key={ex.id}
                onClick={() => setDetailExercicio(ex)}
                className="flex flex-col overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
              >
                <div className="h-40 bg-muted flex items-center justify-center overflow-hidden border-b">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={ex.nome}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Dumbbell className="h-10 w-10 text-muted-foreground/50" />
                  )}
                </div>

                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{ex.nome}</CardTitle>
                    {ex.cardio && <Badge variant="success">Cardio</Badge>}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ex.grupo_muscular_principal && (
                      <Badge variant="default">
                        {ex.grupo_muscular_principal}
                      </Badge>
                    )}
                    {ex.equipamento && (
                      <Badge variant="secondary">{ex.equipamento}</Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-2 text-sm text-muted-foreground">
                  <p className="line-clamp-2">
                    {ex.descricao || "Sem descrição informada."}
                  </p>
                  {ex.grupos_musculares_secundarios.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {ex.grupos_musculares_secundarios.map((sec) => (
                        <Badge key={sec.id} variant="outline" className="text-[11px]">
                          +{sec.nome}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] font-medium text-primary pt-1">
                    Clique para ver foto e detalhes
                  </p>
                </CardContent>

                {isAdmin && (
                  <CardFooter
                    className="gap-2 border-t pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => openEditDialog(ex)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(ex)}
                      aria-label={`Excluir ${ex.nome}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </CardFooter>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Detalhes do Exercício (todos os usuários) */}
      <Dialog
        open={Boolean(detailExercicio)}
        onOpenChange={(open) => !open && setDetailExercicio(null)}
      >
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          {detailExercicio && (
            <>
              <DialogHeader>
                <div className="flex items-start justify-between gap-2 pr-6">
                  <DialogTitle className="text-xl">
                    {detailExercicio.nome}
                  </DialogTitle>
                  {detailExercicio.cardio && (
                    <Badge variant="success">Cardio</Badge>
                  )}
                </div>
                <DialogDescription>
                  Detalhes do exercício, imagem demonstrativa e grupos musculares trabalhados.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="rounded-lg border bg-muted flex items-center justify-center overflow-hidden">
                  {detailExercicio.tem_imagem ? (
                    <img
                      src={
                        getAssetUrl(detailExercicio.imagem_url, imgVersion) ??
                        undefined
                      }
                      alt={detailExercicio.nome}
                      className="max-h-80 w-full object-contain"
                    />
                  ) : (
                    <div className="py-12 flex flex-col items-center gap-2 text-muted-foreground">
                      <Dumbbell className="h-12 w-12 opacity-40" />
                      <span className="text-xs">Sem imagem cadastrada</span>
                    </div>
                  )}
                </div>

                {detailExercicio.equipamento && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Equipamento:
                    </span>
                    <Badge variant="secondary">
                      {detailExercicio.equipamento}
                    </Badge>
                  </div>
                )}

                <div className="rounded-lg border bg-muted/30 p-3.5 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Grupos Musculares Trabalhados
                  </p>
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-foreground">
                      Músculo Principal
                    </p>
                    <div>
                      <Badge variant="default">
                        {detailExercicio.grupo_muscular_principal ??
                          "Não informado"}
                      </Badge>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-foreground">
                      Músculos Secundários
                    </p>
                    {detailExercicio.grupos_musculares_secundarios.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {detailExercicio.grupos_musculares_secundarios.map(
                          (sec) => (
                            <Badge key={sec.id} variant="secondary">
                              {sec.nome}
                            </Badge>
                          )
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Nenhum músculo secundário informado.
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Descrição / Execução
                  </p>
                  <p className="text-sm text-foreground whitespace-pre-line">
                    {detailExercicio.descricao || "Sem descrição informada."}
                  </p>
                </div>
              </div>

              <DialogFooter className="gap-2">
                {isAdmin && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const target = detailExercicio;
                      setDetailExercicio(null);
                      openEditDialog(target);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() => setDetailExercicio(null)}
                >
                  Fechar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Criar / Editar (apenas admin) */}
      {isAdmin && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar Exercício" : "Novo Exercício"}
            </DialogTitle>
            <DialogDescription>
              Preencha os detalhes do exercício e, se desejar, envie uma imagem.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="ex-nome">Nome *</Label>
              <Input
                id="ex-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Supino Inclinado"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-grupo">Grupo muscular principal</Label>
                <select
                  id="ex-grupo"
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={grupoPrincipalId}
                  onChange={(e) => setGrupoPrincipalId(e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {grupos.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ex-equip">Equipamento</Label>
                <Input
                  id="ex-equip"
                  value={equipamento}
                  onChange={(e) => setEquipamento(e.target.value)}
                  placeholder="Ex.: barra, halteres, máquina"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ex-desc">Descrição</Label>
              <Textarea
                id="ex-desc"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Instruções de execução ou observações..."
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="ex-cardio"
                type="checkbox"
                checked={cardio}
                onChange={(e) => setCardio(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <Label htmlFor="ex-cardio">Exercício cardiovascular (Cardio)</Label>
            </div>

            <div className="space-y-1.5">
              <Label>Músculos secundários</Label>
              <div className="flex flex-wrap gap-1.5">
                {grupos.map((g) => {
                  const active = secundariosIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleSecundario(g.id)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-card text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {g.nome}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ex-imagem">Imagem (JPEG, PNG, WEBP ou GIF)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="ex-imagem"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-sm font-medium hover:bg-accent"
                >
                  <ImagePlus className="h-4 w-4" />
                  {selectedFile ? selectedFile.name : "Enviar do computador"}
                </label>
                <input
                  id="ex-imagem"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setSelectedFile(f);
                    if (f) setSelectedExternalUrl(null);
                  }}
                />
                {(selectedFile || selectedExternalUrl) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedFile(null);
                      setSelectedExternalUrl(null);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {/* Busca ao vivo na biblioteca open-source free-exercise-db */}
              <div className="rounded-md border bg-muted/30 p-3 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  Buscar foto na biblioteca open-source (free-exercise-db)
                </div>
                <div className="flex gap-2">
                  <Input
                    value={extQuery}
                    onChange={(e) => setExtQuery(e.target.value)}
                    placeholder="Ex.: supino, squat, bench press..."
                    className="h-8 text-xs"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleSearchExternal();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleSearchExternal()}
                    disabled={extLoading}
                  >
                    {extLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    Buscar
                  </Button>
                </div>

                {extResults.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pt-1">
                    {extResults.map((item) => {
                      const thumbUrl = item.imagens[0];
                      const isSelected = selectedExternalUrl === thumbUrl;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedExternalUrl(thumbUrl);
                            setSelectedFile(null);
                          }}
                          className={`flex flex-col items-start rounded-md border p-1.5 text-left transition-colors ${
                            isSelected
                              ? "border-primary bg-accent ring-1 ring-primary"
                              : "border-input bg-card hover:bg-muted"
                          }`}
                        >
                          <img
                            src={thumbUrl}
                            alt={item.nome}
                            className="h-16 w-full rounded object-cover mb-1"
                          />
                          <span className="text-[11px] font-medium line-clamp-1">
                            {item.nome}
                          </span>
                          {item.equipamento && (
                            <span className="text-[10px] text-muted-foreground line-clamp-1">
                              {item.equipamento}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {extSearched && !extLoading && extResults.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Nenhum resultado encontrado. Tente termos em inglês (ex.:
                    bench press, squat, curl).
                  </p>
                )}
              </div>

              {(previewUrl ||
                selectedExternalUrl ||
                (editing?.tem_imagem && editing.imagem_url)) && (
                <div className="mt-2 flex items-center gap-3 rounded-md border p-2 bg-muted/40">
                  <img
                    src={
                      previewUrl ??
                      selectedExternalUrl ??
                      getAssetUrl(editing?.imagem_url ?? null, imgVersion) ??
                      ""
                    }
                    alt="Preview"
                    className="h-16 w-16 rounded object-cover border"
                  />
                  <div className="flex-1 text-xs text-muted-foreground">
                    {previewUrl
                      ? "Nova imagem local pronta para envio"
                      : selectedExternalUrl
                        ? "Foto selecionada da biblioteca externa — será salva no banco ao clicar em Salvar"
                        : "Imagem atual armazenada no banco"}
                  </div>
                  {!previewUrl &&
                    !selectedExternalUrl &&
                    editing?.tem_imagem && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={handleRemoveSavedImage}
                        disabled={saving}
                      >
                        Remover imagem
                      </Button>
                    )}
                </div>
              )}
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
      )}
    </div>
  );
}
