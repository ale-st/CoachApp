import { pool } from "../db";

export interface SerieExecucaoRow {
  id: string;
  execucao_id: string;
  numero_serie: number;
  peso_utilizado: number | null;
  repeticoes_realizadas: number | null;
  concluida: boolean;
  tipo: "normal" | "warmup" | "drop" | "failure";
}

export interface SerieAnteriorRow {
  numero_serie: number;
  peso_utilizado: number | null;
  repeticoes_realizadas: number | null;
}

export interface ExecucaoDetalheRow {
  id: string;
  treino_id: string;
  exercicio_id: string;
  exercicio_nome: string;
  grupo_muscular_principal: string | null;
  ordem: number | null;
  anotacoes: string | null;
  series: SerieExecucaoRow[];
  series_anteriores?: SerieAnteriorRow[];
}

export interface TreinoListItem {
  id: string;
  usuario_id: string;
  rotina_id: string | null;
  rotina_nome: string | null;
  iniciado_em: string | null;
  concluido_em: string | null;
  concluido: boolean;
  anotacoes: string | null;
  total_exercicios: number;
  total_series: number;
  volume_total_kg: number;
}

export interface TreinoDetalhe {
  id: string;
  usuario_id: string;
  rotina_id: string | null;
  rotina_nome: string | null;
  iniciado_em: string | null;
  concluido_em: string | null;
  concluido: boolean;
  anotacoes: string | null;
  execucoes: ExecucaoDetalheRow[];
}

export interface RawTreinoStatRow {
  treino_id: string;
  rotina_nome: string | null;
  iniciado_em: string | null;
  concluido_em: string | null;
  concluido: boolean;
  exercicio_id: string | null;
  exercicio_nome: string | null;
  grupo_muscular: string | null;
  peso_utilizado: number | null;
  repeticoes_realizadas: number | null;
}

export async function findAllByUser(usuarioId: string): Promise<TreinoListItem[]> {
  const result = await pool.query<TreinoListItem>(
    `
    SELECT
      t.id,
      t.usuario_id,
      t.rotina_id,
      r.nome AS rotina_nome,
      t.iniciado_em,
      t.concluido_em,
      COALESCE(t.concluido, FALSE) AS concluido,
      t.anotacoes,
      COUNT(DISTINCT CASE WHEN COALESCE(s.concluida, FALSE) = TRUE THEN ex.id END)::int AS total_exercicios,
      COUNT(s.id) FILTER (WHERE COALESCE(s.concluida, FALSE) = TRUE)::int AS total_series,
      COALESCE(SUM(CASE WHEN COALESCE(s.concluida, FALSE) = TRUE THEN COALESCE(s.peso_utilizado, 0) * COALESCE(s.repeticoes_realizadas, 0) ELSE 0 END), 0)::int AS volume_total_kg
    FROM treinos t
    LEFT JOIN rotinas r ON r.id = t.rotina_id
    LEFT JOIN execucao ex ON ex.treino_id = t.id
    LEFT JOIN series_execucao s ON s.execucao_id = ex.id
    WHERE t.usuario_id = $1
    GROUP BY t.id, t.usuario_id, t.rotina_id, r.nome, t.iniciado_em, t.concluido_em, t.concluido, t.anotacoes
    ORDER BY COALESCE(t.iniciado_em, CURRENT_TIMESTAMP) DESC, t.id DESC
    `,
    [usuarioId]
  );
  return result.rows;
}

export async function findPreviousSetsByExercises(
  usuarioId: string,
  currentTreinoId: string,
  exercicioIds: string[]
): Promise<Record<string, SerieAnteriorRow[]>> {
  if (exercicioIds.length === 0) return {};

  const uniqueIds = Array.from(new Set(exercicioIds));
  const res = await pool.query<{
    exercicio_id: string;
    series: SerieAnteriorRow[];
  }>(
    `
    WITH latest_exec AS (
      SELECT DISTINCT ON (ex.exercicio_id)
        ex.id AS execucao_id,
        ex.exercicio_id
      FROM execucao ex
      JOIN treinos t ON t.id = ex.treino_id
      WHERE t.usuario_id = $1
        AND t.id <> $2
        AND COALESCE(t.concluido, FALSE) = TRUE
        AND ex.exercicio_id = ANY($3::uuid[])
      ORDER BY ex.exercicio_id, COALESCE(t.concluido_em, t.iniciado_em) DESC NULLS LAST, t.id DESC
    )
    SELECT
      le.exercicio_id,
      COALESCE(
        json_agg(
          json_build_object(
            'numero_serie', s.numero_serie,
            'peso_utilizado', s.peso_utilizado,
            'repeticoes_realizadas', s.repeticoes_realizadas
          )
          ORDER BY s.numero_serie ASC
        ) FILTER (WHERE s.id IS NOT NULL),
        '[]'
      ) AS series
    FROM latest_exec le
    LEFT JOIN series_execucao s ON s.execucao_id = le.execucao_id
    GROUP BY le.exercicio_id
    `,
    [usuarioId, currentTreinoId, uniqueIds]
  );

  const map: Record<string, SerieAnteriorRow[]> = {};
  for (const row of res.rows) {
    map[row.exercicio_id] = row.series;
  }
  return map;
}

