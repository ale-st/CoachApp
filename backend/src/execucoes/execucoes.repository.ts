import { pool } from "../db";

export type TipoSerie = "normal" | "warmup" | "drop" | "failure";

export interface SerieInput {
  numero_serie: number;
  peso_utilizado: number | null;
  repeticoes_realizadas: number | null;
  concluida?: boolean;
  tipo?: TipoSerie;
}

export interface SerieRecord {
  id: string;
  execucao_id: string;
  numero_serie: number;
  peso_utilizado: number | null;
  repeticoes_realizadas: number | null;
  concluida: boolean;
  tipo: TipoSerie;
}

export interface ExecucaoRecord {
  id: string;
  treino_id: string;
  exercicio_id: string;
  exercicio_nome: string;
  grupo_muscular_principal: string | null;
  ordem: number | null;
  anotacoes: string | null;
  series: SerieRecord[];
}

const BASE_SELECT = `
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
  JOIN treinos t ON t.id = ex.treino_id
  JOIN exercicios e ON e.id = ex.exercicio_id
  LEFT JOIN grupos_musculares gm ON gm.id = e.grupo_muscular_id
  LEFT JOIN series_execucao s ON s.execucao_id = ex.id
`;

const SERIE_RETURN_COLS =
  "id, execucao_id, numero_serie, peso_utilizado, repeticoes_realizadas, COALESCE(concluida, FALSE) AS concluida, COALESCE(tipo, 'normal') AS tipo";

export async function findAllByUser(
  usuarioId: string,
  treinoId?: string
): Promise<ExecucaoRecord[]> {
  const params: unknown[] = [usuarioId];
  let where = "WHERE t.usuario_id = $1";
  if (treinoId) {
    params.push(treinoId);
    where += ` AND ex.treino_id = $${params.length}`;
  }

  const result = await pool.query<ExecucaoRecord>(
    `
    ${BASE_SELECT}
    ${where}
    GROUP BY ex.id, ex.treino_id, ex.exercicio_id, e.nome, gm.nome, ex.ordem, ex.anotacoes
    ORDER BY ex.ordem ASC NULLS LAST, ex.id ASC
    `,
    params
  );
  return result.rows;
}

export async function findByIdAndUser(
  id: string,
  usuarioId: string
): Promise<ExecucaoRecord | null> {
  const result = await pool.query<ExecucaoRecord>(
    `
    ${BASE_SELECT}
    WHERE ex.id = $1 AND t.usuario_id = $2
    GROUP BY ex.id, ex.treino_id, ex.exercicio_id, e.nome, gm.nome, ex.ordem, ex.anotacoes
    `,
    [id, usuarioId]
  );
  return result.rows[0] ?? null;
}

export async function getTreinoStatus(
  treinoId: string,
  usuarioId: string
): Promise<{ id: string; concluido: boolean } | null> {
  const res = await pool.query<{ id: string; concluido: boolean }>(
    "SELECT id, COALESCE(concluido, FALSE) AS concluido FROM treinos WHERE id = $1 AND usuario_id = $2",
    [treinoId, usuarioId]
  );
  return res.rows[0] ?? null;
}

export async function getExecucaoTreinoStatus(
  execucaoId: string,
  usuarioId: string
): Promise<{ id: string; concluido: boolean } | null> {
  const res = await pool.query<{ id: string; concluido: boolean }>(
    `
    SELECT t.id, COALESCE(t.concluido, FALSE) AS concluido
    FROM execucao ex
    JOIN treinos t ON t.id = ex.treino_id
    WHERE ex.id = $1 AND t.usuario_id = $2
    `,
    [execucaoId, usuarioId]
  );
  return res.rows[0] ?? null;
}

export async function getSerieTreinoStatus(
  serieId: string,
  usuarioId: string
): Promise<{ id: string; concluido: boolean } | null> {
  const res = await pool.query<{ id: string; concluido: boolean }>(
    `
    SELECT t.id, COALESCE(t.concluido, FALSE) AS concluido
    FROM series_execucao s
    JOIN execucao ex ON ex.id = s.execucao_id
    JOIN treinos t ON t.id = ex.treino_id
    WHERE s.id = $1 AND t.usuario_id = $2
    `,
    [serieId, usuarioId]
  );
  return res.rows[0] ?? null;
}

