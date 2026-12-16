import { Request, Response, NextFunction } from "express";
import * as modelosService from "./modelosDeTreino.service";

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const rotinaId =
      typeof req.query.rotina_id === "string" && req.query.rotina_id.trim()
        ? req.query.rotina_id.trim()
        : undefined;
    const modelos = await modelosService.listAll(req.user!.id, rotinaId);
    res.json(modelos);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const modelo = await modelosService.getById(
      String(req.params.id),
      req.user!.id
    );
    res.json(modelo);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const modelo = await modelosService.create(req.user!.id, req.body ?? {});
    res.status(201).json(modelo);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const modelo = await modelosService.update(
      String(req.params.id),
      req.user!.id,
      req.body ?? {}
    );
    res.json(modelo);
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await modelosService.remove(String(req.params.id), req.user!.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
