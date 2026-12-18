import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pencil, Plus, Trash2 } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { OfflineBanner } from "../components/OfflineBanner";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { useAuth } from "../contexts/AuthContext";
import type { RootStackParamList } from "../navigation/types";
import { ApiError } from "../services/api";
import * as usuariosService from "../services/usuarios.service";
import type { Usuario } from "../types/api";

function getInitials(nome?: string): string {
  if (!nome) return "?";
  const parts = nome.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function UsuariosScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user: currentUser, logout } = useAuth();

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUsuarios = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError(null);
    try {
      const data = await usuariosService.listUsuarios();
      setUsuarios(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao carregar usuários."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadUsuarios();
    }, [loadUsuarios])
  );

  function handleDelete(u: Usuario) {
    if (u.id === currentUser?.id) {
      Alert.alert("Aviso", "Você não pode excluir o usuário logado.");
      return;
    }
    Alert.alert("Excluir usuário", `Deseja excluir "${u.nome}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            await usuariosService.removeUsuario(u.id);
            await loadUsuarios(true);
          } catch (err) {
            Alert.alert(
              "Erro",
              err instanceof ApiError ? err.message : "Erro ao excluir usuário."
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
          <Text className="text-2xl font-bold text-foreground">Usuários</Text>
          <Text className="text-xs text-muted-foreground">
            Administração de contas do CoachApp
          </Text>
        </View>
        <View className="flex-row gap-2">
          <Button
            size="sm"
            onPress={() => navigation.navigate("UsuarioForm", {})}
          >
            <Plus size={14} color="#ffffff" />
            <Text className="text-xs font-semibold text-primary-foreground">
              Novo
            </Text>
          </Button>
          <Button size="sm" variant="outline" onPress={() => void logout()}>
            Sair
          </Button>
        </View>
      </View>

      {error && (
        <View className="mx-4 my-1 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
          <Text className="text-xs text-destructive">{error}</Text>
        </View>
      )}

      <FlatList
        data={usuarios}
        keyExtractor={(item) => item.id}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadUsuarios(true);
            }}
          />
        }
        ListEmptyComponent={
          <Card>
            <CardContent className="py-8 items-center">
              <Text className="text-sm text-muted-foreground">
                {loading ? "Carregando usuários..." : "Nenhum usuário."}
              </Text>
            </CardContent>
          </Card>
        }
        renderItem={({ item }) => {
          const isSelf = item.id === currentUser?.id;
          return (
            <Card>
              <CardContent className="pt-3.5 pb-3.5 flex-row items-center gap-3">
                {item.foto_perfil ? (
                  <Image
                    source={{ uri: item.foto_perfil }}
                    className="h-11 w-11 rounded-full border border-border"
                    resizeMode="cover"
                  />
                ) : (
                  <View className="h-11 w-11 rounded-full bg-accent items-center justify-center">
                    <Text className="text-xs font-bold text-accent-foreground">
                      {getInitials(item.nome)}
                    </Text>
                  </View>
                )}

                <View className="flex-1 min-w-0">
                  <View className="flex-row items-center gap-1.5 flex-wrap">
                    <Text
                      className="text-sm font-semibold text-foreground"
                      numberOfLines={1}
                    >
                      {item.nome}
                    </Text>
                    {item.admin && <Badge variant="default" label="Admin" />}
                    {isSelf && <Badge variant="success" label="Você" />}
                  </View>
                  <Text
                    className="text-xs text-muted-foreground"
                    numberOfLines={1}
                  >
                    {item.email}
                  </Text>
                </View>

                <View className="flex-row items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onPress={() =>
                      navigation.navigate("UsuarioForm", { usuario: item })
                    }
                  >
                    <Pencil size={15} color="#0f172a" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={isSelf}
                    onPress={() => handleDelete(item)}
                  >
                    <Trash2 size={15} color="#ef4444" />
                  </Button>
                </View>
              </CardContent>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}
