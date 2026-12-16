import * as modelosRepository from "./modelosDeTreino.repository";
import { createAppError } from "../errors/errorHandler";

function parsePositiveInt(value: unknown, field: string): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw createAppError(
      `${field} deve ser um número inteiro positivo.`,
      400,
      "VALIDATION_ERROR"
    );
  }
  return num;
}

export async function listAll(usuarioId: string, rotinaId?: string) {
  return modelosRepository.findAllByUser(usuarioId, rotinaId);
}

export async function getById(id: string, usuarioId: string) {
  const modelo = await modelosRepository.findByIdAndUser(id, usuarioId);
  if (!modelo) {
    throw createAppError("Modelo de treino não encontrado.", 404, "MODELO_NOT_FOUND");
  }
  return modelo;
}

export async function create(usuarioId: string, body: Record<string, unknown>) {
  const rotina_id = typeof body.rotina_id === "string" ? body.rotina_id.trim() : "";
  const exercicio_id =
    typeof body.exercicio_id === "string" ? body.exercicio_id.trim() : "";

  if (!rotina_id || !exercicio_id) {
    throw createAppError(
      "rotina_id e exercicio_id são obrigatórios.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const ownsRotina = await modelosRepository.rotinaBelongsToUser(rotina_id, usuarioId);
  if (!ownsRotina) {
    throw createAppError("Rotina não encontrada.", 404, "ROTINA_NOT_FOUND");
  }

  const hasExercicio = await modelosRepository.exercicioExists(exercicio_id);
  if (!hasExercicio) {
    throw createAppError("Exercício não encontrado.", 404, "EXERCICIO_NOT_FOUND");
  }

  const series_objetivo = parsePositiveInt(body.series_objetivo, "series_objetivo");
  const repeticoes_objetivo = parsePositiveInt(
    body.repeticoes_objetivo,
    "repeticoes_objetivo"
  );

  let carga_objetivo: number | null = null;
  if (body.carga_objetivo !== undefined && body.carga_objetivo !== null && body.carga_objetivo !== "") {
    const carga = Number(body.carga_objetivo);
    if (!Number.isInteger(carga) || carga < 0) {
      throw createAppError(
        "carga_objetivo deve ser um inteiro não negativo.",
        400,
        "VALIDATION_ERROR"
      );
    }
    carga_objetivo = carga;
  }

  const ordem =
    body.ordem !== undefined && body.ordem !== null && body.ordem !== ""
      ? parsePositiveInt(body.ordem, "ordem")
      : await modelosRepository.getNextOrder(rotina_id);

  return modelosRepository.create(usuarioId, {
    rotina_id,
    exercicio_id,
    series_objetivo,
    repeticoes_objetivo,
    carga_objetivo,
    ordem,
  });
}

export async function update(
  id: string,
  usuarioId: string,
  body: Record<string, unknown>
) {
  const data: Parameters<typeof modelosRepository.update>[2] = {};

  if (body.exercicio_id !== undefined) {
    const exercicio_id = String(body.exercicio_id).trim();
    const hasExercicio = await modelosRepository.exercicioExists(exercicio_id);
    if (!hasExercicio) {
      throw createAppError("Exercício não encontrado.", 404, "EXERCICIO_NOT_FOUND");
    }
    data.exercicio_id = exercicio_id;
  }

  if (body.series_objetivo !== undefined) {
    data.series_objetivo = parsePositiveInt(body.series_objetivo, "series_objetivo");
  }

  if (body.repeticoes_objetivo !== undefined) {
    data.repeticoes_objetivo = parsePositiveInt(
      body.repeticoes_objetivo,
      "repeticoes_objetivo"
    );
  }

  if (body.carga_objetivo !== undefined) {
    if (body.carga_objetivo === null || body.carga_objetivo === "") {
      data.carga_objetivo = null;
    } else {
      const carga = Number(body.carga_objetivo);
      if (!Number.isInteger(carga) || carga < 0) {
        throw createAppError(
          "carga_objetivo deve ser um inteiro não negativo.",
          400,
          "VALIDATION_ERROR"
        );
      }
      data.carga_objetivo = carga;
    }
  }

  if (body.ordem !== undefined) {
    data.ordem = parsePositiveInt(body.ordem, "ordem");
  }

  const updated = await modelosRepository.update(id, usuarioId, data);
  if (!updated) {
    throw createAppError("Modelo de treino não encontrado.", 404, "MODELO_NOT_FOUND");
  }
  return updated;
}

export async function remove(id: string, usuarioId: string) {
  const deleted = await modelosRepository.remove(id, usuarioId);
  if (!deleted) {
    throw createAppError("Modelo de treino não encontrado.", 404, "MODELO_NOT_FOUND");
  }
}
