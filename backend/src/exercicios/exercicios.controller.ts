import { Request, Response, NextFunction } from "express";
import * as exerciciosService from "./exercicios.service";

export async function getAll(req: Request, res: Response, next: NextFunction) {
    try {
        const exercicios = await exerciciosService.listAll();
        res.json(exercicios);
    } catch (err) {
        next(err);
    }
}
