import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pencil, Play, Plus, Trash2 } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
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
import { useAuth } from "../contexts/AuthContext";
import type { RootStackParamList } from "../navigation/types";
import { ApiError, isNetworkError } from "../services/api";
import * as exerciciosService from "../services/exercicios.service";
import { showActiveWorkoutNotification } from "../services/notifications.service";
import {
  buildLocalOfflineWorkout,
  cacheTreinos,
  findLocalActiveWorkout,
  getCachedExercicios,
  getCachedRotinas,
  getOfflineWorkouts,
} from "../services/offlineCache.service";
import * as rotinasService from "../services/rotinas.service";
import * as treinosService from "../services/treinos.service";
import type { Exercicio, ModeloDeTreino, Rotina } from "../types/api";

export function RotinaDetalheScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "RotinaDetalhe">>();
  const { rotinaId, rotinaNome } = route.params;
  const { user, isOnline, refreshPendingCount } = useAuth();

  const [rotina, setRotina] = useState<Rotina | null>(null);
  const [exercicios, setExercicios] = useState<Exercicio[]>([]);
  const [activeTreino, setActiveTreino] = useState<{
    id: string;
    rotina_nome: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ModeloDeTreino | null>(null);
  const [exercicioId, setExercicioId] = useState("");
  const [seriesObj, setSeriesObj] = useState("3");
  const [repsObj, setRepsObj] = useState("10");
  const [cargaObj, setCargaObj] = useState("");
  const [ordem, setOrdem] = useState("1");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [rot, exs, treinos, offlineList] = await Promise.all([
        rotinasService.getRotinaById(rotinaId),
        exerciciosService.listExercicios(),
        treinosService.listTreinos(),
        getOfflineWorkouts(user.id),
      ]);
      setRotina(rot);
      setExercicios(exs);
      await cacheTreinos(user.id, treinos);
      const offlineActive = offlineList.find((w) => !w.concluido);
      const remoteActive = treinos.find((t) => !t.concluido);
      setActiveTreino(
        offlineActive
          ? { id: offlineActive.id, rotina_nome: offlineActive.rotina_nome }
          : remoteActive
            ? { id: remoteActive.id, rotina_nome: remoteActive.rotina_nome }
            : null
      );
      navigation.setOptions({ title: rot.nome });
    } catch {
      const [cachedRots, cachedExs, localActive] = await Promise.all([
        getCachedRotinas(user.id),
        getCachedExercicios(),
        findLocalActiveWorkout(user.id),
      ]);
      const found = cachedRots.find((r) => r.id === rotinaId) ?? null;
      setRotina(found);
      setExercicios(cachedExs);
      setActiveTreino(localActive);
      if (found || rotinaNome) {
        navigation.setOptions({ title: found?.nome ?? rotinaNome });
      }
    } finally {
      setLoading(false);
    }
  }, [rotinaId, rotinaNome, user?.id, navigation]);

  useEffect(() => {
    if (rotinaNome) {
      navigation.setOptions({ title: rotinaNome });
    }
  }, [navigation, rotinaNome]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  function openAdd() {
    setEditingItem(null);
    setExercicioId(exercicios[0]?.id ?? "");
    setSeriesObj("3");
    setRepsObj("10");
    setCargaObj("");
    setOrdem(String((rotina?.itens.length ?? 0) + 1));
    setModalOpen(true);
  }

  function openEdit(item: ModeloDeTreino) {
    setEditingItem(item);
    setExercicioId(item.exercicio_id);
    setSeriesObj(String(item.series_objetivo));
    setRepsObj(String(item.repeticoes_objetivo));
    setCargaObj(item.carga_objetivo !== null ? String(item.carga_objetivo) : "");
    setOrdem(String(item.ordem));
    setModalOpen(true);
  }

  async function handleSaveItem() {
    if (!rotina || !exercicioId) return;
    setSaving(true);
    try {
      const payload = {
        exercicio_id: exercicioId,
        series_objetivo: Number(seriesObj) || 3,
        repeticoes_objetivo: Number(repsObj) || 10,
        carga_objetivo: cargaObj.trim() === "" ? null : Number(cargaObj),
        ordem: Number(ordem) || undefined,
      };
      if (editingItem) {
        await rotinasService.updateModelo(editingItem.id, payload);
      } else {
        await rotinasService.createModelo({
          rotina_id: rotina.id,
          ...payload,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      Alert.alert(
        "Erro",
        err instanceof ApiError ? err.message : "Erro ao salvar item."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleRemoveItem(item: ModeloDeTreino) {
    Alert.alert(
      "Remover exercício",
      `Remover "${item.exercicio_nome}" desta rotina?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Remover",
          style: "destructive",
          onPress: async () => {
            try {
              await rotinasService.removeModelo(item.id);
              await loadData();
            } catch (err) {
              Alert.alert(
                "Erro",
                err instanceof ApiError ? err.message : "Erro ao remover item."
              );
            }
          },
        },
      ]
    );
  }

  async function handleStartTreino() {
    if (!rotina || !user?.id) return;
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
    try {
      const treino = await treinosService.createTreino({
        rotina_id: rotina.id,
        preencher_da_rotina: true,
      });
      await showActiveWorkoutNotification(treino.id, rotina.nome);
      navigation.navigate("TreinoDetalhe", {
        treinoId: treino.id,
        rotinaNome: rotina.nome,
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
        const offlineTreino = await buildLocalOfflineWorkout(user.id, rotina);
        await refreshPendingCount();
        await showActiveWorkoutNotification(offlineTreino.id, rotina.nome);
        navigation.navigate("TreinoDetalhe", {
          treinoId: offlineTreino.id,
          rotinaNome: rotina.nome,
        });
      } else {
        Alert.alert(
          "Erro",
          err instanceof ApiError ? err.message : "Erro ao iniciar treino."
        );
      }
    } finally {
      setStarting(false);
    }
  }

  if (loading && !rotina) {
    return (
      <View className="flex-1 bg-background items-center justify-center">
        <Text className="text-sm text-muted-foreground">
          Carregando rotina...
        </Text>
      </View>
    );
  }

  if (!rotina) {
    return (
      <View className="flex-1 bg-background items-center justify-center p-6">
        <Text className="text-sm text-muted-foreground">
          Rotina não encontrada no cache offline.
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
        <View className="flex-row gap-2">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            disabled={!isOnline}
            onPress={openAdd}
          >
            <Plus size={14} color="#0f172a" />
            <Text className="text-xs font-semibold text-foreground">
              Adicionar Exercício
            </Text>
          </Button>
          <Button
            size="sm"
            className="flex-1"
            disabled={Boolean(activeTreino)}
            loading={starting}
            onPress={() => void handleStartTreino()}
          >
            <Play size={14} color="#ffffff" />
            <Text className="text-xs font-semibold text-primary-foreground">
              Iniciar Treino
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

        {rotina.itens.length === 0 ? (
          <Card>
            <CardContent className="py-10 items-center">
              <Text className="text-sm text-muted-foreground text-center">
                Nenhum exercício planejado nesta rotina.
              </Text>
            </CardContent>
          </Card>
        ) : (
          rotina.itens.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <View className="flex-row items-center justify-between gap-2">
                  <CardTitle className="flex-1">
                    {item.ordem}. {item.exercicio_nome}
                  </CardTitle>
                  {item.grupo_muscular_principal && (
                    <Badge
                      variant="secondary"
                      label={item.grupo_muscular_principal}
                    />
                  )}
                </View>
                <CardDescription>
                  Meta: {item.series_objetivo} séries ×{" "}
                  {item.repeticoes_objetivo} reps
                  {item.carga_objetivo !== null
                    ? ` · ${item.carga_objetivo} kg`
                    : ""}
                </CardDescription>
              </CardHeader>
              {isOnline && (
                <CardFooter className="justify-end border-t border-border pt-2 pb-2">
                  <Button
                    size="icon"
                    variant="ghost"
                    onPress={() => openEdit(item)}
                  >
                    <Pencil size={15} color="#0f172a" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onPress={() => handleRemoveItem(item)}
                  >
                    <Trash2 size={15} color="#ef4444" />
                  </Button>
                </CardFooter>
              )}
            </Card>
          ))
        )}
      </ScrollView>

      {/* Modal Adicionar / Editar Exercício do Modelo */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <Card className="rounded-b-none max-h-[85%]">
            <CardHeader>
              <CardTitle>
                {editingItem ? "Editar Exercício" : "Adicionar Exercício"}
              </CardTitle>
            </CardHeader>
            <CardContent className="gap-3">
              <Label>Exercício *</Label>
              <ScrollView className="max-h-40 rounded-lg border border-border p-1.5">
                {exercicios.map((ex) => {
                  const selected = ex.id === exercicioId;
                  return (
                    <Pressable
                      key={ex.id}
                      onPress={() => setExercicioId(ex.id)}
                      className={`px-3 py-2 rounded-md ${
                        selected ? "bg-accent" : ""
                      }`}
                    >
                      <Text
                        className={`text-xs font-medium ${
                          selected
                            ? "text-accent-foreground"
                            : "text-foreground"
                        }`}
                      >
                        {ex.nome}
                        {ex.grupo_muscular_principal
                          ? ` (${ex.grupo_muscular_principal})`
                          : ""}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Label>Séries</Label>
                  <Input
                    value={seriesObj}
                    onChangeText={setSeriesObj}
                    keyboardType="numeric"
                  />
                </View>
                <View className="flex-1">
                  <Label>Repetições</Label>
                  <Input
                    value={repsObj}
                    onChangeText={setRepsObj}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Label>Carga alvo (kg)</Label>
                  <Input
                    value={cargaObj}
                    onChangeText={setCargaObj}
                    keyboardType="numeric"
                    placeholder="Opcional"
                  />
                </View>
                <View className="flex-1">
                  <Label>Ordem</Label>
                  <Input
                    value={ordem}
                    onChangeText={setOrdem}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </CardContent>
            <CardFooter className="justify-end">
              <Button
                variant="outline"
                size="sm"
                onPress={() => setModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                loading={saving}
                onPress={() => void handleSaveItem()}
              >
                Salvar
              </Button>
            </CardFooter>
          </Card>
        </View>
      </Modal>
    </View>
  );
}
