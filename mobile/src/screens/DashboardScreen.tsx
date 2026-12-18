import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Activity,
  Award,
  BarChart3,
  Clock,
  Dumbbell,
  Flame,
  Play,
} from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { OfflineBanner } from "../components/OfflineBanner";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { useAuth } from "../contexts/AuthContext";
import type { RootStackParamList } from "../navigation/types";
import { ApiError, isNetworkError } from "../services/api";
import { showActiveWorkoutNotification } from "../services/notifications.service";
import {
  buildLocalOfflineWorkout,
  cacheEstatisticas,
  cacheTreinos,
  findLocalActiveWorkout,
  getCachedEstatisticas,
  getOfflineWorkouts,
} from "../services/offlineCache.service";
import * as treinosService from "../services/treinos.service";
import type { TreinoEstatisticas } from "../types/api";

export function DashboardScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, refreshPendingCount } = useAuth();

  const [stats, setStats] = useState<TreinoEstatisticas | null>(null);
  const [activeTreino, setActiveTreino] = useState<{
    id: string;
    rotina_nome: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const loadStats = useCallback(
    async (isRefresh = false) => {
      if (!user?.id) return;
      if (!isRefresh) setLoading(true);
      setError(null);

      try {
        const [data, treinos, offlineList] = await Promise.all([
          treinosService.getTreinoEstatisticas(),
          treinosService.listTreinos(),
          getOfflineWorkouts(user.id),
        ]);
        setStats(data);
        await Promise.all([
          cacheEstatisticas(user.id, data),
          cacheTreinos(user.id, treinos),
        ]);

        const offlineActive = offlineList.find((w) => !w.concluido);
        const remoteActive = treinos.find((t) => !t.concluido);
        setActiveTreino(
          offlineActive
            ? { id: offlineActive.id, rotina_nome: offlineActive.rotina_nome }
            : remoteActive
              ? { id: remoteActive.id, rotina_nome: remoteActive.rotina_nome }
              : null
        );
      } catch (err) {
        const [cached, localActive] = await Promise.all([
          getCachedEstatisticas(user.id),
          findLocalActiveWorkout(user.id),
        ]);
        if (cached) {
          setStats(cached);
        }
        setActiveTreino(localActive);
        if (!isNetworkError(err)) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Erro ao carregar estatísticas."
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.id]
  );

  useFocusEffect(
    useCallback(() => {
      void loadStats();
    }, [loadStats])
  );

  async function handleStartFreeWorkout() {
    if (!user?.id) return;
    const currentActive =
      activeTreino ?? (await findLocalActiveWorkout(user.id));
    if (currentActive) {
      setActiveTreino(currentActive);
      Alert.alert(
        "Treino em andamento",
        "Você já possui um treino em andamento. Finalize ou exclua o atual antes de iniciar outro.",
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Continuar treino",
            onPress: () =>
              navigation.navigate("TreinoDetalhe", {
                treinoId: currentActive.id,
                rotinaNome: currentActive.rotina_nome ?? "Treino Livre",
              }),
          },
        ]
      );
      return;
    }

    setStarting(true);
    setError(null);
    try {
      const treino = await treinosService.createTreino({
        anotacoes: "Treino livre iniciado pelo Mobile",
      });
      await showActiveWorkoutNotification(treino.id, "Treino Livre");
      navigation.navigate("TreinoDetalhe", {
        treinoId: treino.id,
        rotinaNome: "Treino Livre",
      });
    } catch (err) {
      if (isNetworkError(err)) {
        const localActive = await findLocalActiveWorkout(user.id);
        if (localActive) {
          setActiveTreino(localActive);
          Alert.alert(
            "Treino em andamento",
            "Já existe um treino em andamento salvo localmente.",
            [
              {
                text: "Continuar treino",
                onPress: () =>
                  navigation.navigate("TreinoDetalhe", {
                    treinoId: localActive.id,
                    rotinaNome: localActive.rotina_nome ?? "Treino Livre",
                  }),
              },
            ]
          );
          return;
        }
        const offlineTreino = await buildLocalOfflineWorkout(
          user.id,
          null,
          "Treino livre offline"
        );
        await refreshPendingCount();
        await showActiveWorkoutNotification(offlineTreino.id, "Treino Livre");
        navigation.navigate("TreinoDetalhe", {
          treinoId: offlineTreino.id,
          rotinaNome: "Treino Livre",
        });
      } else {
        setError(
          err instanceof ApiError ? err.message : "Erro ao iniciar treino."
        );
      }
    } finally {
      setStarting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <OfflineBanner />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadStats(true);
            }}
          />
        }
      >
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1">
            <Text className="text-2xl font-bold text-foreground">
              Dashboard
            </Text>
            <Text className="text-sm text-muted-foreground mt-0.5">
              Olá, {user?.nome} · Performance e evolução
            </Text>
          </View>
          <Button
            size="sm"
            disabled={Boolean(activeTreino)}
            onPress={() => void handleStartFreeWorkout()}
            loading={starting}
          >
            <Play size={16} color="#ffffff" />
            <Text className="text-sm font-semibold text-primary-foreground">
              Treino Livre
            </Text>
          </Button>
        </View>

        {activeTreino && (
          <Card className="border-primary/40 bg-primary/5">
            <CardContent className="py-3 flex-row items-center justify-between gap-3">
              <View className="flex-1">
                <Text className="text-xs font-bold text-foreground">
                  Treino em andamento
                </Text>
                <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                  {activeTreino.rotina_nome ?? "Treino Livre"}
                </Text>
              </View>
              <Button
                size="sm"
                onPress={() =>
                  navigation.navigate("TreinoDetalhe", {
                    treinoId: activeTreino.id,
                    rotinaNome: activeTreino.rotina_nome ?? "Treino Livre",
                  })
                }
              >
                <Play size={13} color="#ffffff" />
                <Text className="text-xs font-semibold text-primary-foreground">
                  Continuar
                </Text>
              </Button>
            </CardContent>
          </Card>
        )}

        {error && (
          <View className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
            <Text className="text-xs text-destructive">{error}</Text>
          </View>
        )}

        {loading && !stats ? (
          <Text className="text-sm text-muted-foreground text-center py-8">
            Carregando estatísticas...
          </Text>
        ) : stats ? (
          <>
            {/* KPIs 2x2 */}
            <View className="flex-row flex-wrap gap-3">
              <Card className="w-[48%]">
                <CardHeader className="flex-row items-center justify-between pb-1">
                  <CardDescription>Treinos</CardDescription>
                  <Activity size={15} color="#0d9468" />
                </CardHeader>
                <CardContent>
                  <Text className="text-xl font-bold text-foreground">
                    {stats.treinos_concluidos} / {stats.total_treinos}
                  </Text>
                </CardContent>
              </Card>

              <Card className="w-[48%]">
                <CardHeader className="flex-row items-center justify-between pb-1">
                  <CardDescription>Volume Total</CardDescription>
                  <Flame size={15} color="#0d9468" />
                </CardHeader>
                <CardContent>
                  <Text className="text-xl font-bold text-foreground">
                    {stats.volume_total_historico_kg.toLocaleString("pt-BR")} kg
                  </Text>
                </CardContent>
              </Card>

              <Card className="w-[48%]">
                <CardHeader className="flex-row items-center justify-between pb-1">
                  <CardDescription>Média / Treino</CardDescription>
                  <BarChart3 size={15} color="#0d9468" />
                </CardHeader>
                <CardContent>
                  <Text className="text-xl font-bold text-foreground">
                    {stats.media_volume_por_treino_kg.toLocaleString("pt-BR")}{" "}
                    kg
                  </Text>
                </CardContent>
              </Card>

              <Card className="w-[48%]">
                <CardHeader className="flex-row items-center justify-between pb-1">
                  <CardDescription>Duração Média</CardDescription>
                  <Clock size={15} color="#0d9468" />
                </CardHeader>
                <CardContent>
                  <Text className="text-xl font-bold text-foreground">
                    {stats.duracao_media_minutos !== null
                      ? `${stats.duracao_media_minutos} min`
                      : "—"}
                  </Text>
                </CardContent>
              </Card>
            </View>

            {/* Distribuição Muscular */}
            <Card>
              <CardHeader>
                <CardTitle>Distribuição por Grupo Muscular</CardTitle>
                <CardDescription>
                  Percentual do volume histórico trabalhado
                </CardDescription>
              </CardHeader>
              <CardContent className="gap-3">
                {stats.distribuicao_grupos_musculares.length === 0 ? (
                  <Text className="text-xs text-muted-foreground">
                    Registre treinos com séries para visualizar a distribuição.
                  </Text>
                ) : (
                  stats.distribuicao_grupos_musculares.map((item) => (
                    <View key={item.grupo_muscular} className="gap-1">
                      <View className="flex-row justify-between items-center">
                        <Text className="text-xs font-semibold text-foreground">
                          {item.grupo_muscular}
                        </Text>
                        <Text className="text-[11px] text-muted-foreground">
                          {item.total_series} séries ·{" "}
                          {item.volume_kg.toLocaleString("pt-BR")} kg (
                          {item.percentual_volume}%)
                        </Text>
                      </View>
                      <View className="h-2.5 w-full rounded-full bg-secondary overflow-hidden">
                        <View
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${Math.min(100, item.percentual_volume)}%`,
                          }}
                        />
                      </View>
                    </View>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Recordes Pessoais */}
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <View>
                  <CardTitle>Recordes Pessoais (PRs)</CardTitle>
                  <CardDescription>
                    Maior carga e 1RM estimado (Epley)
                  </CardDescription>
                </View>
                <Award size={18} color="#0d9468" />
              </CardHeader>
              <CardContent className="gap-2">
                {stats.recordes_pessoais.length === 0 ? (
                  <Text className="text-xs text-muted-foreground">
                    Nenhum recorde registrado ainda.
                  </Text>
                ) : (
                  stats.recordes_pessoais.slice(0, 6).map((rec) => (
                    <View
                      key={rec.exercicio_id}
                      className="flex-row items-center justify-between py-2 border-b border-border last:border-b-0"
                    >
                      <View className="flex-row items-center gap-2 flex-1 pr-2">
                        <Dumbbell size={14} color="#64748b" />
                        <Text
                          className="text-xs font-medium text-foreground flex-1"
                          numberOfLines={1}
                        >
                          {rec.exercicio_nome}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <Badge
                          variant="secondary"
                          label={`${rec.maior_peso_kg}kg`}
                        />
                        <Badge
                          variant="success"
                          label={`1RM ${rec.melhor_1rm_estimado_kg}kg`}
                        />
                      </View>
                    </View>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Evolução Recente */}
            <Card>
              <CardHeader>
                <CardTitle>Evolução Recente</CardTitle>
                <CardDescription>
                  Toque para abrir os detalhes do treino
                </CardDescription>
              </CardHeader>
              <CardContent className="gap-2">
                {stats.evolucao_recente.length === 0 ? (
                  <Text className="text-xs text-muted-foreground">
                    Você ainda não possui treinos registrados.
                  </Text>
                ) : (
                  stats.evolucao_recente.map((ev) => (
                    <Pressable
                      key={ev.treino_id}
                      onPress={() =>
                        navigation.navigate("TreinoDetalhe", {
                          treinoId: ev.treino_id,
                          rotinaNome: ev.rotina_nome,
                        })
                      }
                      className="flex-row items-center justify-between py-2.5 border-b border-border active:bg-muted/50"
                    >
                      <View className="flex-1 pr-2">
                        <Text className="text-sm font-medium text-foreground">
                          {ev.rotina_nome}
                        </Text>
                        <Text className="text-[11px] text-muted-foreground">
                          {ev.data
                            ? new Date(ev.data).toLocaleString("pt-BR")
                            : "Sem data"}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <Badge
                          variant="outline"
                          label={`${ev.total_series} séries`}
                        />
                        <Badge
                          variant="default"
                          label={`${ev.volume_total_kg} kg`}
                        />
                      </View>
                    </Pressable>
                  ))
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
