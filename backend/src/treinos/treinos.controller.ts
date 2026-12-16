import { Request, Response, NextFunction } from "express";
import * as treinosService from "./treinos.service";

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const treinos = await treinosService.listAll(req.user!.id);
    res.json(treinos);
  } catch (err) {
    next(err);
  }
}

export async function getEstatisticas(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const stats = await treinosService.getEstatisticas(req.user!.id);
    res.json(stats);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const treino = await treinosService.getById(
      String(req.params.id),
      req.user!.id
    );
    res.json(treino);
  } catch (err) {
    next(err);
  }
}

export async function getResumo(req: Request, res: Response, next: NextFunction) {
  try {
    const resumo = await treinosService.getResumo(
      String(req.params.id),
      req.user!.id
    );
    res.json(resumo);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const treino = await treinosService.create(req.user!.id, req.body ?? {});
    res.status(201).json(treino);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const treino = await treinosService.update(
      String(req.params.id),
      req.user!.id,
      req.body ?? {}
    );
    res.json(treino);
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await treinosService.remove(String(req.params.id), req.user!.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
