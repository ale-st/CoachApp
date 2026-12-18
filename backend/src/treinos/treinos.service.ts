import * as treinosRepository from "./treinos.repository";
import { createAppError } from "../errors/errorHandler";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Fórmula de Epley para estimar 1RM (repetição máxima): peso * (1 + reps / 30) */
function estimate1RM(peso: number, reps: number): number {
  if (peso <= 0 || reps <= 0) return 0;
  if (reps === 1) return peso;
  return round2(peso * (1 + reps / 30));
}

function calcDurationMinutes(
  iniciadoEm: string | null,
  concluidoEm: string | null
): number | null {
  if (!iniciadoEm || !concluidoEm) return null;
  const start = new Date(iniciadoEm).getTime();
  const end = new Date(concluidoEm).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return round2((end - start) / 60000);
}

export async function listAll(usuarioId: string) {
  return treinosRepository.findAllByUser(usuarioId);
}

export async function getById(id: string, usuarioId: string) {
  const treino = await treinosRepository.findByIdAndUser(id, usuarioId);
  if (!treino) {
    throw createAppError("Treino não encontrado.", 404, "TREINO_NOT_FOUND");
  }
  return treino;
}

export async function create(usuarioId: string, body: Record<string, unknown>) {
  const rotina_id =
    typeof body.rotina_id === "string" && body.rotina_id.trim()
      ? body.rotina_id.trim()
      : null;

  if (rotina_id) {
    const owns = await treinosRepository.rotinaBelongsToUser(rotina_id, usuarioId);
    if (!owns) {
      throw createAppError("Rotina não encontrada.", 404, "ROTINA_NOT_FOUND");
    }
  }

  const iniciado_em =
    typeof body.iniciado_em === "string" && body.iniciado_em.trim()
      ? body.iniciado_em.trim()
      : null;

  const concluido = Boolean(body.concluido ?? false);
  if (!concluido) {
    const active = await treinosRepository.findActiveByUser(usuarioId);
    if (active) {
      throw createAppError(
        "Você já possui um treino em andamento. Finalize ou exclua o treino atual antes de iniciar outro.",
        409,
        "TREINO_EM_ANDAMENTO"
      );
    }
  }
  const concluido_em =
    typeof body.concluido_em === "string" && body.concluido_em.trim()
      ? body.concluido_em.trim()
      : concluido
        ? new Date().toISOString()
        : null;

  const anotacoes =
    body.anotacoes !== undefined && body.anotacoes !== null && body.anotacoes !== ""
      ? String(body.anotacoes)
      : null;

  const preencher_da_rotina = body.preencher_da_rotina !== false;

  return treinosRepository.create({
    usuario_id: usuarioId,
    rotina_id,
    iniciado_em,
    concluido_em,
    concluido,
    anotacoes,
    preencher_da_rotina,
  });
}

export async function update(
  id: string,
  usuarioId: string,
  body: Record<string, unknown>
) {
  const existing = await treinosRepository.findStatusByIdAndUser(id, usuarioId);
  if (!existing) {
    throw createAppError("Treino não encontrado.", 404, "TREINO_NOT_FOUND");
  }
  if (existing.concluido) {
    throw createAppError(
      "Treino já concluído não pode ser editado.",
      409,
      "TREINO_CONCLUIDO"
    );
  }

  const data: Parameters<typeof treinosRepository.update>[2] = {};

  if (body.iniciado_em !== undefined) {
    data.iniciado_em =
      body.iniciado_em === null || body.iniciado_em === ""
        ? null
        : String(body.iniciado_em);
  }
  if (body.concluido !== undefined) {
    data.concluido = Boolean(body.concluido);
  }
  if (body.concluido_em !== undefined) {
    data.concluido_em =
      body.concluido_em === null || body.concluido_em === ""
        ? null
        : String(body.concluido_em);
  }
  if (body.anotacoes !== undefined) {
    data.anotacoes =
      body.anotacoes === null || body.anotacoes === ""
        ? null
        : String(body.anotacoes);
  }

  const updated = await treinosRepository.update(id, usuarioId, data);
  if (!updated) {
    throw createAppError("Treino não encontrado.", 404, "TREINO_NOT_FOUND");
  }
  return updated;
}