export async function findByIdAndUser(
  id: string,
  usuarioId: string
): Promise<TreinoDetalhe | null> {
  const treinoRes = await pool.query<Omit<TreinoDetalhe, "execucoes">>(
    `
    SELECT
      t.id,
      t.usuario_id,
      t.rotina_id,
      r.nome AS rotina_nome,
      t.iniciado_em,
      t.concluido_em,
      COALESCE(t.concluido, FALSE) AS concluido,
      t.anotacoes
    FROM treinos t
    LEFT JOIN rotinas r ON r.id = t.rotina_id
    WHERE t.id = $1 AND t.usuario_id = $2
    `,
    [id, usuarioId]
  );

  const treino = treinoRes.rows[0];
  if (!treino) return null;

  const execRes = await pool.query<ExecucaoDetalheRow>(
    `
    SELECT
      ex.id,
      ex.treino_id,
      ex.exercicio_id,
      e.nome AS exercicio_nome,
      gm.nome AS grupo_muscular_principal,
      ex.ordem,
      ex.anotacoes,
      COALESCE(
        json_agg(
          json_build_object(
            'id', s.id,
            'execucao_id', s.execucao_id,
            'numero_serie', s.numero_serie,
            'peso_utilizado', s.peso_utilizado,
            'repeticoes_realizadas', s.repeticoes_realizadas,
            'concluida', COALESCE(s.concluida, FALSE),
            'tipo', COALESCE(s.tipo, 'normal')
          )
          ORDER BY s.numero_serie ASC
        ) FILTER (WHERE s.id IS NOT NULL),
        '[]'
      ) AS series
    FROM execucao ex
    JOIN exercicios e ON e.id = ex.exercicio_id
    LEFT JOIN grupos_musculares gm ON gm.id = e.grupo_muscular_id
    LEFT JOIN series_execucao s ON s.execucao_id = ex.id
    WHERE ex.treino_id = $1
    GROUP BY ex.id, ex.treino_id, ex.exercicio_id, e.nome, gm.nome, ex.ordem, ex.anotacoes
    ORDER BY ex.ordem ASC NULLS LAST, ex.id ASC
    `,
    [id]
  );

  const prevMap = await findPreviousSetsByExercises(
    usuarioId,
    id,
    execRes.rows.map((row) => row.exercicio_id)
  );

  return {
    ...treino,
    execucoes: execRes.rows.map((row) => ({
      ...row,
      series_anteriores: prevMap[row.exercicio_id] ?? [],
    })),
  };
}

export async function findActiveByUser(
  usuarioId: string
): Promise<{ id: string } | null> {
  const res = await pool.query<{ id: string }>(
    "SELECT id FROM treinos WHERE usuario_id = $1 AND COALESCE(concluido, FALSE) = FALSE LIMIT 1",
    [usuarioId]
  );
  return res.rows[0] ?? null;
}

export async function findStatusByIdAndUser(
  id: string,
  usuarioId: string
): Promise<{ id: string; concluido: boolean } | null> {
  const res = await pool.query<{ id: string; concluido: boolean }>(
    "SELECT id, COALESCE(concluido, FALSE) AS concluido FROM treinos WHERE id = $1 AND usuario_id = $2",
    [id, usuarioId]
  );
  return res.rows[0] ?? null;
}

