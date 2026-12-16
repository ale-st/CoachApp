import { pool } from "../db";

export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
}

export async function findAll(): Promise<UsuarioPublico[]> {
  const result = await pool.query<UsuarioPublico>(
    "SELECT id, nome, email FROM usuarios ORDER BY nome ASC"
  );
  return result.rows;
}

export async function findById(id: string): Promise<UsuarioPublico | null> {
  const result = await pool.query<UsuarioPublico>(
    "SELECT id, nome, email FROM usuarios WHERE id = $1",
    [id]
  );
  return result.rows[0] ?? null;
}

export async function findByEmail(email: string): Promise<UsuarioPublico | null> {
  const result = await pool.query<UsuarioPublico>(
    "SELECT id, nome, email FROM usuarios WHERE LOWER(email) = LOWER($1)",
    [email]
  );
  return result.rows[0] ?? null;
}

export async function create(data: {
  nome: string;
  email: string;
  senha: string;
}): Promise<UsuarioPublico> {
  const result = await pool.query<UsuarioPublico>(
    "INSERT INTO usuarios (nome, email, senha) VALUES ($1, $2, $3) RETURNING id, nome, email",
    [data.nome, data.email, data.senha]
  );
  return result.rows[0];
}

export async function update(
  id: string,
  data: { nome?: string; email?: string; senha?: string }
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

  if (sets.length === 0) {
    return findById(id);
  }

  params.push(id);
  const result = await pool.query<UsuarioPublico>(
    `UPDATE usuarios SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING id, nome, email`,
    params
  );
  return result.rows[0] ?? null;
}

export async function remove(id: string): Promise<boolean> {
  const result = await pool.query("DELETE FROM usuarios WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}
