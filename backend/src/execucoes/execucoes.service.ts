import * as execucoesRepository from "./execucoes.repository";
import { createAppError } from "../errors/errorHandler";

const COMPLETED_WORKOUT_ERROR = "Treino já concluído não pode ser editado.";

const VALID_TIPOS = new Set<execucoesRepository.TipoSerie>([
  "normal",
  "warmup",
  "drop",
  "failure",
]);

function parseTipoSerie(
  value: unknown,
  defaultTipo: execucoesRepository.TipoSerie = "normal"
): execucoesRepository.TipoSerie {
  if (value === undefined || value === null || value === "") {
    return defaultTipo;
  }
  const str = String(value).trim().toLowerCase() as execucoesRepository.TipoSerie;
  if (!VALID_TIPOS.has(str)) {
    throw createAppError(
      "tipo deve ser 'normal', 'warmup', 'drop' ou 'failure'.",
      400,
      "VALIDATION_ERROR"
    );
  }
  return str;
}

function parseNonNegativeInt(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw createAppError(
      `${field} deve ser um inteiro não negativo.`,
      400,
      "VALIDATION_ERROR"
    );
  }
  return num;
}

function parsePositiveInt(value: unknown, field: string): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw createAppError(
      `${field} deve ser um inteiro positivo.`,
      400,
      "VALIDATION_ERROR"
    );
  }
  return num;
}

function parseSeriesArray(
  raw: unknown
): execucoesRepository.SerieInput[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    throw createAppError("series deve ser um array.", 400, "VALIDATION_ERROR");
  }
  return raw.map((item, idx) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    const numero_serie =
      obj.numero_serie !== undefined
        ? parsePositiveInt(obj.numero_serie, "numero_serie")
        : idx + 1;
    const peso_utilizado = parseNonNegativeInt(
      obj.peso_utilizado,
      "peso_utilizado"
    );
    const repeticoes_realizadas = parseNonNegativeInt(
      obj.repeticoes_realizadas,
      "repeticoes_realizadas"
    );
    const concluida = Boolean(obj.concluida ?? false);
    const tipo = parseTipoSerie(obj.tipo, "normal");
    return {
      numero_serie,
      peso_utilizado,
      repeticoes_realizadas,
      concluida,
      tipo,
    };
  });
}

export async function listAll(usuarioId: string, treinoId?: string) {
  return execucoesRepository.findAllByUser(usuarioId, treinoId);
}

export async function getById(id: string, usuarioId: string) {
  const execucao = await execucoesRepository.findByIdAndUser(id, usuarioId);
  if (!execucao) {
    throw createAppError("Execução não encontrada.", 404, "EXECUCAO_NOT_FOUND");
  }
  return execucao;
}

