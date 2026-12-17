import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Dumbbell } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function LoginPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginSenha, setLoginSenha] = useState("");

  const [regNome, setRegNome] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regSenha, setRegSenha] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.admin ? "/exercicios" : "/"} replace />;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!loginEmail.trim() || !loginSenha) {
      setError("Informe seu email e senha.");
      return;
    }
    setSubmitting(true);
    try {
      await login(loginEmail.trim(), loginSenha);
      navigate("/");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao realizar login."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!regNome.trim() || !regEmail.trim() || regSenha.length < 4) {
      setError("Preencha nome, email e senha com pelo menos 4 caracteres.");
      return;
    }
    setSubmitting(true);
    try {
      await register(regNome.trim(), regEmail.trim(), regSenha);
      navigate("/");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao criar conta."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow">
            <Dumbbell className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">CoachApp</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie seus exercícios, rotinas e evolução de treinos
          </p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Acesse sua conta</CardTitle>
            <CardDescription>
              Entre com suas credenciais ou cadastre um novo usuário.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs
              value={tab}
              onValueChange={(v) => {
                setTab(v);
                setError(null);
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Entrar</TabsTrigger>
                <TabsTrigger value="register">Criar Conta</TabsTrigger>
              </TabsList>

              {error && (
                <div className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              )}

              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4 mt-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="voce@email.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="login-senha">Senha</Label>
                    <Input
                      id="login-senha"
                      type="password"
                      placeholder="••••••••"
                      value={loginSenha}
                      onChange={(e) => setLoginSenha(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? "Entrando..." : "Entrar"}
                  </Button>
                </form>
                <div className="mt-4 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground space-y-1">
                  <div>
                    Usuário comum:{" "}
                    <span className="font-medium text-foreground">
                      anasilva@coachapp.com
                    </span>{" "}
                    / <span className="font-medium text-foreground">aninha123</span>
                  </div>
                  <div>
                    Administrador:{" "}
                    <span className="font-medium text-foreground">
                      admin@coachapp.com
                    </span>{" "}
                    / <span className="font-medium text-foreground">admin</span>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="register">
                <form onSubmit={handleRegister} className="space-y-4 mt-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-nome">Nome completo</Label>
                    <Input
                      id="reg-nome"
                      placeholder="Seu nome"
                      value={regNome}
                      onChange={(e) => setRegNome(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-email">Email</Label>
                    <Input
                      id="reg-email"
                      type="email"
                      placeholder="voce@email.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-senha">Senha</Label>
                    <Input
                      id="reg-senha"
                      type="password"
                      placeholder="Mínimo 4 caracteres"
                      value={regSenha}
                      onChange={(e) => setRegSenha(e.target.value)}
                      required
                      minLength={4}
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? "Criando conta..." : "Criar Conta"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