export async function treinoBelongsToUser(
  treinoId: string,
  usuarioId: string
): Promise<boolean> {
  const res = await pool.query(
    "SELECT id FROM treinos WHERE id = $1 AND usuario_id = $2",
    [treinoId, usuarioId]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function exercicioExists(exercicioId: string): Promise<boolean> {
  const res = await pool.query("SELECT id FROM exercicios WHERE id = $1", [
    exercicioId,
  ]);
  return (res.rowCount ?? 0) > 0;
}

export async function getNextOrder(treinoId: string): Promise<number> {
  const res = await pool.query<{ next_ordem: number }>(
    "SELECT COALESCE(MAX(ordem), 0) + 1 AS next_ordem FROM execucao WHERE treino_id = $1",
    [treinoId]
  );
  return res.rows[0].next_ordem;
}

export async function create(
  usuarioId: string,
  data: {
    treino_id: string;
    exercicio_id: string;
    ordem: number;
    anotacoes: string | null;
    series: SerieInput[];
  }
): Promise<ExecucaoRecord> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const inserted = await client.query<{ id: string }>(
      `
      INSERT INTO execucao (treino_id, exercicio_id, ordem, anotacoes)
      VALUES ($1, $2, $3, $4)
      RETURNING id
      `,
      [data.treino_id, data.exercicio_id, data.ordem, data.anotacoes]
    );
    const execId = inserted.rows[0].id;

    for (const s of data.series) {
      await client.query(
        `
        INSERT INTO series_execucao (
          execucao_id, numero_serie, peso_utilizado, repeticoes_realizadas, concluida, tipo
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
          execId,
          s.numero_serie,
          s.peso_utilizado,
          s.repeticoes_realizadas,
          Boolean(s.concluida ?? false),
          s.tipo ?? "normal",
        ]
      );
    }

    await client.query("COMMIT");
    const created = await findByIdAndUser(execId, usuarioId);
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
    ordem?: number | null;
    anotacoes?: string | null;
    series?: SerieInput[];
  }
): Promise<ExecucaoRecord | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const ownership = await client.query(
      `
      SELECT ex.id
      FROM execucao ex
      JOIN treinos t ON t.id = ex.treino_id
      WHERE ex.id = $1 AND t.usuario_id = $2
      `,
      [id, usuarioId]
    );
    if (ownership.rowCount === 0) {
      await client.query("ROLLBACK");
      return null;
    }

    const sets: string[] = [];
    const params: unknown[] = [];

    if (data.ordem !== undefined) {
      params.push(data.ordem);
      sets.push(`ordem = $${params.length}`);
    }
    if (data.anotacoes !== undefined) {
      params.push(data.anotacoes);
      sets.push(`anotacoes = $${params.length}`);
    }

    if (sets.length > 0) {
      params.push(id);
      await client.query(
        `UPDATE execucao SET ${sets.join(", ")} WHERE id = $${params.length}`,
        params
      );
    }

    if (data.series !== undefined) {
      await client.query("DELETE FROM series_execucao WHERE execucao_id = $1", [
        id,
      ]);
      for (const s of data.series) {
        await client.query(
          `
          INSERT INTO series_execucao (
            execucao_id, numero_serie, peso_utilizado, repeticoes_realizadas, concluida, tipo
          )
          VALUES ($1, $2, $3, $4, $5, $6)
          `,
          [
            id,
            s.numero_serie,
            s.peso_utilizado,
            s.repeticoes_realizadas,
            Boolean(s.concluida ?? false),
            s.tipo ?? "normal",
          ]
        );
      }
    }

    await client.query("COMMIT");
    return findByIdAndUser(id, usuarioId);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function remove(id: string, usuarioId: string): Promise<boolean> {
  const result = await pool.query(
    `
    DELETE FROM execucao ex
    USING treinos t
    WHERE ex.treino_id = t.id
      AND ex.id = $1
      AND t.usuario_id = $2
    `,
    [id, usuarioId]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function getNextSerieNumber(execucaoId: string): Promise<number> {
  const res = await pool.query<{ next_num: number }>(
    "SELECT COALESCE(MAX(numero_serie), 0) + 1 AS next_num FROM series_execucao WHERE execucao_id = $1",
    [execucaoId]
  );
  return res.rows[0].next_num;
}

export async function addSerie(
  execucaoId: string,
  data: SerieInput
): Promise<SerieRecord> {
  const res = await pool.query<SerieRecord>(
    `
    INSERT INTO series_execucao (
      execucao_id, numero_serie, peso_utilizado, repeticoes_realizadas, concluida, tipo
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING ${SERIE_RETURN_COLS}
    `,
    [
      execucaoId,
      data.numero_serie,
      data.peso_utilizado,
      data.repeticoes_realizadas,
      Boolean(data.concluida ?? false),
      data.tipo ?? "normal",
    ]
  );
  return res.rows[0];
}

export async function updateSerie(
  serieId: string,
  usuarioId: string,
  data: {
    numero_serie?: number;
    peso_utilizado?: number | null;
    repeticoes_realizadas?: number | null;
    concluida?: boolean;
    tipo?: TipoSerie;
  }
): Promise<SerieRecord | null> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (data.numero_serie !== undefined) {
    params.push(data.numero_serie);
    sets.push(`numero_serie = $${params.length}`);
  }
  if (data.peso_utilizado !== undefined) {
    params.push(data.peso_utilizado);
    sets.push(`peso_utilizado = $${params.length}`);
  }
  if (data.repeticoes_realizadas !== undefined) {
    params.push(data.repeticoes_realizadas);
    sets.push(`repeticoes_realizadas = $${params.length}`);
  }
  if (data.concluida !== undefined) {
    params.push(data.concluida);
    sets.push(`concluida = $${params.length}`);
  }
  if (data.tipo !== undefined) {
    params.push(data.tipo);
    sets.push(`tipo = $${params.length}`);
  }

  if (sets.length === 0) {
    const cur = await pool.query<SerieRecord>(
      `
      SELECT s.id, s.execucao_id, s.numero_serie, s.peso_utilizado, s.repeticoes_realizadas,
             COALESCE(s.concluida, FALSE) AS concluida, COALESCE(s.tipo, 'normal') AS tipo
      FROM series_execucao s
      JOIN execucao ex ON ex.id = s.execucao_id
      JOIN treinos t ON t.id = ex.treino_id
      WHERE s.id = $1 AND t.usuario_id = $2
      `,
      [serieId, usuarioId]
    );
    return cur.rows[0] ?? null;
  }

  params.push(serieId, usuarioId);
  const res = await pool.query<SerieRecord>(
    `
    UPDATE series_execucao s
    SET ${sets.join(", ")}
    FROM execucao ex, treinos t
    WHERE s.execucao_id = ex.id
      AND ex.treino_id = t.id
      AND s.id = $${params.length - 1}
      AND t.usuario_id = $${params.length}
    RETURNING s.id, s.execucao_id, s.numero_serie, s.peso_utilizado, s.repeticoes_realizadas,
              COALESCE(s.concluida, FALSE) AS concluida, COALESCE(s.tipo, 'normal') AS tipo
    `,
    params
  );

  return res.rows[0] ?? null;
}

export async function removeSerie(
  serieId: string,
  usuarioId: string
): Promise<boolean> {
  const res = await pool.query(
    `
    DELETE FROM series_execucao s
    USING execucao ex, treinos t
    WHERE s.execucao_id = ex.id
      AND ex.treino_id = t.id
      AND s.id = $1
      AND t.usuario_id = $2
    `,
    [serieId, usuarioId]
  );
  return (res.rowCount ?? 0) > 0;
}