export async function create(usuarioId: string, body: Record<string, unknown>) {
  const treino_id =
    typeof body.treino_id === "string" ? body.treino_id.trim() : "";
  const exercicio_id =
    typeof body.exercicio_id === "string" ? body.exercicio_id.trim() : "";

  if (!treino_id || !exercicio_id) {
    throw createAppError(
      "treino_id e exercicio_id são obrigatórios.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const treinoStatus = await execucoesRepository.getTreinoStatus(
    treino_id,
    usuarioId
  );
  if (!treinoStatus) {
    throw createAppError("Treino não encontrado.", 404, "TREINO_NOT_FOUND");
  }
  if (treinoStatus.concluido) {
    throw createAppError(COMPLETED_WORKOUT_ERROR, 409, "TREINO_CONCLUIDO");
  }

  const hasEx = await execucoesRepository.exercicioExists(exercicio_id);
  if (!hasEx) {
    throw createAppError("Exercício não encontrado.", 404, "EXERCICIO_NOT_FOUND");
  }

  const ordem =
    body.ordem !== undefined && body.ordem !== null && body.ordem !== ""
      ? parsePositiveInt(body.ordem, "ordem")
      : await execucoesRepository.getNextOrder(treino_id);

  const anotacoes =
    body.anotacoes !== undefined && body.anotacoes !== null && body.anotacoes !== ""
      ? String(body.anotacoes)
      : null;

  const series = parseSeriesArray(body.series) ?? [];

  return execucoesRepository.create(usuarioId, {
    treino_id,
    exercicio_id,
    ordem,
    anotacoes,
    series,
  });
}

export async function update(
  id: string,
  usuarioId: string,
  body: Record<string, unknown>
) {
  const execStatus = await execucoesRepository.getExecucaoTreinoStatus(
    id,
    usuarioId
  );
  if (!execStatus) {
    throw createAppError("Execução não encontrada.", 404, "EXECUCAO_NOT_FOUND");
  }
  if (execStatus.concluido) {
    throw createAppError(COMPLETED_WORKOUT_ERROR, 409, "TREINO_CONCLUIDO");
  }

  const data: Parameters<typeof execucoesRepository.update>[2] = {};

  if (body.ordem !== undefined) {
    data.ordem =
      body.ordem === null || body.ordem === ""
        ? null
        : parsePositiveInt(body.ordem, "ordem");
  }

  if (body.anotacoes !== undefined) {
    data.anotacoes =
      body.anotacoes === null || body.anotacoes === ""
        ? null
        : String(body.anotacoes);
  }

  if (body.series !== undefined) {
    data.series = parseSeriesArray(body.series);
  }

  const updated = await execucoesRepository.update(id, usuarioId, data);
  if (!updated) {
    throw createAppError("Execução não encontrada.", 404, "EXECUCAO_NOT_FOUND");
  }
  return updated;
}

export async function remove(id: string, usuarioId: string) {
  const execStatus = await execucoesRepository.getExecucaoTreinoStatus(
    id,
    usuarioId
  );
  if (!execStatus) {
    throw createAppError("Execução não encontrada.", 404, "EXECUCAO_NOT_FOUND");
  }
  if (execStatus.concluido) {
    throw createAppError(COMPLETED_WORKOUT_ERROR, 409, "TREINO_CONCLUIDO");
  }

  const deleted = await execucoesRepository.remove(id, usuarioId);
  if (!deleted) {
    throw createAppError("Execução não encontrada.", 404, "EXECUCAO_NOT_FOUND");
  }
}

export async function addSerie(
  execucaoId: string,
  usuarioId: string,
  body: Record<string, unknown>
) {
  const execStatus = await execucoesRepository.getExecucaoTreinoStatus(
    execucaoId,
    usuarioId
  );
  if (!execStatus) {
    throw createAppError("Execução não encontrada.", 404, "EXECUCAO_NOT_FOUND");
  }
  if (execStatus.concluido) {
    throw createAppError(COMPLETED_WORKOUT_ERROR, 409, "TREINO_CONCLUIDO");
  }

  const numero_serie =
    body.numero_serie !== undefined &&
    body.numero_serie !== null &&
    body.numero_serie !== ""
      ? parsePositiveInt(body.numero_serie, "numero_serie")
      : await execucoesRepository.getNextSerieNumber(execucaoId);

  const peso_utilizado = parseNonNegativeInt(
    body.peso_utilizado,
    "peso_utilizado"
  );
  const repeticoes_realizadas = parseNonNegativeInt(
    body.repeticoes_realizadas,
    "repeticoes_realizadas"
  );
  const concluida = Boolean(body.concluida ?? false);
  const tipo = parseTipoSerie(body.tipo, "normal");

  return execucoesRepository.addSerie(execucaoId, {
    numero_serie,
    peso_utilizado,
    repeticoes_realizadas,
    concluida,
    tipo,
  });
}

export async function updateSerie(
  serieId: string,
  usuarioId: string,
  body: Record<string, unknown>
) {
  const serieStatus = await execucoesRepository.getSerieTreinoStatus(
    serieId,
    usuarioId
  );
  if (!serieStatus) {
    throw createAppError("Série não encontrada.", 404, "SERIE_NOT_FOUND");
  }
  if (serieStatus.concluido) {
    throw createAppError(COMPLETED_WORKOUT_ERROR, 409, "TREINO_CONCLUIDO");
  }

  const data: Parameters<typeof execucoesRepository.updateSerie>[2] = {};

  if (body.numero_serie !== undefined) {
    data.numero_serie = parsePositiveInt(body.numero_serie, "numero_serie");
  }
  if (body.peso_utilizado !== undefined) {
    data.peso_utilizado = parseNonNegativeInt(
      body.peso_utilizado,
      "peso_utilizado"
    );
  }
  if (body.repeticoes_realizadas !== undefined) {
    data.repeticoes_realizadas = parseNonNegativeInt(
      body.repeticoes_realizadas,
      "repeticoes_realizadas"
    );
  }
  if (body.concluida !== undefined) {
    data.concluida = Boolean(body.concluida);
  }
  if (body.tipo !== undefined) {
    data.tipo = parseTipoSerie(body.tipo, "normal");
  }

  const updated = await execucoesRepository.updateSerie(serieId, usuarioId, data);
  if (!updated) {
    throw createAppError("Série não encontrada.", 404, "SERIE_NOT_FOUND");
  }
  return updated;
}

export async function removeSerie(serieId: string, usuarioId: string) {
  const serieStatus = await execucoesRepository.getSerieTreinoStatus(
    serieId,
    usuarioId
  );
  if (!serieStatus) {
    throw createAppError("Série não encontrada.", 404, "SERIE_NOT_FOUND");
  }
  if (serieStatus.concluido) {
    throw createAppError(COMPLETED_WORKOUT_ERROR, 409, "TREINO_CONCLUIDO");
  }

  const deleted = await execucoesRepository.removeSerie(serieId, usuarioId);
  if (!deleted) {
    throw createAppError("Série não encontrada.", 404, "SERIE_NOT_FOUND");
  }
}
