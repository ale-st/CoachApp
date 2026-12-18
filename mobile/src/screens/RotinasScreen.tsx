import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  ClipboardList,
  Eye,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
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
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useAuth } from "../contexts/AuthContext";
import type { RootStackParamList } from "../navigation/types";
import { ApiError, isNetworkError } from "../services/api";
import { showActiveWorkoutNotification } from "../services/notifications.service";
import {
  buildLocalOfflineWorkout,
  cacheRotinas,
  cacheTreinos,
  findLocalActiveWorkout,
  getCachedRotinas,
  getOfflineWorkouts,
} from "../services/offlineCache.service";
import * as rotinasService from "../services/rotinas.service";
import * as treinosService from "../services/treinos.service";
import type { Rotina } from "../types/api";

export function RotinasScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isOnline, refreshPendingCount } = useAuth();

  const [rotinas, setRotinas] = useState<Rotina[]>([]);
  const [activeTreino, setActiveTreino] = useState<{
    id: string;
    rotina_nome: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Rotina | null>(null);
  const [nome, setNome] = useState("");
  const [saving, setSaving] = useState(false);

  const loadRotinas = useCallback(
    async (isRefresh = false) => {
      if (!user?.id) return;
      if (!isRefresh) setLoading(true);
      setError(null);
      try {
        const [data, treinos, offlineList] = await Promise.all([
          rotinasService.listRotinas(),
          treinosService.listTreinos(),
          getOfflineWorkouts(user.id),
        ]);
        setRotinas(data);
        await Promise.all([
          cacheRotinas(user.id, data),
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
          getCachedRotinas(user.id),
          findLocalActiveWorkout(user.id),
        ]);
        setRotinas(cached);
        setActiveTreino(localActive);
        if (!isNetworkError(err)) {
          setError(
            err instanceof ApiError ? err.message : "Erro ao carregar rotinas."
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
      void loadRotinas();
    }, [loadRotinas])
  );

  function openCreate() {
    setEditing(null);
    setNome("");
    setModalOpen(true);
  }

  function openEdit(rotina: Rotina) {
    setEditing(rotina);
    setNome(rotina.nome);
    setModalOpen(true);
  }

  async function handleSaveRotina() {
    if (!nome.trim()) {
      Alert.alert("Validação", "Informe o nome da rotina.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await rotinasService.updateRotina(editing.id, { nome: nome.trim() });
        setModalOpen(false);
        await loadRotinas(true);
      } else {
        const created = await rotinasService.createRotina({ nome: nome.trim() });
        setModalOpen(false);
        navigation.navigate("RotinaDetalhe", {
          rotinaId: created.id,
          rotinaNome: created.nome,
        });
      }
    } catch (err) {
      Alert.alert(
        "Erro",
        err instanceof ApiError ? err.message : "Erro ao salvar rotina."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(rotina: Rotina) {
    Alert.alert(
      "Excluir rotina",
      `Deseja excluir a rotina "${rotina.nome}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              await rotinasService.removeRotina(rotina.id);
              await loadRotinas(true);
            } catch (err) {
              Alert.alert(
                "Erro",
                err instanceof ApiError
                  ? err.message
                  : "Erro ao excluir rotina."
              );
            }
          },
        },
      ]
    );
  }

  async function handleStartTreino(rotina: Rotina) {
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

    setStartingId(rotina.id);
    setError(null);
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
        // Inicia localmente offline usando os exercícios em cache da rotina!
        const offlineTreino = await buildLocalOfflineWorkout(user.id, rotina);
        await refreshPendingCount();
        await showActiveWorkoutNotification(offlineTreino.id, rotina.nome);
        navigation.navigate("TreinoDetalhe", {
          treinoId: offlineTreino.id,
          rotinaNome: rotina.nome,
        });
      } else {
        setError(
          err instanceof ApiError ? err.message : "Erro ao iniciar treino."
        );
      }
    } finally {
      setStartingId(null);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <OfflineBanner />

      <View className="px-4 pt-4 pb-2 flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text className="text-2xl font-bold text-foreground">Rotinas</Text>
          <Text className="text-sm text-muted-foreground">
            Disponíveis offline para iniciar seus treinos
          </Text>
        </View>
        <Button size="sm" onPress={openCreate} disabled={!isOnline}>
          <Plus size={16} color="#ffffff" />
          <Text className="text-sm font-semibold text-primary-foreground">
            Nova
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
        </View>
      )}

      {error && (
        <View className="mx-4 my-1 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
          <Text className="text-xs text-destructive">{error}</Text>
        </View>
      )}

      <FlatList
        data={rotinas}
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
              void loadRotinas(true);
            }}
          />
        }
        ListEmptyComponent={
          <Card>
            <CardContent className="py-10 items-center gap-2">
              <ClipboardList size={32} color="#94a3b8" />
              <Text className="text-sm text-muted-foreground text-center">
                {loading
                  ? "Carregando rotinas..."
                  : "Nenhuma rotina cadastrada."}
              </Text>
            </CardContent>
          </Card>
        }
        renderItem={({ item }) => (
          <Card>
            <CardHeader>
              <View className="flex-row items-center justify-between gap-2">
                <CardTitle className="flex-1">{item.nome}</CardTitle>
                <Badge
                  variant="secondary"
                  label={`${item.total_exercicios} exercício(s)`}
                />
              </View>
              <CardDescription>
                Criada em {new Date(item.criado_em).toLocaleDateString("pt-BR")}
              </CardDescription>
            </CardHeader>

            <CardContent className="gap-1.5">
              {item.itens.length === 0 ? (
                <Text className="text-xs text-muted-foreground">
                  Nenhum exercício adicionado ao modelo ainda.
                </Text>
              ) : (
                item.itens.slice(0, 4).map((it) => (
                  <View
                    key={it.id}
                    className="flex-row items-center justify-between py-1.5 border-b border-border"
                  >
                    <Text
                      className="text-sm font-medium text-foreground flex-1 pr-2"
                      numberOfLines={1}
                    >
                      {it.ordem}. {it.exercicio_nome}
                    </Text>
                    <Text className="text-sm text-muted-foreground">
                      {it.series_objetivo}×{it.repeticoes_objetivo}
                      {it.carga_objetivo ? ` · ${it.carga_objetivo}kg` : ""}
                    </Text>
                  </View>
                ))
              )}
            </CardContent>

            <CardFooter className="border-t border-border">
              <Button
                size="sm"
                className="flex-1"
                disabled={Boolean(activeTreino)}
                loading={startingId === item.id}
                onPress={() => void handleStartTreino(item)}
              >
                <Play size={16} color="#ffffff" />
                <Text className="text-sm font-semibold text-primary-foreground">
                  Treinar
                </Text>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onPress={() =>
                  navigation.navigate("RotinaDetalhe", {
                    rotinaId: item.id,
                    rotinaNome: item.nome,
                  })
                }
              >
                <Eye size={16} color="#0f172a" />
                <Text className="text-sm font-semibold text-foreground">
                  Modelo
                </Text>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                disabled={!isOnline}
                onPress={() => openEdit(item)}
              >
                <Pencil size={15} color="#0f172a" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                disabled={!isOnline}
                onPress={() => handleDelete(item)}
              >
                <Trash2 size={15} color="#ef4444" />
              </Button>
            </CardFooter>
          </Card>
        )}
      />

      {/* Modal Criar / Renomear Rotina */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-center p-5">
          <Card>
            <CardHeader>
              <CardTitle>
                {editing ? "Renomear Rotina" : "Nova Rotina"}
              </CardTitle>
              <CardDescription>
                Ex.: Treino A - Peito e Tríceps
              </CardDescription>
            </CardHeader>
            <CardContent className="gap-3">
              <View>
                <Label>Nome *</Label>
                <Input
                  value={nome}
                  onChangeText={setNome}
                  placeholder="Nome da rotina"
                />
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
                onPress={() => void handleSaveRotina()}
              >
                Salvar
              </Button>
            </CardFooter>
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
