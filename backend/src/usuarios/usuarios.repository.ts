import { pool } from "../db";

export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
  admin: boolean;
  foto_perfil: string | null;
}

const PUBLIC_COLS =
  "id, nome, email, COALESCE(admin, FALSE) AS admin, foto_perfil";

export async function findAll(): Promise<UsuarioPublico[]> {
  const result = await pool.query<UsuarioPublico>(
    `SELECT ${PUBLIC_COLS} FROM usuarios ORDER BY nome ASC`
  );
  return result.rows;
}

export async function findById(id: string): Promise<UsuarioPublico | null> {
  const result = await pool.query<UsuarioPublico>(
    `SELECT ${PUBLIC_COLS} FROM usuarios WHERE id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function findByEmail(email: string): Promise<UsuarioPublico | null> {
  const result = await pool.query<UsuarioPublico>(
    `SELECT ${PUBLIC_COLS} FROM usuarios WHERE LOWER(email) = LOWER($1)`,
    [email]
  );
  return result.rows[0] ?? null;
}

export async function create(data: {
  nome: string;
  email: string;
  senha: string;
  admin: boolean;
  foto_perfil: string | null;
}): Promise<UsuarioPublico> {
  const result = await pool.query<UsuarioPublico>(
    `INSERT INTO usuarios (nome, email, senha, admin, foto_perfil) VALUES ($1, $2, $3, $4, $5) RETURNING ${PUBLIC_COLS}`,
    [data.nome, data.email, data.senha, data.admin, data.foto_perfil]
  );
  return result.rows[0];
}

export async function update(
  id: string,
  data: {
    nome?: string;
    email?: string;
    senha?: string;
    admin?: boolean;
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
  if (data.admin !== undefined) {
    params.push(data.admin);
    sets.push(`admin = $${params.length}`);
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
    `UPDATE usuarios SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING ${PUBLIC_COLS}`,
    params
  );
  return result.rows[0] ?? null;
}

export async function remove(id: string): Promise<boolean> {
  const result = await pool.query("DELETE FROM usuarios WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}
