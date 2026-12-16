import { Request, Response, NextFunction } from "express";
import * as rotinasService from "./rotinas.service";

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const rotinas = await rotinasService.listAll(req.user!.id);
    res.json(rotinas);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const rotina = await rotinasService.getById(
      String(req.params.id),
      req.user!.id
    );
    res.json(rotina);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const rotina = await rotinasService.create(req.user!.id, req.body ?? {});
    res.status(201).json(rotina);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const rotina = await rotinasService.update(
      String(req.params.id),
      req.user!.id,
      req.body ?? {}
    );
    res.json(rotina);
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await rotinasService.remove(String(req.params.id), req.user!.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
