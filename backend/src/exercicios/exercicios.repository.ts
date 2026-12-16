import { pool } from "../db";

export interface ExercicioRecord {
  id: string;
  nome: string;
  descricao: string | null;
  grupo_muscular_id: number | null;
  grupo_muscular_principal: string | null;
  cardio: boolean;
  equipamento: string | null;
  tem_imagem: boolean;
  imagem_url: string | null;
  grupos_musculares_secundarios: Array<{ id: number; nome: string }>;
}

const BASE_SELECT = `
  SELECT
    e.id,
    e.nome,
    e.descricao,
    e.grupo_muscular_id,
    gm.nome AS grupo_muscular_principal,
    COALESCE(e.cardio, FALSE) AS cardio,
    e.equipamento,
    (e.imagem_dados IS NOT NULL) AS tem_imagem,
    CASE
      WHEN e.imagem_dados IS NOT NULL THEN '/api/exercicios/' || e.id::text || '/imagem'
      ELSE NULL
    END AS imagem_url,
    COALESCE(
      json_agg(
        DISTINCT jsonb_build_object('id', gms.id, 'nome', gms.nome)
      ) FILTER (WHERE gms.id IS NOT NULL),
      '[]'
    ) AS grupos_musculares_secundarios
  FROM exercicios e
  LEFT JOIN grupos_musculares gm ON gm.id = e.grupo_muscular_id
  LEFT JOIN exercicio_musculos_secundarios ems ON ems.exercicio_id = e.id
  LEFT JOIN grupos_musculares gms ON gms.id = ems.grupo_muscular_id
`;

export async function findAll(filters?: {
  search?: string;
  grupo_muscular_id?: number;
}): Promise<ExercicioRecord[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters?.search) {
    params.push(`%${filters.search}%`);
    conditions.push(`e.nome ILIKE $${params.length}`);
  }

  if (filters?.grupo_muscular_id !== undefined) {
    params.push(filters.grupo_muscular_id);
    conditions.push(`e.grupo_muscular_id = $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const result = await pool.query<ExercicioRecord>(
    `
    ${BASE_SELECT}
    ${whereClause}
    GROUP BY e.id, e.nome, e.descricao, e.grupo_muscular_id, gm.nome, e.cardio, e.equipamento, e.imagem_dados
    ORDER BY e.nome ASC
    `,
    params
  );

  return result.rows;
}

export async function findById(id: string): Promise<ExercicioRecord | null> {
  const result = await pool.query<ExercicioRecord>(
    `
    ${BASE_SELECT}
    WHERE e.id = $1
    GROUP BY e.id, e.nome, e.descricao, e.grupo_muscular_id, gm.nome, e.cardio, e.equipamento, e.imagem_dados
    `,
    [id]
  );

  return result.rows[0] ?? null;
}

export async function create(data: {
  nome: string;
  descricao: string | null;
  grupo_muscular_id: number | null;
  cardio: boolean;
  equipamento: string | null;
  musculos_secundarios_ids: number[];
  imagem_dados: Buffer | null;
  imagem_mime: string | null;
}): Promise<ExercicioRecord> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const inserted = await client.query<{ id: string }>(
      `
      INSERT INTO exercicios (
        nome, descricao, grupo_muscular_id, cardio, equipamento, imagem_dados, imagem_mime
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id
      `,
      [
        data.nome,
        data.descricao,
        data.grupo_muscular_id,
        data.cardio,
        data.equipamento,
        data.imagem_dados,
        data.imagem_mime,
      ]
    );

    const newId = inserted.rows[0].id;

    for (const gmId of data.musculos_secundarios_ids) {
      await client.query(
        `
        INSERT INTO exercicio_musculos_secundarios (exercicio_id, grupo_muscular_id)
        VALUES ($1, $2)
        ON CONFLICT DO NOTHING
        `,
        [newId, gmId]
      );
    }

    await client.query("COMMIT");
    const created = await findById(newId);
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
  data: {
    nome?: string;
    descricao?: string | null;
    grupo_muscular_id?: number | null;
    cardio?: boolean;
    equipamento?: string | null;
    musculos_secundarios_ids?: number[];
    imagem_dados?: Buffer | null;
    imagem_mime?: string | null;
  }
): Promise<ExercicioRecord | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const sets: string[] = [];
    const params: unknown[] = [];

    if (data.nome !== undefined) {
      params.push(data.nome);
      sets.push(`nome = $${params.length}`);
    }
    if (data.descricao !== undefined) {
      params.push(data.descricao);
      sets.push(`descricao = $${params.length}`);
    }
    if (data.grupo_muscular_id !== undefined) {
      params.push(data.grupo_muscular_id);
      sets.push(`grupo_muscular_id = $${params.length}`);
    }
    if (data.cardio !== undefined) {
      params.push(data.cardio);
      sets.push(`cardio = $${params.length}`);
    }
    if (data.equipamento !== undefined) {
      params.push(data.equipamento);
      sets.push(`equipamento = $${params.length}`);
    }
    if (data.imagem_dados !== undefined) {
      params.push(data.imagem_dados);
      sets.push(`imagem_dados = $${params.length}`);
    }
    if (data.imagem_mime !== undefined) {
      params.push(data.imagem_mime);
      sets.push(`imagem_mime = $${params.length}`);
    }

    if (sets.length > 0) {
      params.push(id);
      const upd = await client.query(
        `UPDATE exercicios SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING id`,
        params
      );
      if (upd.rowCount === 0) {
        await client.query("ROLLBACK");
        return null;
      }
    } else {
      const exists = await client.query("SELECT id FROM exercicios WHERE id = $1", [id]);
      if (exists.rowCount === 0) {
        await client.query("ROLLBACK");
        return null;
      }
    }

    if (data.musculos_secundarios_ids !== undefined) {
      await client.query(
        "DELETE FROM exercicio_musculos_secundarios WHERE exercicio_id = $1",
        [id]
      );
      for (const gmId of data.musculos_secundarios_ids) {
        await client.query(
          `
          INSERT INTO exercicio_musculos_secundarios (exercicio_id, grupo_muscular_id)
          VALUES ($1, $2)
          ON CONFLICT DO NOTHING
          `,
          [id, gmId]
        );
      }
    }

    await client.query("COMMIT");
    return findById(id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function remove(id: string): Promise<boolean> {
  const result = await pool.query("DELETE FROM exercicios WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function saveImage(
  id: string,
  buffer: Buffer,
  mime: string
): Promise<ExercicioRecord | null> {
  const result = await pool.query(
    "UPDATE exercicios SET imagem_dados = $1, imagem_mime = $2 WHERE id = $3 RETURNING id",
    [buffer, mime, id]
  );
  if (result.rowCount === 0) return null;
  return findById(id);
}

export async function findImageById(
  id: string
): Promise<{ imagem_dados: Buffer; imagem_mime: string } | null> {
  const result = await pool.query<{
    imagem_dados: Buffer | null;
    imagem_mime: string | null;
  }>("SELECT imagem_dados, imagem_mime FROM exercicios WHERE id = $1", [id]);

  const row = result.rows[0];
  if (!row || !row.imagem_dados || !row.imagem_mime) {
    return null;
  }

  return {
    imagem_dados: row.imagem_dados,
    imagem_mime: row.imagem_mime,
  };
}

export async function deleteImage(id: string): Promise<boolean> {
  const result = await pool.query(
    "UPDATE exercicios SET imagem_dados = NULL, imagem_mime = NULL WHERE id = $1",
    [id]
  );
  return (result.rowCount ?? 0) > 0;
}
