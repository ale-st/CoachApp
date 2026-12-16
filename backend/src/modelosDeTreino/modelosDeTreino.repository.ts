import { pool } from "../db";

export interface ModeloDeTreinoRecord {
  id: string;
  rotina_id: string;
  rotina_nome: string;
  exercicio_id: string;
  exercicio_nome: string;
  grupo_muscular_principal: string | null;
  series_objetivo: number;
  repeticoes_objetivo: number;
  carga_objetivo: number | null;
  ordem: number;
}

const BASE_SELECT = `
  SELECT
    m.id,
    m.rotina_id,
    r.nome AS rotina_nome,
    m.exercicio_id,
    e.nome AS exercicio_nome,
    gm.nome AS grupo_muscular_principal,
    m.series_objetivo,
    m.repeticoes_objetivo,
    m.carga_objetivo,
    m.ordem
  FROM modelo_de_treino m
  JOIN rotinas r ON r.id = m.rotina_id
  JOIN exercicios e ON e.id = m.exercicio_id
  LEFT JOIN grupos_musculares gm ON gm.id = e.grupo_muscular_id
`;

export async function findAllByUser(
  usuarioId: string,
  rotinaId?: string
): Promise<ModeloDeTreinoRecord[]> {
  const params: unknown[] = [usuarioId];
  let where = "WHERE r.usuario_id = $1";
  if (rotinaId) {
    params.push(rotinaId);
    where += ` AND m.rotina_id = $${params.length}`;
  }

  const result = await pool.query<ModeloDeTreinoRecord>(
    `${BASE_SELECT} ${where} ORDER BY r.nome ASC, m.ordem ASC`,
    params
  );
  return result.rows;
}

export async function findByIdAndUser(
  id: string,
  usuarioId: string
): Promise<ModeloDeTreinoRecord | null> {
  const result = await pool.query<ModeloDeTreinoRecord>(
    `${BASE_SELECT} WHERE m.id = $1 AND r.usuario_id = $2`,
    [id, usuarioId]
  );
  return result.rows[0] ?? null;
}

export async function rotinaBelongsToUser(
  rotinaId: string,
  usuarioId: string
): Promise<boolean> {
  const result = await pool.query(
    "SELECT id FROM rotinas WHERE id = $1 AND usuario_id = $2",
    [rotinaId, usuarioId]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function exercicioExists(exercicioId: string): Promise<boolean> {
  const result = await pool.query("SELECT id FROM exercicios WHERE id = $1", [
    exercicioId,
  ]);
  return (result.rowCount ?? 0) > 0;
}

export async function getNextOrder(rotinaId: string): Promise<number> {
  const result = await pool.query<{ next_ordem: number }>(
    "SELECT COALESCE(MAX(ordem), 0) + 1 AS next_ordem FROM modelo_de_treino WHERE rotina_id = $1",
    [rotinaId]
  );
  return result.rows[0].next_ordem;
}

export async function create(
  usuarioId: string,
  data: {
    rotina_id: string;
    exercicio_id: string;
    series_objetivo: number;
    repeticoes_objetivo: number;
    carga_objetivo: number | null;
    ordem: number;
  }
): Promise<ModeloDeTreinoRecord> {
  const inserted = await pool.query<{ id: string }>(
    `
    INSERT INTO modelo_de_treino (
      rotina_id, exercicio_id, series_objetivo, repeticoes_objetivo, carga_objetivo, ordem
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id
    `,
    [
      data.rotina_id,
      data.exercicio_id,
      data.series_objetivo,
      data.repeticoes_objetivo,
      data.carga_objetivo,
      data.ordem,
    ]
  );
  const created = await findByIdAndUser(inserted.rows[0].id, usuarioId);
  return created!;
}

export async function update(
  id: string,
  usuarioId: string,
  data: {
    exercicio_id?: string;
    series_objetivo?: number;
    repeticoes_objetivo?: number;
    carga_objetivo?: number | null;
    ordem?: number;
  }
): Promise<ModeloDeTreinoRecord | null> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (data.exercicio_id !== undefined) {
    params.push(data.exercicio_id);
    sets.push(`exercicio_id = $${params.length}`);
  }
  if (data.series_objetivo !== undefined) {
    params.push(data.series_objetivo);
    sets.push(`series_objetivo = $${params.length}`);
  }
  if (data.repeticoes_objetivo !== undefined) {
    params.push(data.repeticoes_objetivo);
    sets.push(`repeticoes_objetivo = $${params.length}`);
  }
  if (data.carga_objetivo !== undefined) {
    params.push(data.carga_objetivo);
    sets.push(`carga_objetivo = $${params.length}`);
  }
  if (data.ordem !== undefined) {
    params.push(data.ordem);
    sets.push(`ordem = $${params.length}`);
  }

  if (sets.length === 0) {
    return findByIdAndUser(id, usuarioId);
  }

  params.push(id, usuarioId);
  const result = await pool.query(
    `
    UPDATE modelo_de_treino m
    SET ${sets.join(", ")}
    FROM rotinas r
    WHERE m.rotina_id = r.id
      AND m.id = $${params.length - 1}
      AND r.usuario_id = $${params.length}
    RETURNING m.id
    `,
    params
  );

  if (result.rowCount === 0) return null;
  return findByIdAndUser(id, usuarioId);
}

export async function remove(id: string, usuarioId: string): Promise<boolean> {
  const result = await pool.query(
    `
    DELETE FROM modelo_de_treino m
    USING rotinas r
    WHERE m.rotina_id = r.id
      AND m.id = $1
      AND r.usuario_id = $2
    `,
    [id, usuarioId]
  );
  return (result.rowCount ?? 0) > 0;
}
