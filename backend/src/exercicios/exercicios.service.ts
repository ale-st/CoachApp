import * as exerciciosRepository from "./exercicios.repository";
import { downloadExternalImage } from "./exerciciosExternos.service";
import { createAppError } from "../errors/errorHandler";

function parseBoolean(val: unknown): boolean | undefined {
  if (val === undefined) return undefined;
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    if (val.toLowerCase() === "true") return true;
    if (val.toLowerCase() === "false") return false;
  }
  return Boolean(val);
}

function parseOptionalNumber(val: unknown): number | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === "") return null;
  const num = Number(val);
  if (Number.isNaN(num)) {
    throw createAppError("Valor numérico inválido.", 400, "VALIDATION_ERROR");
  }
  return num;
}

function parseSecondaryIds(val: unknown): number[] | undefined {
  if (val === undefined) return undefined;
  let arr: unknown = val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return [];
    try {
      arr = JSON.parse(trimmed);
    } catch {
      arr = trimmed.split(",").map((s) => s.trim()).filter(Boolean);
    }
  }
  if (!Array.isArray(arr)) {
    throw createAppError(
      "musculos_secundarios_ids deve ser uma lista de IDs.",
      400,
      "VALIDATION_ERROR"
    );
  }
  const ids = arr.map((item) => Number(item));
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw createAppError(
      "Todos os IDs de músculos secundários devem ser inteiros positivos.",
      400,
      "VALIDATION_ERROR"
    );
  }
  return Array.from(new Set(ids));
}

export async function listAll(query?: {
  search?: string;
  grupo_muscular_id?: string;
}) {
  const filters: { search?: string; grupo_muscular_id?: number } = {};
  if (query?.search?.trim()) {
    filters.search = query.search.trim();
  }
  if (query?.grupo_muscular_id !== undefined && query.grupo_muscular_id !== "") {
    const gmId = Number(query.grupo_muscular_id);
    if (!Number.isInteger(gmId)) {
      throw createAppError(
        "grupo_muscular_id deve ser um número inteiro.",
        400,
        "VALIDATION_ERROR"
      );
    }
    filters.grupo_muscular_id = gmId;
  }
  return exerciciosRepository.findAll(filters);
}

export async function getById(id: string) {
  const exercicio = await exerciciosRepository.findById(id);
  if (!exercicio) {
    throw createAppError("Exercício não encontrado.", 404, "EXERCICIO_NOT_FOUND");
  }
  return exercicio;
}

export async function create(
  body: Record<string, unknown>,
  file?: Express.Multer.File
) {
  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  if (!nome) {
    throw createAppError("O nome do exercício é obrigatório.", 400, "VALIDATION_ERROR");
  }

  const descricao =
    body.descricao !== undefined && body.descricao !== null && body.descricao !== ""
      ? String(body.descricao)
      : null;

  const grupo_muscular_id = parseOptionalNumber(body.grupo_muscular_id) ?? null;
  const cardio = parseBoolean(body.cardio) ?? false;
  const equipamento =
    body.equipamento !== undefined && body.equipamento !== null && body.equipamento !== ""
      ? String(body.equipamento)
      : null;
  const musculos_secundarios_ids =
    parseSecondaryIds(body.musculos_secundarios_ids) ?? [];

  let imagem_dados: Buffer | null = file ? file.buffer : null;
  let imagem_mime: string | null = file ? file.mimetype : null;

  if (
    !imagem_dados &&
    typeof body.imagem_externa_url === "string" &&
    body.imagem_externa_url.trim() !== ""
  ) {
    const downloaded = await downloadExternalImage(body.imagem_externa_url);
    imagem_dados = downloaded.buffer;
    imagem_mime = downloaded.mime;
  }

  return exerciciosRepository.create({
    nome,
    descricao,
    grupo_muscular_id,
    cardio,
    equipamento,
    musculos_secundarios_ids,
    imagem_dados,
    imagem_mime,
  });
}

export async function update(
  id: string,
  body: Record<string, unknown>,
  file?: Express.Multer.File
) {
  const data: Parameters<typeof exerciciosRepository.update>[1] = {};

  if (body.nome !== undefined) {
    const nome = String(body.nome).trim();
    if (!nome) {
      throw createAppError("O nome do exercício não pode ser vazio.", 400, "VALIDATION_ERROR");
    }
    data.nome = nome;
  }

  if (body.descricao !== undefined) {
    data.descricao =
      body.descricao === null || body.descricao === ""
        ? null
        : String(body.descricao);
  }

  if (body.grupo_muscular_id !== undefined) {
    data.grupo_muscular_id = parseOptionalNumber(body.grupo_muscular_id);
  }

  if (body.cardio !== undefined) {
    data.cardio = parseBoolean(body.cardio);
  }

  if (body.equipamento !== undefined) {
    data.equipamento =
      body.equipamento === null || body.equipamento === ""
        ? null
        : String(body.equipamento);
  }

  if (body.musculos_secundarios_ids !== undefined) {
    data.musculos_secundarios_ids = parseSecondaryIds(body.musculos_secundarios_ids);
  }

  if (file) {
    data.imagem_dados = file.buffer;
    data.imagem_mime = file.mimetype;
  } else if (
    typeof body.imagem_externa_url === "string" &&
    body.imagem_externa_url.trim() !== ""
  ) {
    const downloaded = await downloadExternalImage(body.imagem_externa_url);
    data.imagem_dados = downloaded.buffer;
    data.imagem_mime = downloaded.mime;
  }

  const updated = await exerciciosRepository.update(id, data);
  if (!updated) {
    throw createAppError("Exercício não encontrado.", 404, "EXERCICIO_NOT_FOUND");
  }
  return updated;
}

export async function remove(id: string) {
  const deleted = await exerciciosRepository.remove(id);
  if (!deleted) {
    throw createAppError("Exercício não encontrado.", 404, "EXERCICIO_NOT_FOUND");
  }
}

export async function uploadImage(id: string, file?: Express.Multer.File) {
  if (!file) {
    throw createAppError(
      "Nenhuma imagem foi enviada no campo 'imagem'.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const updated = await exerciciosRepository.saveImage(
    id,
    file.buffer,
    file.mimetype
  );
  if (!updated) {
    throw createAppError("Exercício não encontrado.", 404, "EXERCICIO_NOT_FOUND");
  }
  return updated;
}

export async function getImage(id: string) {
  const image = await exerciciosRepository.findImageById(id);
  if (!image) {
    throw createAppError(
      "Imagem não encontrada para este exercício.",
      404,
      "IMAGE_NOT_FOUND"
    );
  }
  return image;
}

export async function removeImage(id: string) {
  const ok = await exerciciosRepository.deleteImage(id);
  if (!ok) {
    throw createAppError("Exercício não encontrado.", 404, "EXERCICIO_NOT_FOUND");
  }
}