export async function rotinaBelongsToUser(
  rotinaId: string,
  usuarioId: string
): Promise<boolean> {
  const res = await pool.query(
    "SELECT id FROM rotinas WHERE id = $1 AND usuario_id = $2",
    [rotinaId, usuarioId]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function create(data: {
  usuario_id: string;
  rotina_id: string | null;
  iniciado_em: string | null;
  concluido_em: string | null;
  concluido: boolean;
  anotacoes: string | null;
  preencher_da_rotina: boolean;
}): Promise<TreinoDetalhe> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const inserted = await client.query<{ id: string }>(
      `
      INSERT INTO treinos (
        usuario_id, rotina_id, iniciado_em, concluido_em, concluido, anotacoes
      )
      VALUES (
        $1,
        $2,
        COALESCE($3::timestamp, CURRENT_TIMESTAMP),
        $4::timestamp,
        $5,
        $6
      )
      RETURNING id
      `,
      [
        data.usuario_id,
        data.rotina_id,
        data.iniciado_em,
        data.concluido_em,
        data.concluido,
        data.anotacoes,
      ]
    );

    const treinoId = inserted.rows[0].id;

    if (data.rotina_id && data.preencher_da_rotina) {
      const modelos = await client.query<{
        exercicio_id: string;
        series_objetivo: number;
        repeticoes_objetivo: number;
        carga_objetivo: number | null;
        ordem: number;
      }>(
        `
        SELECT exercicio_id, series_objetivo, repeticoes_objetivo, carga_objetivo, ordem
        FROM modelo_de_treino
        WHERE rotina_id = $1
        ORDER BY ordem ASC
        `,
        [data.rotina_id]
      );

      for (const modelo of modelos.rows) {
        const execIns = await client.query<{ id: string }>(
          `
          INSERT INTO execucao (treino_id, exercicio_id, ordem, anotacoes)
          VALUES ($1, $2, $3, NULL)
          RETURNING id
          `,
          [treinoId, modelo.exercicio_id, modelo.ordem]
        );
        const execId = execIns.rows[0].id;

        for (let serie = 1; serie <= modelo.series_objetivo; serie++) {
          await client.query(
            `
            INSERT INTO series_execucao (
              execucao_id, numero_serie, peso_utilizado, repeticoes_realizadas, concluida, tipo
            )
            VALUES ($1, $2, $3, $4, FALSE, 'normal')
            `,
            [
              execId,
              serie,
              modelo.carga_objetivo ?? 0,
              modelo.repeticoes_objetivo,
            ]
          );
        }
      }
    }

    await client.query("COMMIT");
    const created = await findByIdAndUser(treinoId, data.usuario_id);
    return created!;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function update(
  id: string,
  usuarioId: string,
  data: {
    iniciado_em?: string | null;
    concluido_em?: string | null;
    concluido?: boolean;
    anotacoes?: string | null;
  }
): Promise<TreinoDetalhe | null> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (data.iniciado_em !== undefined) {
    params.push(data.iniciado_em);
    sets.push(`iniciado_em = $${params.length}::timestamp`);
  }
  if (data.concluido !== undefined) {
    params.push(data.concluido);
    sets.push(`concluido = $${params.length}`);
  }
  if (data.concluido_em !== undefined) {
    params.push(data.concluido_em);
    sets.push(`concluido_em = $${params.length}::timestamp`);
  } else if (data.concluido === true) {
    sets.push(`concluido_em = COALESCE(concluido_em, CURRENT_TIMESTAMP)`);
  }
  if (data.anotacoes !== undefined) {
    params.push(data.anotacoes);
    sets.push(`anotacoes = $${params.length}`);
  }

  if (sets.length === 0) {
    return findByIdAndUser(id, usuarioId);
  }

  params.push(id, usuarioId);
  const result = await pool.query(
    `UPDATE treinos SET ${sets.join(", ")} WHERE id = $${params.length - 1} AND usuario_id = $${params.length} RETURNING id`,
    params
  );

  if (result.rowCount === 0) return null;
  return findByIdAndUser(id, usuarioId);
}

export async function remove(id: string, usuarioId: string): Promise<boolean> {
  const result = await pool.query(
    "DELETE FROM treinos WHERE id = $1 AND usuario_id = $2",
    [id, usuarioId]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function findAllRawStatsByUser(
  usuarioId: string
): Promise<RawTreinoStatRow[]> {
  const result = await pool.query<RawTreinoStatRow>(
    `
    SELECT
      t.id AS treino_id,
      r.nome AS rotina_nome,
      t.iniciado_em,
      t.concluido_em,
      COALESCE(t.concluido, FALSE) AS concluido,
      ex.exercicio_id,
      e.nome AS exercicio_nome,
      gm.nome AS grupo_muscular,
      s.peso_utilizado,
      s.repeticoes_realizadas
    FROM treinos t
    LEFT JOIN rotinas r ON r.id = t.rotina_id
    LEFT JOIN execucao ex ON ex.treino_id = t.id
    LEFT JOIN exercicios e ON e.id = ex.exercicio_id
    LEFT JOIN grupos_musculares gm ON gm.id = e.grupo_muscular_id
    LEFT JOIN series_execucao s ON s.execucao_id = ex.id AND COALESCE(s.concluida, FALSE) = TRUE
    WHERE t.usuario_id = $1
    ORDER BY COALESCE(t.iniciado_em, CURRENT_TIMESTAMP) DESC, t.id DESC
    `,
    [usuarioId]
  );
  return result.rows;
}
