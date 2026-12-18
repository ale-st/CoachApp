import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Activity, Check, Eye, Play, Plus, Trash2 } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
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
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { useAuth } from "../contexts/AuthContext";
import type { RootStackParamList } from "../navigation/types";
import { ApiError, isNetworkError } from "../services/api";
import {
  cancelActiveWorkoutNotification,
  showActiveWorkoutNotification,
} from "../services/notifications.service";
import {
  buildLocalOfflineWorkout,
  cacheRotinas,
  cacheTreinos,
  findLocalActiveWorkout,
  getCachedRotinas,
  getCachedTreinos,
  getOfflineWorkouts,
  isOfflineTreinoId,
  offlineWorkoutToListItem,
  removeOfflineWorkout,
} from "../services/offlineCache.service";
import * as rotinasService from "../services/rotinas.service";
import * as treinosService from "../services/treinos.service";
import type { Rotina, TreinoListItem } from "../types/api";

export function TreinosScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, refreshPendingCount } = useAuth();
  const insets = useSafeAreaInsets();

  const [treinos, setTreinos] = useState<TreinoListItem[]>([]);
  const [rotinas, setRotinas] = useState<Rotina[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRotinaId, setSelectedRotinaId] = useState<string>("");
  const [anotacoes, setAnotacoes] = useState("");
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!user?.id) return;
      if (!isRefresh) setLoading(true);
      setError(null);

      const offlineList = await getOfflineWorkouts(user.id);
      const offlineItems = offlineList.map(offlineWorkoutToListItem);

      try {
        const [trs, rots] = await Promise.all([
          treinosService.listTreinos(),
          rotinasService.listRotinas(),
        ]);
        setTreinos([...offlineItems, ...trs]);
        setRotinas(rots);
        await Promise.all([
          cacheTreinos(user.id, trs),
          cacheRotinas(user.id, rots),
        ]);
      } catch (err) {
        const [cachedTrs, cachedRots] = await Promise.all([
          getCachedTreinos(user.id),
          getCachedRotinas(user.id),
        ]);
        setTreinos([...offlineItems, ...cachedTrs]);
        setRotinas(cachedRots);
        if (!isNetworkError(err)) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Erro ao carregar histórico de treinos."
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
      void loadData();
    }, [loadData])
  );

  const activeTreino = treinos.find((t) => !t.concluido) ?? null;

  async function handleStartTreino() {
    if (!user?.id) return;
    const currentActive =
      activeTreino ?? (await findLocalActiveWorkout(user.id));
    if (currentActive) {
      setModalOpen(false);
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

    setCreating(true);
    const chosenRotina =
      rotinas.find((r) => r.id === selectedRotinaId) ?? null;

    try {
      const created = await treinosService.createTreino({
        rotina_id: chosenRotina?.id ?? null,
        anotacoes: anotacoes.trim() || null,
        preencher_da_rotina: Boolean(chosenRotina),
      });
      setModalOpen(false);
      await showActiveWorkoutNotification(
        created.id,
        created.rotina_nome ?? "Treino Livre"
      );
      navigation.navigate("TreinoDetalhe", {
        treinoId: created.id,
        rotinaNome: created.rotina_nome ?? "Treino Livre",
      });
    } catch (err) {
      if (isNetworkError(err)) {
        const localActive = await findLocalActiveWorkout(user.id);
        if (localActive) {
          setModalOpen(false);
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
          chosenRotina,
          anotacoes.trim() || null
        );
        await refreshPendingCount();
        setModalOpen(false);
        await showActiveWorkoutNotification(
          offlineTreino.id,
          offlineTreino.rotina_nome ?? "Treino Livre"
        );
        navigation.navigate("TreinoDetalhe", {
          treinoId: offlineTreino.id,
          rotinaNome: offlineTreino.rotina_nome ?? "Treino Livre",
        });
      } else {
        Alert.alert(
          "Erro",
          err instanceof ApiError ? err.message : "Erro ao iniciar treino."
        );
      }
    } finally {
      setCreating(false);
    }
  }

  function handleDelete(t: TreinoListItem) {
    if (!user?.id) return;
    Alert.alert("Excluir treino", "Deseja excluir este registro de treino?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            if (isOfflineTreinoId(t.id)) {
              await removeOfflineWorkout(user.id, t.id);
              await refreshPendingCount();
            } else {
              await treinosService.removeTreino(t.id);
            }
            if (!t.concluido) {
              await cancelActiveWorkoutNotification();
            }
            await loadData(true);
          } catch (err) {
            Alert.alert(
              "Erro",
              err instanceof ApiError ? err.message : "Erro ao excluir treino."
            );
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <OfflineBanner />

      <View className="px-4 pt-4 pb-2 flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text className="text-2xl font-bold text-foreground">Treinos</Text>
          <Text className="text-sm text-muted-foreground">
            Histórico e execução offline/online
          </Text>
        </View>
        <Button
          size="sm"
          disabled={Boolean(activeTreino)}
          onPress={() => {
            if (activeTreino) return;
            setSelectedRotinaId("");
            setAnotacoes("");
            setModalOpen(true);
          }}
        >
          <Plus size={16} color="#ffffff" />
          <Text className="text-sm font-semibold text-primary-foreground">
            Iniciar
          </Text>
        </Button>
      </View>

      {activeTreino && (
        <View className="mx-4 my-1">
          <Card className="border-primary/40 bg-primary/5">
            <CardContent className="py-3 flex-row items-center justify-between gap-3">
              <View className="flex-1">
                <Text className="text-xs font-bold text-foreground">
                  Treino em andamento
                </Text>
                <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                  {activeTreino.rotina_nome ?? "Treino Livre"} · Finalize antes de iniciar outro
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
        </View>
      )}

      {error && (
        <View className="mx-4 my-1 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
          <Text className="text-xs text-destructive">{error}</Text>
        </View>
      )}

      <FlatList
        data={treinos}
        keyExtractor={(item) => item.id}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadData(true);
            }}
          />
        }
        ListEmptyComponent={
          <Card>
            <CardContent className="py-10 items-center gap-2">
              <Activity size={32} color="#94a3b8" />
              <Text className="text-sm text-muted-foreground">
                {loading
                  ? "Carregando treinos..."
                  : "Nenhum treino registrado ainda."}
              </Text>
            </CardContent>
          </Card>
        }
        renderItem={({ item }) => (
          <Card>
            <CardHeader>
              <View className="flex-row items-start justify-between gap-2">
                <CardTitle className="flex-1">
                  {item.rotina_nome ?? "Treino Livre"}
                </CardTitle>
                <View className="flex-row gap-1.5">
                  {item.isOfflinePending && (
                    <Badge variant="warning" label="Offline" />
                  )}
                  <Badge
                    variant={item.concluido ? "success" : "secondary"}
                    label={item.concluido ? "Concluído" : "Em andamento"}
                  />
                </View>
              </View>
              <CardDescription>
                {item.iniciado_em
                  ? new Date(item.iniciado_em).toLocaleString("pt-BR")
                  : "Sem data"}
              </CardDescription>
            </CardHeader>

            <CardContent className="gap-2">
              <View className="flex-row rounded-lg bg-muted/60 p-3">
                <View className="flex-1 items-center">
                  <Text className="text-xs text-muted-foreground">
                    Exercícios
                  </Text>
                  <Text className="text-base font-bold text-foreground">
                    {item.total_exercicios}
                  </Text>
                </View>
                <View className="flex-1 items-center border-x border-border">
                  <Text className="text-xs text-muted-foreground">
                    Séries
                  </Text>
                  <Text className="text-base font-bold text-foreground">
                    {item.total_series}
                  </Text>
                </View>
                <View className="flex-1 items-center">
                  <Text className="text-xs text-muted-foreground">
                    Volume
                  </Text>
                  <Text className="text-base font-bold text-foreground">
                    {item.volume_total_kg.toLocaleString("pt-BR")} kg
                  </Text>
                </View>
              </View>
              {item.anotacoes && (
                <Text
                  className="text-sm text-muted-foreground"
                  numberOfLines={2}
                >
                  {item.anotacoes}
                </Text>
              )}
            </CardContent>

            <CardFooter className="border-t border-border">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onPress={() =>
                  navigation.navigate("TreinoDetalhe", {
                    treinoId: item.id,
                    rotinaNome: item.rotina_nome ?? "Treino Livre",
                  })
                }
              >
                <Eye size={16} color="#0f172a" />
                <Text className="text-sm font-semibold text-foreground">
                  {item.concluido ? "Visualizar" : "Continuar Treino"}
                </Text>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onPress={() => handleDelete(item)}
              >
                <Trash2 size={15} color="#ef4444" />
              </Button>
            </CardFooter>
          </Card>
        )}
      />

      {/* Modal Iniciar Treino */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <Card className="rounded-b-none">
            <CardHeader>
              <CardTitle>Iniciar Novo Treino</CardTitle>
              <CardDescription>
                Escolha uma rotina (mesmo offline) ou inicie um Treino Livre.
              </CardDescription>
            </CardHeader>
            <CardContent className="gap-3">
              <Label>Rotina base</Label>
              <ScrollView
                className="max-h-60 rounded-lg border border-border p-1.5"
                keyboardShouldPersistTaps="handled"
              >
                <Pressable
                  onPress={() => setSelectedRotinaId("")}
                  className={`px-3.5 py-3.5 rounded-lg border-b border-border/50 flex-row items-center justify-between gap-2 ${
                    selectedRotinaId === "" ? "bg-accent" : ""
                  }`}
                >
                  <Text
                    className={`text-base font-semibold flex-1 ${
                      selectedRotinaId === ""
                        ? "text-accent-foreground"
                        : "text-foreground"
                    }`}
                  >
                    Treino Livre (sem rotina)
                  </Text>
                  {selectedRotinaId === "" && (
                    <Check size={18} color="#0d9468" />
                  )}
                </Pressable>
                {rotinas.map((r) => {
                  const active = selectedRotinaId === r.id;
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => setSelectedRotinaId(r.id)}
                      className={`px-3.5 py-3.5 rounded-lg border-b border-border/50 flex-row items-center justify-between gap-2 ${
                        active ? "bg-accent" : ""
                      }`}
                    >
                      <View className="flex-1">
                        <Text
                          className={`text-base font-medium ${
                            active ? "text-accent-foreground" : "text-foreground"
                          }`}
                        >
                          {r.nome}
                        </Text>
                        <Text className="text-xs text-muted-foreground mt-0.5">
                          {r.total_exercicios} exercício(s)
                        </Text>
                      </View>
                      {active && <Check size={18} color="#0d9468" />}
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View>
                <Label>Anotações (opcional)</Label>
                <Textarea
                  value={anotacoes}
                  onChangeText={setAnotacoes}
                  placeholder="Ex.: Foco em progressão de carga..."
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
                onPress={() => setModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                size="default"
                loading={creating}
                onPress={() => void handleStartTreino()}
              >
                <Play size={16} color="#ffffff" />
                <Text className="text-base font-semibold text-primary-foreground">
                  Começar
                </Text>
              </Button>
            </CardFooter>
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
