import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Dumbbell } from "lucide-react-native";
import { useAuth } from "../contexts/AuthContext";
import { ApiError } from "../services/api";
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

export function LoginScreen() {
  const { login, register } = useAuth();

  const [tab, setTab] = useState<"login" | "register">("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginSenha, setLoginSenha] = useState("");

  const [regNome, setRegNome] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regSenha, setRegSenha] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    setError(null);
    if (!loginEmail.trim() || !loginSenha) {
      setError("Informe seu email e senha.");
      return;
    }
    setSubmitting(true);
    try {
      await login(loginEmail.trim(), loginSenha);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao realizar login."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister() {
    setError(null);
    if (!regNome.trim() || !regEmail.trim() || regSenha.length < 4) {
      setError("Preencha nome, email e senha com pelo menos 4 caracteres.");
      return;
    }
    setSubmitting(true);
    try {
      await register(regNome.trim(), regEmail.trim(), regSenha);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao criar conta."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            padding: 20,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center mb-6">
            <View className="h-14 w-14 rounded-2xl bg-primary items-center justify-center mb-3">
              <Dumbbell size={28} color="#ffffff" />
            </View>
            <Text className="text-2xl font-bold text-foreground">CoachApp</Text>
            <Text className="text-xs text-muted-foreground mt-1 text-center">
              Gerencie seus exercícios, rotinas e treinos (inclusive offline)
            </Text>
          </View>

          <Card>
            <CardHeader>
              <CardTitle>Acesse sua conta</CardTitle>
              <CardDescription>
                Entre com suas credenciais ou cadastre um novo usuário.
              </CardDescription>
            </CardHeader>
            <CardContent className="gap-4">
              {/* Tabs Entrar / Criar Conta */}
              <View className="flex-row rounded-lg bg-muted p-1">
                <Pressable
                  onPress={() => {
                    setTab("login");
                    setError(null);
                  }}
                  className="flex-1 items-center py-2 rounded-md"
                  style={
                    tab === "login"
                      ? {
                          backgroundColor: "#ffffff",
                          elevation: 1,
                          shadowColor: "#0f172a",
                          shadowOffset: { width: 0, height: 1 },
                          shadowOpacity: 0.08,
                          shadowRadius: 2,
                        }
                      : undefined
                  }
                >
                  <Text
                    className={`text-sm font-semibold ${
                      tab === "login"
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    Entrar
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setTab("register");
                    setError(null);
                  }}
                  className="flex-1 items-center py-2 rounded-md"
                  style={
                    tab === "register"
                      ? {
                          backgroundColor: "#ffffff",
                          elevation: 1,
                          shadowColor: "#0f172a",
                          shadowOffset: { width: 0, height: 1 },
                          shadowOpacity: 0.08,
                          shadowRadius: 2,
                        }
                      : undefined
                  }
                >
                  <Text
                    className={`text-sm font-semibold ${
                      tab === "register"
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    Criar Conta
                  </Text>
                </Pressable>
              </View>

              {error && (
                <View className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
                  <Text className="text-xs text-destructive font-medium">
                    {error}
                  </Text>
                </View>
              )}

              {tab === "login" ? (
                <View className="gap-3">
                  <View>
                    <Label>Email</Label>
                    <Input
                      value={loginEmail}
                      onChangeText={setLoginEmail}
                      placeholder="voce@email.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                  <View>
                    <Label>Senha</Label>
                    <Input
                      value={loginSenha}
                      onChangeText={setLoginSenha}
                      placeholder="••••••••"
                      secureTextEntry
                    />
                  </View>
                  <Button
                    onPress={handleLogin}
                    loading={submitting}
                    className="mt-1"
                  >
                    Entrar
                  </Button>

                  <View className="rounded-lg bg-muted p-3 gap-1 mt-1">
                    <Text className="text-xs text-muted-foreground">
                      Usuário comum:{" "}
                      <Text className="font-semibold text-foreground">
                        anasilva@coachapp.com / aninha123
                      </Text>
                    </Text>
                    <Text className="text-xs text-muted-foreground">
                      Administrador:{" "}
                      <Text className="font-semibold text-foreground">
                        admin@coachapp.com / admin
                      </Text>
                    </Text>
                  </View>
                </View>
              ) : (
                <View className="gap-3">
                  <View>
                    <Label>Nome completo</Label>
                    <Input
                      value={regNome}
                      onChangeText={setRegNome}
                      placeholder="Seu nome"
                    />
                  </View>
                  <View>
                    <Label>Email</Label>
                    <Input
                      value={regEmail}
                      onChangeText={setRegEmail}
                      placeholder="voce@email.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                  <View>
                    <Label>Senha</Label>
                    <Input
                      value={regSenha}
                      onChangeText={setRegSenha}
                      placeholder="Mínimo 4 caracteres"
                      secureTextEntry
                    />
                  </View>
                  <Button
                    onPress={handleRegister}
                    loading={submitting}
                    className="mt-1"
                  >
                    Criar Conta
                  </Button>
                </View>
              )}
            </CardContent>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
