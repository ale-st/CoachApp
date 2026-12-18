import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useAuth } from "../contexts/AuthContext";
import type { RootStackParamList } from "../navigation/types";
import { ApiError } from "../services/api";
import * as usuariosService from "../services/usuarios.service";

export function UsuarioFormScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "UsuarioForm">>();
  const editing = route.params?.usuario ?? null;
  const { user: currentUser, updateCurrentUser } = useAuth();

  const [nome, setNome] = useState(editing?.nome ?? "");
  const [email, setEmail] = useState(editing?.email ?? "");
  const [senha, setSenha] = useState("");
  const [isAdmin, setIsAdmin] = useState(Boolean(editing?.admin ?? false));
  const [fotoPerfil, setFotoPerfil] = useState(
    editing?.foto_perfil && !editing.foto_perfil.includes("X-Amz-Signature=")
      ? editing.foto_perfil
      : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({
      title: editing ? "Editar Usuário" : "Novo Usuário",
    });
  }, [editing, navigation]);

  async function handleSubmit() {
    setError(null);
    if (!nome.trim() || !email.trim()) {
      setError("Nome e email são obrigatórios.");
      return;
    }
    if (!editing && senha.length < 4) {
      setError("A senha deve ter pelo menos 4 caracteres.");
      return;
    }
    if (editing && senha && senha.length < 4) {
      setError("A nova senha deve ter pelo menos 4 caracteres.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const updated = await usuariosService.updateUsuario(editing.id, {
          nome: nome.trim(),
          email: email.trim(),
          admin: isAdmin,
          ...(fotoPerfil.trim() ? { foto_perfil: fotoPerfil.trim() } : {}),
          ...(senha ? { senha } : {}),
        });
        if (updated.id === currentUser?.id) {
          updateCurrentUser(updated);
        }
      } else {
        await usuariosService.createUsuario({
          nome: nome.trim(),
          email: email.trim(),
          senha,
          admin: isAdmin,
          foto_perfil: fotoPerfil.trim() || null,
        });
      }
      navigation.goBack();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao salvar usuário."
      );
    } finally {
      setSaving(false);
    }
  }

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
              <Label>Foto de perfil (URL opcional)</Label>
              <Input
                value={fotoPerfil}
                onChangeText={setFotoPerfil}
                placeholder="https://..."
                autoCapitalize="none"
              />
            </View>
            <View>
              <Label>{editing ? "Nova senha (opcional)" : "Senha *"}</Label>
              <Input
                value={senha}
                onChangeText={setSenha}
                secureTextEntry
                placeholder={
                  editing
                    ? "Deixe em branco para manter a atual"
                    : "Mínimo 4 caracteres"
                }
              />
            </View>
            <View className="flex-row items-center justify-between py-1">
              <Text className="text-sm font-medium text-foreground">
                Usuário administrador
              </Text>
              <Switch value={isAdmin} onValueChange={setIsAdmin} />
            </View>
          </CardContent>
        </Card>

        <Button loading={saving} onPress={() => void handleSubmit()}>
          {editing ? "Salvar Alterações" : "Criar Usuário"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
