import { pool } from "../db";

export interface UsuarioRow {
  id: string;
  nome: string;
  email: string;
  senha: string;
  admin: boolean;
  foto_perfil: string | null;
}

export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
  admin: boolean;
  foto_perfil: string | null;
}

export async function findByEmail(email: string): Promise<UsuarioRow | null> {
  const result = await pool.query<UsuarioRow>(
    "SELECT id, nome, email, senha, COALESCE(admin, FALSE) AS admin, foto_perfil FROM usuarios WHERE LOWER(email) = LOWER($1)",
    [email]
  );
  return result.rows[0] ?? null;
}

export async function findById(id: string): Promise<UsuarioPublico | null> {
  const result = await pool.query<UsuarioPublico>(
    "SELECT id, nome, email, COALESCE(admin, FALSE) AS admin, foto_perfil FROM usuarios WHERE id = $1",
    [id]
  );
  return result.rows[0] ?? null;
}

export async function create(data: {
  nome: string;
  email: string;
  senha: string;
}): Promise<UsuarioPublico> {
  const result = await pool.query<UsuarioPublico>(
    "INSERT INTO usuarios (nome, email, senha) VALUES ($1, $2, $3) RETURNING id, nome, email, COALESCE(admin, FALSE) AS admin, foto_perfil",
    [data.nome, data.email, data.senha]
  );
  return result.rows[0];
}

export async function updateProfile(
  id: string,
  data: {
    nome?: string;
    email?: string;
    senha?: string;
    foto_perfil?: string | null;
  }
): Promise<UsuarioPublico | null> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (data.nome !== undefined) {
    params.push(data.nome);
    sets.push(`nome = $${params.length}`);
  }
  if (data.email !== undefined) {
    params.push(data.email);
    sets.push(`email = $${params.length}`);
  }
  if (data.senha !== undefined) {
    params.push(data.senha);
    sets.push(`senha = $${params.length}`);
  }
  if (data.foto_perfil !== undefined) {
    params.push(data.foto_perfil);
    sets.push(`foto_perfil = $${params.length}`);
  }

  if (sets.length === 0) {
    return findById(id);
  }

  params.push(id);
  const result = await pool.query<UsuarioPublico>(
    `UPDATE usuarios SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING id, nome, email, COALESCE(admin, FALSE) AS admin, foto_perfil`,
    params
  );
  return result.rows[0] ?? null;
}
