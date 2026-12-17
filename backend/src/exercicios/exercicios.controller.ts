import { Request, Response, NextFunction } from "express";
import * as exerciciosService from "./exercicios.service";
import * as exerciciosExternosService from "./exerciciosExternos.service";

export async function searchExternal(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : "";
    const limit =
      typeof req.query.limit === "string" ? Number(req.query.limit) : 12;
    const results = await exerciciosExternosService.searchExternalExercises(
      search,
      Number.isFinite(limit) ? limit : 12
    );
    res.json(results);
  } catch (err) {
    next(err);
  }
}

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const exercicios = await exerciciosService.listAll({
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      grupo_muscular_id:
        typeof req.query.grupo_muscular_id === "string"
          ? req.query.grupo_muscular_id
          : undefined,
    });
    res.json(exercicios);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const exercicio = await exerciciosService.getById(String(req.params.id));
    res.json(exercicio);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const exercicio = await exerciciosService.create(req.body ?? {}, req.file);
    res.status(201).json(exercicio);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const exercicio = await exerciciosService.update(
      String(req.params.id),
      req.body ?? {},
      req.file
    );
    res.json(exercicio);
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await exerciciosService.remove(String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function uploadImage(req: Request, res: Response, next: NextFunction) {
  try {
    const exercicio = await exerciciosService.uploadImage(
      String(req.params.id),
      req.file
    );
    res.json(exercicio);
  } catch (err) {
    next(err);
  }
}

export async function getImage(req: Request, res: Response, next: NextFunction) {
  try {
    const image = await exerciciosService.getImage(String(req.params.id));
    res.setHeader("Content-Type", image.imagem_mime);
    res.send(image.imagem_dados);
  } catch (err) {
    next(err);
  }
}

export async function removeImage(req: Request, res: Response, next: NextFunction) {
  try {
    await exerciciosService.removeImage(String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
