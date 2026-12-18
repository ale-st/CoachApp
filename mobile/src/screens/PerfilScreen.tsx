import * as ImagePicker from "expo-image-picker";
import { ImagePlus, LogOut, Save, Trash2, User } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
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
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useAuth } from "../contexts/AuthContext";
import { ApiError } from "../services/api";
import * as authService from "../services/auth.service";
import type { SelectedImageFile } from "../services/auth.service";

function getInitials(nome?: string): string {
  if (!nome) return "?";
  const parts = nome.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function PerfilScreen() {
  const { user, updateCurrentUser, logout, isOnline } = useAuth();

  const [nome, setNome] = useState(user?.nome ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [senha, setSenha] = useState("");
  const [fotoUrl, setFotoUrl] = useState(user?.foto_perfil ?? "");
  const [fotoFile, setFotoFile] = useState<SelectedImageFile | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [fotoUrlEdited, setFotoUrlEdited] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setNome(user.nome);
      setEmail(user.email);
      setFotoUrl(user.foto_perfil ?? "");
      setFotoUrlEdited(false);
    }
  }, [user]);

  const displayFoto = removePhoto
    ? null
    : fotoFile?.uri || (fotoUrl.trim() ? fotoUrl.trim() : null);

  async function handlePickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permissão necessária",
        "Permita acesso à galeria para alterar sua foto de perfil."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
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
      const cleanName = (asset.fileName ?? `perfil-${Date.now()}.jpg`).replace(
        /\s+/g,
        "_"
      );
      setFotoFile({
        uri: normalizedUri,
        name: cleanName,
        mimeType: asset.mimeType ?? "image/jpeg",
      });
      setRemovePhoto(false);
      setFotoUrlEdited(false);
    }
  }

  async function handleSave() {
    setError(null);
    setSuccess(null);

    if (!nome.trim() || !email.trim()) {
      setError("Nome e email são obrigatórios.");
      return;
    }
    if (senha && senha.length < 4) {
      setError("A nova senha deve ter pelo menos 4 caracteres.");
      return;
    }

    setSaving(true);
    try {
      const updated = await authService.updateProfile({
        nome: nome.trim(),
        email: email.trim(),
        ...(senha ? { senha } : {}),
        ...(fotoFile
          ? { fotoFile }
          : removePhoto
            ? { foto_perfil: null }
            : fotoUrlEdited
              ? { foto_perfil: fotoUrl.trim() || null }
              : {}),
      });
      updateCurrentUser(updated);
      setFotoFile(null);
      setRemovePhoto(false);
      setFotoUrlEdited(false);
      setSenha("");
      setSuccess("Perfil atualizado com sucesso!");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao atualizar perfil."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <OfflineBanner />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-2xl font-bold text-foreground">
                Meu Perfil
              </Text>
              <Text className="text-xs text-muted-foreground">
                Atualize seus dados pessoais, senha e foto
              </Text>
            </View>
            <Button size="sm" variant="outline" onPress={() => void logout()}>
              <LogOut size={14} color="#0f172a" />
              <Text className="text-xs font-semibold text-foreground">
                Sair
              </Text>
            </Button>
          </View>

          <Card>
            <CardHeader>
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <User size={16} color="#0d9468" />
                  <CardTitle>Informações da Conta</CardTitle>
                </View>
                <Badge
                  variant={user?.admin ? "default" : "secondary"}
                  label={user?.admin ? "Admin" : "Usuário"}
                />
              </View>
              <CardDescription>
                Fotos enviadas vão direto para o Amazon S3 privado
              </CardDescription>
            </CardHeader>

            <CardContent className="gap-4">
              {error && (
                <View className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
                  <Text className="text-xs text-destructive">{error}</Text>
                </View>
              )}
              {success && (
                <View className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2">
                  <Text className="text-xs text-emerald-700 font-medium">
                    {success}
                  </Text>
                </View>
              )}

              {/* Foto */}
              <View className="flex-row items-center gap-3 rounded-lg border border-border p-3 bg-muted/30">
                {displayFoto ? (
                  <Image
                    source={{ uri: displayFoto }}
                    className="h-16 w-16 rounded-full border border-border"
                    resizeMode="cover"
                  />
                ) : (
                  <View className="h-16 w-16 rounded-full bg-accent items-center justify-center">
                    <Text className="text-lg font-bold text-accent-foreground">
                      {getInitials(nome)}
                    </Text>
                  </View>
                )}

                <View className="flex-1 gap-2">
                  <View className="flex-row gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onPress={() => void handlePickPhoto()}
                    >
                      <ImagePlus size={14} color="#0f172a" />
                      <Text className="text-xs font-semibold text-foreground">
                        Galeria
                      </Text>
                    </Button>
                    {displayFoto && (
                      <Button
                        size="sm"
                        variant="outline"
                        onPress={() => {
                          setFotoFile(null);
                          setFotoUrl("");
                          setRemovePhoto(true);
                          setFotoUrlEdited(false);
                        }}
                      >
                        <Trash2 size={14} color="#ef4444" />
                      </Button>
                    )}
                  </View>
                  <Input
                    placeholder="Ou cole a URL da foto"
                    value={
                      fotoUrl.startsWith("data:") ||
                      fotoUrl.includes("X-Amz-Signature=")
                        ? ""
                        : fotoUrl
                    }
                    onChangeText={(val) => {
                      setFotoFile(null);
                      setRemovePhoto(false);
                      setFotoUrlEdited(true);
                      setFotoUrl(val);
                    }}
                  />
                </View>
              </View>

              <View>
                <Label>Nome *</Label>
                <Input value={nome} onChangeText={setNome} />
              </View>

              <View>
                <Label>Email *</Label>
                <Input
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View>
                <Label>Nova senha (opcional)</Label>
                <Input
                  value={senha}
                  onChangeText={setSenha}
                  secureTextEntry
                  placeholder="Deixe vazio para manter a atual"
                />
              </View>

              <Button
                loading={saving}
                disabled={!isOnline}
                onPress={() => void handleSave()}
              >
                <Save size={16} color="#ffffff" />
                <Text className="text-sm font-semibold text-primary-foreground">
                  Salvar Alterações
                </Text>
              </Button>
            </CardContent>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
