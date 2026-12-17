import React, { useEffect, useState } from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import * as usuariosService from "@/services/usuarios.service";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/services/api";
import type { Usuario } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function getInitials(nome?: string): string {
  if (!nome) return "?";
  const parts = nome.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function UsuariosPage() {
  const { user: currentUser, updateCurrentUser } = useAuth();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Usuario | null>(null);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [fotoPerfil, setFotoPerfil] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadUsuarios() {
    setLoading(true);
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
    }
  }

  useEffect(() => {
    loadUsuarios();
  }, []);

  function openCreate() {
    setEditing(null);
    setNome("");
    setEmail("");
    setSenha("");
    setIsAdmin(false);
    setFotoPerfil("");
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(u: Usuario) {
    setEditing(u);
    setNome(u.nome);
    setEmail(u.email);
    setSenha("");
    setIsAdmin(Boolean(u.admin));
    setFotoPerfil(u.foto_perfil ?? "");
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!nome.trim() || !email.trim()) {
      setFormError("Nome e email são obrigatórios.");
      return;
    }

    if (!editing && senha.length < 4) {
      setFormError("A senha deve ter pelo menos 4 caracteres.");
      return;
    }

    if (editing && senha && senha.length < 4) {
      setFormError("A nova senha deve ter pelo menos 4 caracteres.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const updated = await usuariosService.updateUsuario(editing.id, {
          nome: nome.trim(),
          email: email.trim(),
          admin: isAdmin,
          foto_perfil: fotoPerfil.trim() || null,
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
      setDialogOpen(false);
      await loadUsuarios();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Erro ao salvar usuário."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(u: Usuario) {
    if (u.id === currentUser?.id) {
      window.alert("Você não pode excluir o usuário atualmente logado.");
      return;
    }
    if (!window.confirm(`Deseja excluir o usuário "${u.nome}"?`)) return;
    try {
      await usuariosService.removeUsuario(u.id);
      await loadUsuarios();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Erro ao excluir usuário."
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Usuários</h1>
          <p className="text-sm text-muted-foreground">
            Gerenciamento administrativo de contas cadastradas no sistema.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Novo Usuário
        </Button>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Contas Registradas</CardTitle>
          </div>
          <CardDescription>{usuarios.length} usuário(s)</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Carregando usuários...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3">Usuário</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Papel</th>
                    <th className="py-2 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {usuarios.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    return (
                      <tr key={u.id}>
                        <td className="py-3 pr-3 font-medium">
                          <div className="flex items-center gap-2.5">
                            {u.foto_perfil ? (
                              <img
                                src={u.foto_perfil}
                                alt={u.nome}
                                className="h-8 w-8 rounded-full object-cover border shrink-0"
                              />
                            ) : (
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-primary text-xs font-semibold shrink-0">
                                {getInitials(u.nome)}
                              </div>
                            )}
                            <span>{u.nome}</span>
                            {isSelf && <Badge variant="success">Você</Badge>}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-muted-foreground">
                          {u.email}
                        </td>
                        <td className="py-3 pr-3">
                          {u.admin ? (
                            <Badge variant="default">Admin</Badge>
                          ) : (
                            <Badge variant="secondary">Usuário</Badge>
                          )}
                        </td>
                        <td className="py-3 text-right space-x-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(u)}
                            aria-label={`Editar ${u.nome}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={isSelf}
                            onClick={() => handleDelete(u)}
                            aria-label={`Excluir ${u.nome}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar Usuário" : "Novo Usuário"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Atualize os dados, permissões ou informe uma nova senha opcional."
                : "Crie uma nova conta de acesso ao CoachApp."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="u-nome">Nome *</Label>
              <Input
                id="u-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="u-email">Email *</Label>
              <Input
                id="u-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="u-foto">Foto de perfil (URL ou data URI)</Label>
              <Input
                id="u-foto"
                value={fotoPerfil}
                onChange={(e) => setFotoPerfil(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="u-senha">
                {editing ? "Nova senha (opcional)" : "Senha *"}
              </Label>
              <Input
                id="u-senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder={
                  editing
                    ? "Deixe em branco para manter a atual"
                    : "Mínimo 4 caracteres"
                }
                required={!editing}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="u-admin"
                type="checkbox"
                checked={isAdmin}
                onChange={(e) => setIsAdmin(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <Label htmlFor="u-admin">Usuário administrador</Label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
