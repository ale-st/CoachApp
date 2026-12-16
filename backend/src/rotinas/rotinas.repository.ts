import { pool } from "../db";

export interface RotinaItemRecord {
  id: string;
  rotina_id: string;
  exercicio_id: string;
  exercicio_nome: string;
  grupo_muscular_principal: string | null;
  series_objetivo: number;
  repeticoes_objetivo: number;
  carga_objetivo: number | null;
  ordem: number;
}

export interface RotinaRecord {
  id: string;
  nome: string;
  usuario_id: string;
  criado_em: string;
  total_exercicios: number;
  itens: RotinaItemRecord[];
}

const ROTINA_SELECT = `
  SELECT
    r.id,
    r.nome,
    r.usuario_id,
    r.criado_em,
    COUNT(m.id)::int AS total_exercicios,
    COALESCE(
      json_agg(
        json_build_object(
          'id', m.id,
          'rotina_id', m.rotina_id,
          'exercicio_id', m.exercicio_id,
          'exercicio_nome', e.nome,
          'grupo_muscular_principal', gm.nome,
          'series_objetivo', m.series_objetivo,
          'repeticoes_objetivo', m.repeticoes_objetivo,
          'carga_objetivo', m.carga_objetivo,
          'ordem', m.ordem
        )
        ORDER BY m.ordem ASC
      ) FILTER (WHERE m.id IS NOT NULL),
      '[]'
    ) AS itens
  FROM rotinas r
  LEFT JOIN modelo_de_treino m ON m.rotina_id = r.id
  LEFT JOIN exercicios e ON e.id = m.exercicio_id
  LEFT JOIN grupos_musculares gm ON gm.id = e.grupo_muscular_id
`;

export async function findAllByUser(usuarioId: string): Promise<RotinaRecord[]> {
  const result = await pool.query<RotinaRecord>(
    `
    ${ROTINA_SELECT}
    WHERE r.usuario_id = $1
    GROUP BY r.id, r.nome, r.usuario_id, r.criado_em
    ORDER BY r.criado_em DESC, r.nome ASC
    `,
    [usuarioId]
  );
  return result.rows;
}

export async function findByIdAndUser(
  id: string,
  usuarioId: string
): Promise<RotinaRecord | null> {
  const result = await pool.query<RotinaRecord>(
    `
    ${ROTINA_SELECT}
    WHERE r.id = $1 AND r.usuario_id = $2
    GROUP BY r.id, r.nome, r.usuario_id, r.criado_em
    `,
    [id, usuarioId]
  );
  return result.rows[0] ?? null;
}

export async function create(data: {
  nome: string;
  usuario_id: string;
}): Promise<RotinaRecord> {
  const result = await pool.query<{ id: string }>(
    "INSERT INTO rotinas (nome, usuario_id) VALUES ($1, $2) RETURNING id",
    [data.nome, data.usuario_id]
  );
  const created = await findByIdAndUser(result.rows[0].id, data.usuario_id);
  return created!;
}

export async function update(
  id: string,
  usuarioId: string,
  data: { nome: string }
): Promise<RotinaRecord | null> {
  const result = await pool.query(
    "UPDATE rotinas SET nome = $1 WHERE id = $2 AND usuario_id = $3 RETURNING id",
    [data.nome, id, usuarioId]
  );
  if (result.rowCount === 0) return null;
  return findByIdAndUser(id, usuarioId);
}

export async function remove(id: string, usuarioId: string): Promise<boolean> {
  const result = await pool.query(
    "DELETE FROM rotinas WHERE id = $1 AND usuario_id = $2",
    [id, usuarioId]
  );
  return (result.rowCount ?? 0) > 0;
}
