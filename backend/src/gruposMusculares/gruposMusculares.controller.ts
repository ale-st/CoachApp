import { Request, Response, NextFunction } from "express";
import * as gruposMuscularesService from "./gruposMusculares.service";

export async function getAll(req: Request, res: Response, next: NextFunction) {
  try {
    const grupos = await gruposMuscularesService.listAll();
    res.json(grupos);
  } catch (err) {
    next(err);
  }
}