export async function remove(id: string, usuarioId: string) {
  const deleted = await treinosRepository.remove(id, usuarioId);
  if (!deleted) {
    throw createAppError("Treino não encontrado.", 404, "TREINO_NOT_FOUND");
  }
}

export async function getResumo(id: string, usuarioId: string) {
  const treino = await getById(id, usuarioId);

  let totalSeries = 0;
  let totalRepeticoes = 0;
  let volumeTotalKg = 0;

  const grupoMap = new Map<string, number>();

  const porExercicio: Array<{
    exercicio_id: string;
    exercicio_nome: string;
    grupo_muscular: string;
    total_series: number;
    total_repeticoes: number;
    volume_kg: number;
    maior_carga_kg: number;
    melhor_1rm_estimado_kg: number;
  }> = [];

  for (const ex of treino.execucoes) {
    const completedSeries = ex.series.filter((s) => Boolean(s.concluida));
    if (completedSeries.length === 0) continue;

    const grupo = ex.grupo_muscular_principal ?? "Sem grupo";
    let exSeries = 0;
    let exReps = 0;
    let exVolume = 0;
    let maiorCarga = 0;
    let melhor1RM = 0;

    for (const s of completedSeries) {
      const peso = s.peso_utilizado ?? 0;
      const reps = s.repeticoes_realizadas ?? 0;
      exSeries += 1;
      exReps += reps;
      exVolume += peso * reps;
      if (peso > maiorCarga) maiorCarga = peso;
      const est = estimate1RM(peso, reps);
      if (est > melhor1RM) melhor1RM = est;
    }

    totalSeries += exSeries;
    totalRepeticoes += exReps;
    volumeTotalKg += exVolume;
    grupoMap.set(grupo, (grupoMap.get(grupo) ?? 0) + exVolume);

    porExercicio.push({
      exercicio_id: ex.exercicio_id,
      exercicio_nome: ex.exercicio_nome,
      grupo_muscular: grupo,
      total_series: exSeries,
      total_repeticoes: exReps,
      volume_kg: exVolume,
      maior_carga_kg: maiorCarga,
      melhor_1rm_estimado_kg: melhor1RM,
    });
  }

  const porGrupoMuscular = Array.from(grupoMap.entries())
    .map(([grupo_muscular, volume_kg]) => ({
      grupo_muscular,
      volume_kg,
      percentual_volume:
        volumeTotalKg > 0 ? round2((volume_kg / volumeTotalKg) * 100) : 0,
    }))
    .sort((a, b) => b.volume_kg - a.volume_kg);

  return {
    treino_id: treino.id,
    rotina_nome: treino.rotina_nome ?? "Treino Livre",
    duracao_minutos: calcDurationMinutes(treino.iniciado_em, treino.concluido_em),
    concluido: treino.concluido,
    total_exercicios: porExercicio.length,
    total_series: totalSeries,
    total_repeticoes: totalRepeticoes,
    volume_total_kg: volumeTotalKg,
    por_exercicio: porExercicio,
    por_grupo_muscular: porGrupoMuscular,
  };
}

