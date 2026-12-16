import { Request, Response, NextFunction } from "express";

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export function createAppError(
  message: string,
  statusCode: number,
  code: string
): AppError {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
) {
  console.error(err);

  let statusCode = err.statusCode ?? 500;
  let code = err.code ?? "INTERNAL_ERROR";
  let message = err.message || "Erro interno do servidor.";

  if (!err.statusCode) {
    if (err.code === "22P02") {
      statusCode = 400;
      code = "INVALID_ID";
      message = "Identificador com formato inválido.";
    } else if (err.code === "23505") {
      statusCode = 409;
      code = "DUPLICATE_ENTRY";
      message = "Registro duplicado.";
    } else if (err.code === "23503") {
      statusCode = 400;
      code = "INVALID_REFERENCE";
      message = "Referência para registro inexistente.";
    } else if (err.code === "LIMIT_FILE_SIZE") {
      statusCode = 400;
      code = "FILE_TOO_LARGE";
      message = "O arquivo enviado excede o limite máximo de 5 MB.";
    }
  }

  res.status(statusCode).json({
    error: { code, message },
  });
}
