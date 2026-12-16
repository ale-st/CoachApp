import { pool } from "../db";

export interface UsuarioRow {
  id: string;
  nome: string;
  email: string;
  senha: string;
}

export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
}

export async function findByEmail(email: string): Promise<UsuarioRow | null> {
  const result = await pool.query<UsuarioRow>(
    "SELECT id, nome, email, senha FROM usuarios WHERE LOWER(email) = LOWER($1)",
    [email]
  );
  return result.rows[0] ?? null;
}

export async function findById(id: string): Promise<UsuarioPublico | null> {
  const result = await pool.query<UsuarioPublico>(
    "SELECT id, nome, email FROM usuarios WHERE id = $1",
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
    "INSERT INTO usuarios (nome, email, senha) VALUES ($1, $2, $3) RETURNING id, nome, email",
    [data.nome, data.email, data.senha]
  );
  return result.rows[0];
}
