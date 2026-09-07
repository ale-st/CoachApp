import { pool } from "../db";

export async function findAll() {
  const result = await pool.query(`
    SELECT
      e.id,
      e.nome,
      e.descricao,
      gm.nome AS grupo_muscular_principal,
      e.cardio,
      e.equipamento,
      COALESCE(
        json_agg(gms.nome) FILTER (WHERE gms.nome IS NOT NULL),
        '[]'
      ) AS grupos_musculares_secundarios
    FROM exercicios e
    LEFT JOIN grupos_musculares gm ON gm.id = e.grupo_muscular_id
    LEFT JOIN exercicio_musculos_secundarios ems ON ems.exercicio_id = e.id
    LEFT JOIN grupos_musculares gms ON gms.id = ems.grupo_muscular_id
    GROUP BY e.id, e.nome, e.descricao, gm.nome, e.cardio, e.equipamento
    ORDER BY e.nome ASC
  `);
  return result.rows;
}
