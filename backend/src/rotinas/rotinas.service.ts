import * as rotinasRepository from "./rotinas.repository";
import { createAppError } from "../errors/errorHandler";

export async function listAll(usuarioId: string) {
  return rotinasRepository.findAllByUser(usuarioId);
}

export async function getById(id: string, usuarioId: string) {
  const rotina = await rotinasRepository.findByIdAndUser(id, usuarioId);
  if (!rotina) {
    throw createAppError("Rotina não encontrada.", 404, "ROTINA_NOT_FOUND");
  }
  return rotina;
}

export async function create(usuarioId: string, body: { nome?: string }) {
  const nome = body.nome?.trim();
  if (!nome) {
    throw createAppError("O nome da rotina é obrigatório.", 400, "VALIDATION_ERROR");
  }
  return rotinasRepository.create({ nome, usuario_id: usuarioId });
}

export async function update(
  id: string,
  usuarioId: string,
  body: { nome?: string }
) {
  const nome = body.nome?.trim();
  if (!nome) {
    throw createAppError("O nome da rotina é obrigatório.", 400, "VALIDATION_ERROR");
  }
  const updated = await rotinasRepository.update(id, usuarioId, { nome });
  if (!updated) {
    throw createAppError("Rotina não encontrada.", 404, "ROTINA_NOT_FOUND");
  }
  return updated;
}

export async function remove(id: string, usuarioId: string) {
  const deleted = await rotinasRepository.remove(id, usuarioId);
  if (!deleted) {
    throw createAppError("Rotina não encontrada.", 404, "ROTINA_NOT_FOUND");
  }
}
