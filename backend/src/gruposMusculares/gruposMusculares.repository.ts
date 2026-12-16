import { pool } from "../db";

export interface GrupoMuscular {
  id: number;
  nome: string;
}

export async function findAll(): Promise<GrupoMuscular[]> {
  const result = await pool.query<GrupoMuscular>(
    "SELECT id, nome FROM grupos_musculares ORDER BY nome ASC"
  );
  return result.rows;
}

export async function findById(id: number): Promise<GrupoMuscular | null> {
  const result = await pool.query<GrupoMuscular>(
    "SELECT id, nome FROM grupos_musculares WHERE id = $1",
    [id]
  );
  return result.rows[0] ?? null;
}
