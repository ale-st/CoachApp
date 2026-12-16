import { Request, Response, NextFunction } from "express";
import * as execucoesService from "./execucoes.service";

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const treinoId =
      typeof req.query.treino_id === "string" && req.query.treino_id.trim()
        ? req.query.treino_id.trim()
        : undefined;
    const execucoes = await execucoesService.listAll(req.user!.id, treinoId);
    res.json(execucoes);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const execucao = await execucoesService.getById(
      String(req.params.id),
      req.user!.id
    );
    res.json(execucao);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const execucao = await execucoesService.create(req.user!.id, req.body ?? {});
    res.status(201).json(execucao);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const execucao = await execucoesService.update(
      String(req.params.id),
      req.user!.id,
      req.body ?? {}
    );
    res.json(execucao);
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await execucoesService.remove(String(req.params.id), req.user!.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function addSerie(req: Request, res: Response, next: NextFunction) {
  try {
    const serie = await execucoesService.addSerie(
      String(req.params.id),
      req.user!.id,
      req.body ?? {}
    );
    res.status(201).json(serie);
  } catch (err) {
    next(err);
  }
}

export async function updateSerie(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const serie = await execucoesService.updateSerie(
      String(req.params.id),
      req.user!.id,
      req.body ?? {}
    );
    res.json(serie);
  } catch (err) {
    next(err);
  }
}

export async function removeSerie(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    await execucoesService.removeSerie(String(req.params.id), req.user!.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
