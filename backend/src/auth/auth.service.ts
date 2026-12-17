import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import * as authRepository from "./auth.repository";
import { loadConfig } from "../config";
import { createAppError } from "../errors/errorHandler";

const config = loadConfig();

function generateToken(user: {
  id: string;
  email: string;
  nome: string;
  admin: boolean;
}): string {
  return jwt.sign(
    { id: user.id, email: user.email, nome: user.nome, admin: user.admin },
    config.jwtSecret,
    { expiresIn: "7d" }
  );
}

export async function register(input: {
  nome?: string;
  email?: string;
  senha?: string;
}) {
  const nome = input.nome?.trim();
  const email = input.email?.trim().toLowerCase();
  const senha = input.senha;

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

  const existing = await authRepository.findByEmail(email);
  if (existing) {
    throw createAppError(
      "Já existe um usuário cadastrado com este email.",
      409,
      "EMAIL_ALREADY_EXISTS"
    );
  }

  const hashedPassword = await bcrypt.hash(senha, 10);
  const usuario = await authRepository.create({
    nome,
    email,
    senha: hashedPassword,
  });

  const token = generateToken(usuario);
  return { token, usuario };
}

export async function login(input: { email?: string; senha?: string }) {
  const email = input.email?.trim().toLowerCase();
  const senha = input.senha;

  if (!email || !senha) {
    throw createAppError(
      "Email e senha são obrigatórios.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const user = await authRepository.findByEmail(email);
  if (!user) {
    throw createAppError("Credenciais inválidas.", 401, "INVALID_CREDENTIALS");
  }

  const isValid = user.senha.startsWith("$2")
    ? await bcrypt.compare(senha, user.senha)
    : senha === user.senha;

  if (!isValid) {
    throw createAppError("Credenciais inválidas.", 401, "INVALID_CREDENTIALS");
  }

  const usuario = {
    id: user.id,
    nome: user.nome,
    email: user.email,
    admin: Boolean(user.admin),
    foto_perfil: user.foto_perfil ?? null,
  };
  const token = generateToken(usuario);
  return { token, usuario };
}

export async function me(userId: string) {
  const usuario = await authRepository.findById(userId);
  if (!usuario) {
    throw createAppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
  }
  return usuario;
}

export async function updateProfile(
  userId: string,
  body: Record<string, unknown>,
  file?: Express.Multer.File
) {
  const current = await authRepository.findById(userId);
  if (!current) {
    throw createAppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
  }

  const data: {
    nome?: string;
    email?: string;
    senha?: string;
    foto_perfil?: string | null;
  } = {};

  if (body.nome !== undefined) {
    const nome = String(body.nome).trim();
    if (!nome) {
      throw createAppError("O nome não pode ser vazio.", 400, "VALIDATION_ERROR");
    }
    data.nome = nome;
  }

  if (body.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    if (!email) {
      throw createAppError("O email não pode ser vazio.", 400, "VALIDATION_ERROR");
    }
    const existing = await authRepository.findByEmail(email);
    if (existing && existing.id !== userId) {
      throw createAppError(
        "Já existe um usuário cadastrado com este email.",
        409,
        "EMAIL_ALREADY_EXISTS"
      );
    }
    data.email = email;
  }

  if (body.senha !== undefined && String(body.senha) !== "") {
    const senha = String(body.senha);
    if (senha.length < 4) {
      throw createAppError(
        "A senha deve ter pelo menos 4 caracteres.",
        400,
        "VALIDATION_ERROR"
      );
    }
    data.senha = await bcrypt.hash(senha, 10);
  }

  if (file) {
    data.foto_perfil = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
  } else if (body.foto_perfil !== undefined) {
    if (body.foto_perfil === null || String(body.foto_perfil).trim() === "") {
      data.foto_perfil = null;
    } else {
      data.foto_perfil = String(body.foto_perfil).trim();
    }
  }

  const updated = await authRepository.updateProfile(userId, data);
  if (!updated) {
    throw createAppError("Usuário não encontrado.", 404, "USER_NOT_FOUND");
  }
  return updated;
}
