import React, { useEffect, useMemo, useState } from "react";
import { ImagePlus, Save, Trash2, User } from "lucide-react";
import * as authService from "@/services/auth.service";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/services/api";
import { Badge } from "@/components/ui/badge";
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

function getInitials(nome?: string): string {
  if (!nome) return "?";
  const parts = nome.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function PerfilPage() {
  const { user, updateCurrentUser } = useAuth();

  const [nome, setNome] = useState(user?.nome ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [senha, setSenha] = useState("");
  const [fotoUrl, setFotoUrl] = useState(user?.foto_perfil ?? "");
  const [fotoFile, setFotoFile] = useState<File | null>(null);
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

  const filePreview = useMemo(() => {
    if (!fotoFile) return null;
    return URL.createObjectURL(fotoFile);
  }, [fotoFile]);

  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview);
    };
  }, [filePreview]);

  const displayFoto = removePhoto
    ? null
    : filePreview || (fotoUrl.trim() ? fotoUrl.trim() : null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Meu Perfil</h1>
        <p className="text-sm text-muted-foreground">
          Atualize seus dados pessoais, senha e foto de perfil.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Informações da Conta</CardTitle>
            </div>
            <Badge variant={user?.admin ? "default" : "secondary"}>
              {user?.admin ? "Administrador" : "Usuário"}
            </Badge>
          </div>
          <CardDescription>
            As alterações entram em vigor imediatamente após salvar.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">
                {success}
              </div>
            )}

            {/* Foto de perfil */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-lg border p-4 bg-muted/30">
              {displayFoto ? (
                <img
                  src={displayFoto}
                  alt={nome || "Foto de perfil"}
                  className="h-20 w-20 rounded-full object-cover border shrink-0"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/15 text-primary text-xl font-bold shrink-0">
                  {getInitials(nome)}
                </div>
              )}

              <div className="flex-1 space-y-2">
                <Label>Foto de perfil</Label>
                <div className="flex flex-wrap gap-2">
                  <label
                    htmlFor="perfil-foto-file"
                    className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-sm font-medium hover:bg-accent"
                  >
                    <ImagePlus className="h-4 w-4" />
                    {fotoFile ? fotoFile.name : "Enviar imagem"}
                  </label>
                  <input
                    id="perfil-foto-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      setFotoFile(f);
                      if (f) setRemovePhoto(false);
                    }}
                  />
                  {displayFoto && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setFotoFile(null);
                        setFotoUrl("");
                        setRemovePhoto(true);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      Remover foto
                    </Button>
                  )}
                </div>
                <Input
                  placeholder="Ou cole a URL da imagem (opcional)"
                  value={
                    fotoUrl.startsWith("data:") ||
                    fotoUrl.includes("X-Amz-Signature=")
                      ? ""
                      : fotoUrl
                  }
                  onChange={(e) => {
                    setFotoFile(null);
                    setRemovePhoto(false);
                    setFotoUrlEdited(true);
                    setFotoUrl(e.target.value);
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="perfil-nome">Nome *</Label>
              <Input
                id="perfil-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="perfil-email">Email *</Label>
              <Input
                id="perfil-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="perfil-senha">Nova senha (opcional)</Label>
              <Input
                id="perfil-senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Deixe em branco para manter a senha atual"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
