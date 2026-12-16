import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import * as authRepository from "./auth.repository";
import { loadConfig } from "../config";
import { createAppError } from "../errors/errorHandler";

const config = loadConfig();

function generateToken(user: { id: string; email: string; nome: string }): string {
  return jwt.sign(
    { id: user.id, email: user.email, nome: user.nome },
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

  const usuario = { id: user.id, nome: user.nome, email: user.email };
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
