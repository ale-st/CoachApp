import { Request, Response, NextFunction } from "express";
import * as authService from "./auth.service";

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.register(req.body ?? {});
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.login(req.body ?? {});
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const usuario = await authService.me(req.user!.id);
    res.status(200).json(usuario);
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req: Request, res: Response, next: NextFunction) {
  try {
    const usuario = await authService.updateProfile(
      req.user!.id,
      req.body ?? {},
      req.file
    );
    res.status(200).json(usuario);
  } catch (err) {
    next(err);
  }
}
