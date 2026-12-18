import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as ImagePicker from "expo-image-picker";
import { Globe, ImagePlus, Search, Trash2, X } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import type { RootStackParamList } from "../navigation/types";
import { ApiError, getAssetUrl } from "../services/api";
import type { SelectedImageFile } from "../services/auth.service";
import * as exerciciosService from "../services/exercicios.service";
import { getCachedGruposMusculares } from "../services/offlineCache.service";
import type { ExercicioExterno, GrupoMuscular } from "../types/api";

export function ExercicioFormScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ExercicioForm">>();
  const editing = route.params?.exercicio ?? null;

  const [grupos, setGrupos] = useState<GrupoMuscular[]>([]);
  const [nome, setNome] = useState(editing?.nome ?? "");
  const [descricao, setDescricao] = useState(editing?.descricao ?? "");
  const [grupoPrincipalId, setGrupoPrincipalId] = useState<number | null>(
    editing?.grupo_muscular_id ?? null
  );
  const [equipamento, setEquipamento] = useState(editing?.equipamento ?? "");
  const [cardio, setCardio] = useState(Boolean(editing?.cardio ?? false));
  const [secundariosIds, setSecundariosIds] = useState<number[]>(
    editing?.grupos_musculares_secundarios.map((g) => g.id) ?? []
  );

  const [selectedFile, setSelectedFile] = useState<SelectedImageFile | null>(
    null
  );
  const [selectedExternalUrl, setSelectedExternalUrl] = useState<string | null>(
    null
  );
  const [extQuery, setExtQuery] = useState(editing?.nome ?? "");
  const [extResults, setExtResults] = useState<ExercicioExterno[]>([]);
  const [extLoading, setExtLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({
      title: editing ? "Editar Exercício" : "Novo Exercício",
    });

    exerciciosService
      .listGruposMusculares()
      .then(setGrupos)
      .catch(async () => {
        const cached = await getCachedGruposMusculares();
        setGrupos(cached);
      });
  }, [editing, navigation]);

  function toggleSecundario(id: number) {
    setSecundariosIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handlePickImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permissão necessária",
        "Permita acesso à galeria para escolher uma imagem."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.6,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const normalizedUri =
        Platform.OS === "android" &&
        !asset.uri.startsWith("file://") &&
        !asset.uri.startsWith("content://")
          ? `file://${asset.uri}`
          : asset.uri;
      const cleanName = (
        asset.fileName ?? `exercicio-${Date.now()}.jpg`
      ).replace(/\s+/g, "_");
      setSelectedFile({
        uri: normalizedUri,
        name: cleanName,
        mimeType: asset.mimeType ?? "image/jpeg",
      });
      setSelectedExternalUrl(null);
    }
  }

  async function handleSearchExternal() {
    const q = (extQuery || nome).trim();
    if (!q) return;
    setExtLoading(true);
    setError(null);
    try {
      const list = await exerciciosService.searchExerciciosExternos(q, 9);
      setExtResults(list);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Erro ao consultar biblioteca externa."
      );
    } finally {
      setExtLoading(false);
    }
  }

  async function handleRemoveSavedImage() {
    if (!editing) return;
    setSaving(true);
    try {
      await exerciciosService.removeExercicioImage(editing.id);
      navigation.goBack();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao remover imagem."
      );
      setSaving(false);
    }
  }

  async function handleSubmit() {
    setError(null);
    if (!nome.trim()) {
      setError("O nome do exercício é obrigatório.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        grupo_muscular_id: grupoPrincipalId,
        equipamento: equipamento.trim() || null,
        cardio,
        musculos_secundarios_ids: secundariosIds,
        imagemFile: selectedFile,
        imagem_externa_url: selectedFile ? null : selectedExternalUrl,
      };

      if (editing) {
        await exerciciosService.updateExercicio(editing.id, payload);
      } else {
        await exerciciosService.createExercicio(payload);
      }
      navigation.goBack();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao salvar exercício."
      );
    } finally {
      setSaving(false);
    }
  }

  const currentImgPreview =
    selectedFile?.uri ??
    selectedExternalUrl ??
    (editing?.tem_imagem ? getAssetUrl(editing.imagem_url) : null);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-background"
    >
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14 }}
        keyboardShouldPersistTaps="handled"
      >
        {error && (
          <View className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
            <Text className="text-xs text-destructive">{error}</Text>
          </View>
        )}

        <Card>
          <CardContent className="pt-4 gap-4">
            <View>
              <Label>Nome *</Label>
              <Input
                value={nome}
                onChangeText={setNome}
                placeholder="Ex.: Supino Inclinado"
              />
            </View>

            <View>
              <Label>Equipamento</Label>
              <Input
                value={equipamento}
                onChangeText={setEquipamento}
                placeholder="Ex.: barra, halteres, máquina"
              />
            </View>

            <View>
              <Label>Descrição</Label>
              <Textarea
                value={descricao}
                onChangeText={setDescricao}
                placeholder="Instruções de execução..."
              />
            </View>

            <View className="flex-row items-center justify-between py-1">
              <Text className="text-sm font-medium text-foreground">
                Exercício cardiovascular (Cardio)
              </Text>
              <Switch value={cardio} onValueChange={setCardio} />
            </View>

            <View>
              <Label>Grupo muscular principal</Label>
              <View className="flex-row flex-wrap gap-1.5">
                {grupos.map((g) => {
                  const active = grupoPrincipalId === g.id;
                  return (
                    <Pressable
                      key={g.id}
                      onPress={() =>
                        setGrupoPrincipalId(active ? null : g.id)
                      }
                      className={`rounded-full border px-3 py-1 ${
                        active
                          ? "border-primary bg-primary"
                          : "border-input bg-card"
                      }`}
                    >
                      <Text
                        className={`text-xs font-medium ${
                          active ? "text-primary-foreground" : "text-foreground"
                        }`}
                      >
                        {g.nome}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View>
              <Label>Músculos secundários</Label>
              <View className="flex-row flex-wrap gap-1.5">
                {grupos.map((g) => {
                  const active = secundariosIds.includes(g.id);
                  return (
                    <Pressable
                      key={g.id}
                      onPress={() => toggleSecundario(g.id)}
                      className={`rounded-full border px-3 py-1 ${
                        active
                          ? "border-primary bg-accent"
                          : "border-input bg-card"
                      }`}
                    >
                      <Text
                        className={`text-xs font-medium ${
                          active ? "text-accent-foreground" : "text-muted-foreground"
                        }`}
                      >
                        {g.nome}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </CardContent>
        </Card>

        {/* Seção de Imagem + Busca Externa free-exercise-db */}
        <Card>
          <CardContent className="pt-4 gap-3">
            <Label>Imagem do Exercício</Label>

            <View className="flex-row items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onPress={() => void handlePickImage()}
              >
                <ImagePlus size={15} color="#0f172a" />
                <Text className="text-xs font-semibold text-foreground">
                  Escolher da Galeria
                </Text>
              </Button>
              {(selectedFile || selectedExternalUrl) && (
                <Button
                  variant="ghost"
                  size="icon"
                  onPress={() => {
                    setSelectedFile(null);
                    setSelectedExternalUrl(null);
                  }}
                >
                  <X size={16} color="#0f172a" />
                </Button>
              )}
            </View>

            <View className="rounded-lg border border-border bg-muted/40 p-3 gap-2">
              <View className="flex-row items-center gap-1.5">
                <Globe size={14} color="#0d9468" />
                <Text className="text-xs font-semibold text-foreground">
                  Buscar foto (free-exercise-db)
                </Text>
              </View>

              <View className="flex-row gap-2">
                <Input
                  value={extQuery}
                  onChangeText={setExtQuery}
                  placeholder="Ex.: supino, squat, curl..."
                  className="flex-1"
                />
                <Button
                  size="default"
                  variant="secondary"
                  loading={extLoading}
                  onPress={() => void handleSearchExternal()}
                >
                  <Search size={16} color="#0f172a" />
                  <Text className="text-sm font-semibold text-foreground">
                    Buscar
                  </Text>
                </Button>
              </View>

              {extResults.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingTop: 4 }}
                >
                  {extResults.map((item) => {
                    const thumb = item.imagens[0];
                    const selected = selectedExternalUrl === thumb;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          setSelectedExternalUrl(thumb);
                          setSelectedFile(null);
                        }}
                        className={`w-28 rounded-lg border p-1.5 ${
                          selected
                            ? "border-primary bg-accent"
                            : "border-border bg-card"
                        }`}
                      >
                        <Image
                          source={{ uri: thumb }}
                          className="w-full h-16 rounded mb-1"
                          resizeMode="cover"
                        />
                        <Text
                          className="text-[11px] font-medium text-foreground"
                          numberOfLines={1}
                        >
                          {item.nome}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>

            {currentImgPreview && (
              <View className="flex-row items-center gap-3 rounded-lg border border-border p-2 bg-muted/30">
                <Image
                  source={{ uri: currentImgPreview }}
                  className="h-16 w-16 rounded object-cover"
                  resizeMode="cover"
                />
                <View className="flex-1 gap-1">
                  <Badge
                    variant={selectedExternalUrl ? "success" : "secondary"}
                    label={
                      selectedFile
                        ? "Imagem selecionada"
                        : selectedExternalUrl
                          ? "Será salva no banco"
                          : "Salva no banco"
                    }
                  />
                </View>
                {!selectedFile && !selectedExternalUrl && editing?.tem_imagem && (
                  <Button
                    size="sm"
                    variant="destructive"
                    onPress={() => void handleRemoveSavedImage()}
                  >
                    <Trash2 size={14} color="#ffffff" />
                  </Button>
                )}
              </View>
            )}
          </CardContent>
        </Card>

        <Button onPress={() => void handleSubmit()} loading={saving}>
          {editing ? "Salvar Alterações" : "Criar Exercício"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