export async function getEstatisticas(usuarioId: string) {
  const rows = await treinosRepository.findAllRawStatsByUser(usuarioId);

  const treinosMap = new Map<
    string,
    {
      treino_id: string;
      data: string | null;
      rotina_nome: string;
      concluido: boolean;
      duracao_minutos: number | null;
      volume_total_kg: number;
      total_series: number;
    }
  >();

  const grupoMap = new Map<string, { total_series: number; volume_kg: number }>();
  const recordesMap = new Map<
    string,
    {
      exercicio_id: string;
      exercicio_nome: string;
      maior_peso_kg: number;
      melhor_1rm_estimado_kg: number;
    }
  >();

  let volumeTotalHistorico = 0;

  for (const row of rows) {
    if (!treinosMap.has(row.treino_id)) {
      treinosMap.set(row.treino_id, {
        treino_id: row.treino_id,
        data: row.iniciado_em,
        rotina_nome: row.rotina_nome ?? "Treino Livre",
        concluido: row.concluido,
        duracao_minutos: calcDurationMinutes(row.iniciado_em, row.concluido_em),
        volume_total_kg: 0,
        total_series: 0,
      });
    }

    const treinoAgg = treinosMap.get(row.treino_id)!;

    if (row.exercicio_id && row.peso_utilizado !== null && row.repeticoes_realizadas !== null) {
      const peso = row.peso_utilizado;
      const reps = row.repeticoes_realizadas;
      const vol = peso * reps;

      treinoAgg.volume_total_kg += vol;
      treinoAgg.total_series += 1;
      volumeTotalHistorico += vol;

      const grupo = row.grupo_muscular ?? "Sem grupo";
      const gEntry = grupoMap.get(grupo) ?? { total_series: 0, volume_kg: 0 };
      gEntry.total_series += 1;
      gEntry.volume_kg += vol;
      grupoMap.set(grupo, gEntry);

      const est1rm = estimate1RM(peso, reps);
      const rec = recordesMap.get(row.exercicio_id) ?? {
        exercicio_id: row.exercicio_id,
        exercicio_nome: row.exercicio_nome ?? "Exercício",
        maior_peso_kg: 0,
        melhor_1rm_estimado_kg: 0,
      };
      if (peso > rec.maior_peso_kg) rec.maior_peso_kg = peso;
      if (est1rm > rec.melhor_1rm_estimado_kg) rec.melhor_1rm_estimado_kg = est1rm;
      recordesMap.set(row.exercicio_id, rec);
    }
  }

  const treinosList = Array.from(treinosMap.values());
  const totalTreinos = treinosList.length;
  const treinosConcluidos = treinosList.filter((t) => t.concluido).length;
  const mediaVolumePorTreino =
    totalTreinos > 0 ? round2(volumeTotalHistorico / totalTreinos) : 0;

  const durations = treinosList
    .map((t) => t.duracao_minutos)
    .filter((d): d is number => d !== null);
  const duracaoMediaMinutos =
    durations.length > 0
      ? round2(durations.reduce((acc, v) => acc + v, 0) / durations.length)
      : null;

  const distribuicaoGruposMusculares = Array.from(grupoMap.entries())
    .map(([grupo_muscular, stats]) => ({
      grupo_muscular,
      total_series: stats.total_series,
      volume_kg: stats.volume_kg,
      percentual_volume:
        volumeTotalHistorico > 0
          ? round2((stats.volume_kg / volumeTotalHistorico) * 100)
          : 0,
    }))
    .sort((a, b) => b.volume_kg - a.volume_kg);

  const recordesPessoais = Array.from(recordesMap.values()).sort(
    (a, b) => b.melhor_1rm_estimado_kg - a.melhor_1rm_estimado_kg
  );

  const evolucaoRecente = treinosList.slice(0, 10).map((t) => ({
    treino_id: t.treino_id,
    data: t.data,
    rotina_nome: t.rotina_nome,
    volume_total_kg: t.volume_total_kg,
    total_series: t.total_series,
  }));

  return {
    total_treinos: totalTreinos,
    treinos_concluidos: treinosConcluidos,
    volume_total_historico_kg: volumeTotalHistorico,
    media_volume_por_treino_kg: mediaVolumePorTreino,
    duracao_media_minutos: duracaoMediaMinutos,
    distribuicao_grupos_musculares: distribuicaoGruposMusculares,
    recordes_pessoais: recordesPessoais,
    evolucao_recente: evolucaoRecente,
  };
}
