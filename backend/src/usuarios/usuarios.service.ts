import bcrypt from "bcryptjs";
import * as usuariosRepository from "./usuarios.repository";
import { createAppError } from "../errors/errorHandler";

export async function listAll() {
  return usuariosRepository.findAll();
}

export async function getById(id: string) {
  const usuario = await usuariosRepository.findById(id);
  if (!usuario) {
    throw createAppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
  }
  return usuario;
}

export async function create(body: {
  nome?: string;
  email?: string;
  senha?: string;
}) {
  const nome = body.nome?.trim();
  const email = body.email?.trim().toLowerCase();
  const senha = body.senha;

  if (!nome || !email || !senha) {
    throw createAppError(
      "Nome, email e senha são obrigatórios.",
      400,
      "VALIDATION_ERROR"
    );
  }

  if (senha.length < 4) {
    throw createAppError(
      "A senha deve ter pelo menos 4 caracteres.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const existing = await usuariosRepository.findByEmail(email);
  if (existing) {
    throw createAppError(
      "Já existe um usuário cadastrado com este email.",
      409,
      "EMAIL_ALREADY_EXISTS"
    );
  }

  const hashedPassword = await bcrypt.hash(senha, 10);
  return usuariosRepository.create({ nome, email, senha: hashedPassword });
}

export async function update(
  id: string,
  body: { nome?: string; email?: string; senha?: string }
) {
  const current = await usuariosRepository.findById(id);
  if (!current) {
    throw createAppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
  }

  const data: { nome?: string; email?: string; senha?: string } = {};

  if (body.nome !== undefined) {
    const nome = body.nome.trim();
    if (!nome) {
      throw createAppError("O nome não pode ser vazio.", 400, "VALIDATION_ERROR");
    }
    data.nome = nome;
  }

  if (body.email !== undefined) {
    const email = body.email.trim().toLowerCase();
    if (!email) {
      throw createAppError("O email não pode ser vazio.", 400, "VALIDATION_ERROR");
    }
    const existing = await usuariosRepository.findByEmail(email);
    if (existing && existing.id !== id) {
      throw createAppError(
        "Já existe um usuário cadastrado com este email.",
        409,
        "EMAIL_ALREADY_EXISTS"
      );
    }
    data.email = email;
  }

  if (body.senha !== undefined && body.senha !== "") {
    if (body.senha.length < 4) {
      throw createAppError(
        "A senha deve ter pelo menos 4 caracteres.",
        400,
        "VALIDATION_ERROR"
      );
    }
    data.senha = await bcrypt.hash(body.senha, 10);
  }

  const updated = await usuariosRepository.update(id, data);
  if (!updated) {
    throw createAppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
  }
  return updated;
}

export async function remove(id: string) {
  const deleted = await usuariosRepository.remove(id);
  if (!deleted) {
    throw createAppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
  }
}
