import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Dumbbell, Pencil, Plus, Search, Trash2, X } from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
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
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Input } from "../components/ui/input";
import { useAuth } from "../contexts/AuthContext";
import type { RootStackParamList } from "../navigation/types";
import { ApiError, getAssetUrl, isNetworkError } from "../services/api";
import * as exerciciosService from "../services/exercicios.service";
import {
  cacheExercicios,
  cacheGruposMusculares,
  getCachedExercicios,
  getCachedGruposMusculares,
} from "../services/offlineCache.service";
import type { Exercicio, GrupoMuscular } from "../types/api";

export function ExerciciosScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, logout } = useAuth();
  const isAdmin = Boolean(user?.admin);
  const insets = useSafeAreaInsets();

  const [exercicios, setExercicios] = useState<Exercicio[]>([]);
  const [grupos, setGrupos] = useState<GrupoMuscular[]>([]);
  const [search, setSearch] = useState("");
  const [grupoFiltro, setGrupoFiltro] = useState<number | "">("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgVersion, setImgVersion] = useState(() => Date.now());
  const [detailExercicio, setDetailExercicio] = useState<Exercicio | null>(
    null
  );

  const loadData = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError(null);
    try {
      const [exs, gms] = await Promise.all([
        exerciciosService.listExercicios(),
        exerciciosService.listGruposMusculares(),
      ]);
      setExercicios(exs);
      setGrupos(gms);
      setImgVersion(Date.now());
      await Promise.all([cacheExercicios(exs), cacheGruposMusculares(gms)]);
    } catch (err) {
      const [cachedExs, cachedGms] = await Promise.all([
        getCachedExercicios(),
        getCachedGruposMusculares(),
      ]);
      if (cachedExs.length > 0) setExercicios(cachedExs);
      if (cachedGms.length > 0) setGrupos(cachedGms);

      if (!isNetworkError(err)) {
        setError(
          err instanceof ApiError ? err.message : "Erro ao carregar exercícios."
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const filteredExercicios = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercicios.filter((ex) => {
      if (grupoFiltro !== "" && ex.grupo_muscular_id !== grupoFiltro) {
        return false;
      }
      if (q && !ex.nome.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [exercicios, search, grupoFiltro]);

  function handleDelete(ex: Exercicio) {
    Alert.alert(
      "Excluir exercício",
      `Deseja excluir "${ex.nome}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              await exerciciosService.removeExercicio(ex.id);
              await loadData(true);
            } catch (err) {
              Alert.alert(
                "Erro",
                err instanceof ApiError
                  ? err.message
                  : "Erro ao excluir exercício."
              );
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <OfflineBanner />

      <View className="px-4 pt-4 pb-2 gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-1">
            <Text className="text-2xl font-bold text-foreground">
              Exercícios
            </Text>
            <Text className="text-sm text-muted-foreground">
              Biblioteca de exercícios · toque para ver detalhes
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            {isAdmin && (
              <Button
                size="sm"
                onPress={() => navigation.navigate("ExercicioForm", {})}
              >
                <Plus size={16} color="#ffffff" />
                <Text className="text-sm font-semibold text-primary-foreground">
                  Novo
                </Text>
              </Button>
            )}
            {isAdmin && (
              <Button size="sm" variant="outline" onPress={() => void logout()}>
                Sair
              </Button>
            )}
          </View>
        </View>

        {/* Busca */}
        <View className="relative justify-center">
          <View className="absolute left-3 z-10">
            <Search size={16} color="#64748b" />
          </View>
          <Input
            placeholder="Buscar exercício..."
            value={search}
            onChangeText={setSearch}
            className="pl-9"
          />
        </View>

        {/* Filtro horizontal de grupos musculares (ScrollView horizontal) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
        >
          <Pressable
            onPress={() => setGrupoFiltro("")}
            className={`rounded-full border px-3 py-1.5 ${
              grupoFiltro === ""
                ? "border-primary bg-primary"
                : "border-input bg-card"
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                grupoFiltro === "" ? "text-primary-foreground" : "text-foreground"
              }`}
            >
              Todos
            </Text>
          </Pressable>
          {grupos.map((g) => {
            const active = grupoFiltro === g.id;
            return (
              <Pressable
                key={g.id}
                onPress={() => setGrupoFiltro(active ? "" : g.id)}
                className={`rounded-full border px-3 py-1.5 ${
                  active
                    ? "border-primary bg-primary"
                    : "border-input bg-card"
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    active ? "text-primary-foreground" : "text-foreground"
                  }`}
                >
                  {g.nome}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {error && (
          <View className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
            <Text className="text-xs text-destructive">{error}</Text>
          </View>
        )}
      </View>

      {/* FlatList virtualizada para listagem longa de exercícios */}
      <FlatList
        data={filteredExercicios}
        keyExtractor={(item) => item.id}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 12 }}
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
            <CardContent className="py-10 items-center">
              <Text className="text-sm text-muted-foreground">
                {loading
                  ? "Carregando exercícios..."
                  : "Nenhum exercício encontrado."}
              </Text>
            </CardContent>
          </Card>
        }
        renderItem={({ item }) => {
          const imgSrc = item.tem_imagem
            ? getAssetUrl(item.imagem_url, imgVersion)
            : null;

          return (
            <Card className="overflow-hidden">
              <Pressable
                onPress={() => setDetailExercicio(item)}
                className="active:opacity-90"
              >
                <View className="h-36 bg-muted items-center justify-center border-b border-border">
                  {imgSrc ? (
                    <Image
                      source={{ uri: imgSrc }}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                  ) : (
                    <Dumbbell size={32} color="#94a3b8" />
                  )}
                </View>

                <CardHeader>
                  <View className="flex-row items-start justify-between gap-2">
                    <CardTitle className="flex-1">{item.nome}</CardTitle>
                    {item.cardio && <Badge variant="success" label="Cardio" />}
                  </View>
                  <View className="flex-row flex-wrap gap-1.5 mt-1">
                    {item.grupo_muscular_principal && (
                      <Badge
                        variant="default"
                        label={item.grupo_muscular_principal}
                      />
                    )}
                    {item.equipamento && (
                      <Badge variant="secondary" label={item.equipamento} />
                    )}
                  </View>
                </CardHeader>

                <CardContent className="gap-2">
                  <Text
                    className="text-sm text-muted-foreground"
                    numberOfLines={2}
                  >
                    {item.descricao || "Sem descrição informada."}
                  </Text>
                  {item.grupos_musculares_secundarios.length > 0 && (
                    <View className="flex-row flex-wrap gap-1">
                      {item.grupos_musculares_secundarios.map((sec) => (
                        <Badge
                          key={sec.id}
                          variant="outline"
                          label={`+${sec.nome}`}
                        />
                      ))}
                    </View>
                  )}
                  <Text className="text-xs font-medium text-primary">
                    Toque para expandir foto e músculos
                  </Text>
                </CardContent>
              </Pressable>

              {isAdmin && (
                <CardFooter className="border-t border-border">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onPress={() =>
                      navigation.navigate("ExercicioForm", { exercicio: item })
                    }
                  >
                    <Pencil size={16} color="#0f172a" />
                    <Text className="text-sm font-semibold text-foreground">
                      Editar
                    </Text>
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onPress={() => handleDelete(item)}
                  >
                    <Trash2 size={16} color="#ffffff" />
                  </Button>
                </CardFooter>
              )}
            </Card>
          );
        }}
      />

      {/* Modal Detalhes Expandidos do Exercício */}
      <Modal
        visible={Boolean(detailExercicio)}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailExercicio(null)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <Card className="rounded-b-none max-h-[90%]">
            {detailExercicio && (
              <>
                <CardHeader className="border-b border-border pb-3">
                  <View className="flex-row items-start justify-between gap-2">
                    <CardTitle className="flex-1 text-xl">
                      {detailExercicio.nome}
                    </CardTitle>
                    <Pressable
                      onPress={() => setDetailExercicio(null)}
                      className="p-1.5 rounded-lg bg-muted/60"
                    >
                      <X size={20} color="#64748b" />
                    </Pressable>
                  </View>
                </CardHeader>

                <ScrollView
                  className="px-4 py-3"
                  contentContainerStyle={{ gap: 14, paddingBottom: 12 }}
                >
                  <View className="h-64 w-full rounded-xl bg-muted border border-border items-center justify-center overflow-hidden">
                    {detailExercicio.tem_imagem ? (
                      <Image
                        source={{
                          uri:
                            getAssetUrl(
                              detailExercicio.imagem_url,
                              imgVersion
                            ) ?? undefined,
                        }}
                        className="w-full h-full"
                        resizeMode="contain"
                      />
                    ) : (
                      <View className="items-center gap-2">
                        <Dumbbell size={44} color="#94a3b8" />
                        <Text className="text-sm text-muted-foreground">
                          Sem imagem cadastrada
                        </Text>
                      </View>
                    )}
                  </View>

                  {(detailExercicio.cardio || detailExercicio.equipamento) && (
                    <View className="flex-row flex-wrap gap-2">
                      {detailExercicio.cardio && (
                        <Badge variant="success" label="Cardio" />
                      )}
                      {detailExercicio.equipamento && (
                        <Badge
                          variant="secondary"
                          label={`Equipamento: ${detailExercicio.equipamento}`}
                        />
                      )}
                    </View>
                  )}

                  <View className="rounded-xl border border-border bg-muted/30 p-3.5 gap-3">
                    <Text className="text-xs font-bold uppercase text-muted-foreground">
                      Grupos Musculares Trabalhados
                    </Text>

                    <View className="gap-1.5">
                      <Text className="text-sm font-semibold text-foreground">
                        Músculo Principal
                      </Text>
                      <Badge
                        variant="default"
                        label={
                          detailExercicio.grupo_muscular_principal ??
                          "Não informado"
                        }
                      />
                    </View>

                    <View className="gap-1.5">
                      <Text className="text-sm font-semibold text-foreground">
                        Músculos Secundários
                      </Text>
                      {detailExercicio.grupos_musculares_secundarios.length >
                      0 ? (
                        <View className="flex-row flex-wrap gap-1.5">
                          {detailExercicio.grupos_musculares_secundarios.map(
                            (sec) => (
                              <Badge
                                key={sec.id}
                                variant="secondary"
                                label={sec.nome}
                              />
                            )
                          )}
                        </View>
                      ) : (
                        <Text className="text-sm text-muted-foreground">
                          Nenhum músculo secundário informado.
                        </Text>
                      )}
                    </View>
                  </View>

                  <View className="gap-1.5">
                    <Text className="text-xs font-bold uppercase text-muted-foreground">
                      Descrição / Execução
                    </Text>
                    <Text className="text-sm text-foreground leading-5">
                      {detailExercicio.descricao || "Sem descrição informada."}
                    </Text>
                  </View>
                </ScrollView>

                <CardFooter
                  className="border-t border-border justify-end"
                  style={{ paddingBottom: Math.max(insets.bottom, 12) }}
                >
                  {isAdmin && (
                    <Button
                      variant="outline"
                      size="default"
                      onPress={() => {
                        const target = detailExercicio;
                        setDetailExercicio(null);
                        navigation.navigate("ExercicioForm", {
                          exercicio: target,
                        });
                      }}
                    >
                      <Pencil size={16} color="#0f172a" />
                      <Text className="text-base font-semibold text-foreground">
                        Editar
                      </Text>
                    </Button>
                  )}
                  <Button
                    size="default"
                    onPress={() => setDetailExercicio(null)}
                  >
                    Fechar
                  </Button>
                </CardFooter>
              </>
            )}
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
