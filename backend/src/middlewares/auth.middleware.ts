import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { loadConfig } from "../config";
import { createAppError } from "../errors/errorHandler";

export interface AuthUserPayload {
  id: string;
  email: string;
  nome: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
    }
  }
}

const config = loadConfig();

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(
      createAppError("Token de autenticação não informado.", 401, "UNAUTHORIZED")
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(
      createAppError("Token de autenticação inválido.", 401, "UNAUTHORIZED")
    );
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AuthUserPayload;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      nome: decoded.nome,
    };
    return next();
  } catch {
    return next(
      createAppError("Token de autenticação inválido ou expirado.", 401, "UNAUTHORIZED")
    );
  }
}
