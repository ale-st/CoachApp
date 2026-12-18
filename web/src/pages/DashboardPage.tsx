import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  Award,
  BarChart3,
  Clock,
  Dumbbell,
  Flame,
  Play,
} from "lucide-react";
import * as treinosService from "@/services/treinos.service";
import { ApiError } from "@/services/api";
import type { TreinoEstatisticas, TreinoListItem } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<TreinoEstatisticas | null>(null);
  const [activeTreino, setActiveTreino] = useState<TreinoListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    Promise.all([
      treinosService.getTreinoEstatisticas(),
      treinosService.listTreinos(),
    ])
      .then(([statsData, treinos]) => {
        setStats(statsData);
        setActiveTreino(treinos.find((t) => !t.concluido) ?? null);
      })
      .catch((err) =>
        setError(
          err instanceof ApiError
            ? err.message
            : "Erro ao carregar estatísticas."
        )
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleStartFreeWorkout() {
    if (activeTreino) {
      navigate(`/treinos/${activeTreino.id}`);
      return;
    }
    setStarting(true);
    try {
      const treino = await treinosService.createTreino({
        anotacoes: "Treino livre iniciado pelo Dashboard",
      });
      navigate(`/treinos/${treino.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao iniciar treino."
      );
      setStarting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Resumo de performance, volume de carga e recordes pessoais calculados pela API.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/rotinas">Gerenciar Rotinas</Link>
          </Button>
          <Button
            onClick={handleStartFreeWorkout}
            disabled={starting || Boolean(activeTreino)}
            title={
              activeTreino
                ? "Finalize o treino em andamento antes de iniciar outro"
                : undefined
            }
          >
            <Play className="h-4 w-4" />
            {starting ? "Iniciando..." : "Iniciar Treino Livre"}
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
                Você só pode ter um treino em andamento por vez.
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
          Calculando estatísticas...
        </div>
      ) : stats ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Treinos Realizados</CardDescription>
                <Activity className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats.treinos_concluidos} / {stats.total_treinos}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Concluídos vs. total registrado
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Volume Total Histórico</CardDescription>
                <Flame className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats.volume_total_historico_kg.toLocaleString("pt-BR")} kg
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Somatório de peso × repetições
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Média por Treino</CardDescription>
                <BarChart3 className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats.media_volume_por_treino_kg.toLocaleString("pt-BR")} kg
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Volume médio por sessão
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Duração Média</CardDescription>
                <Clock className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats.duracao_media_minutos !== null
                    ? `${stats.duracao_media_minutos} min`
                    : "—"}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Entre início e conclusão
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Distribuição Muscular */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Distribuição por Grupo Muscular
                </CardTitle>
                <CardDescription>
                  Percentual do volume histórico trabalhado por grupo
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {stats.distribuicao_grupos_musculares.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Registre treinos com séries para visualizar a distribuição.
                  </p>
                ) : (
                  stats.distribuicao_grupos_musculares.map((item) => (
                    <div key={item.grupo_muscular} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">
                          {item.grupo_muscular}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {item.total_series} séries ·{" "}
                          {item.volume_kg.toLocaleString("pt-BR")} kg (
                          {item.percentual_volume}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-secondary overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{
                            width: `${Math.min(100, item.percentual_volume)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Recordes Pessoais */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">
                      Recordes Pessoais (PRs)
                    </CardTitle>
                    <CardDescription>
                      Maior carga e estimativa de 1RM pela Fórmula de Epley
                    </CardDescription>
                  </div>
                  <Award className="h-5 w-5 text-primary" />
                </div>
              </CardHeader>
              <CardContent>
                {stats.recordes_pessoais.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nenhum recorde registrado ainda.
                  </p>
                ) : (
                  <div className="divide-y">
                    {stats.recordes_pessoais.slice(0, 8).map((rec) => (
                      <div
                        key={rec.exercicio_id}
                        className="flex items-center justify-between py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2 font-medium">
                          <Dumbbell className="h-4 w-4 text-muted-foreground" />
                          <span>{rec.exercicio_nome}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">
                            Carga: {rec.maior_peso_kg} kg
                          </Badge>
                          <Badge variant="success">
                            1RM est.: {rec.melhor_1rm_estimado_kg} kg
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Evolução Recente */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Evolução Recente</CardTitle>
              <CardDescription>
                Últimas sessões de treino registradas (clique para abrir)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stats.evolucao_recente.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Você ainda não possui treinos registrados.
                </p>
              ) : (
                <div className="divide-y">
                  {stats.evolucao_recente.map((ev) => (
                    <Link
                      key={ev.treino_id}
                      to={`/treinos/${ev.treino_id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between py-3 px-2 rounded-md hover:bg-muted/60 transition-colors gap-2"
                    >
                      <div>
                        <p className="font-medium text-sm">{ev.rotina_nome}</p>
                        <p className="text-xs text-muted-foreground">
                          {ev.data
                            ? new Date(ev.data).toLocaleString("pt-BR")
                            : "Data não informada"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">
                          {ev.total_series} séries
                        </Badge>
                        <Badge variant="default">
                          {ev.volume_total_kg.toLocaleString("pt-BR")} kg
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
