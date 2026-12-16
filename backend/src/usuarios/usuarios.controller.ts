import { Request, Response, NextFunction } from "express";
import * as usuariosService from "./usuarios.service";

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const usuarios = await usuariosService.listAll();
    res.json(usuarios);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const usuario = await usuariosService.getById(String(req.params.id));
    res.json(usuario);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const usuario = await usuariosService.create(req.body ?? {});
    res.status(201).json(usuario);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const usuario = await usuariosService.update(
      String(req.params.id),
      req.body ?? {}
    );
    res.json(usuario);
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await usuariosService.remove(String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
