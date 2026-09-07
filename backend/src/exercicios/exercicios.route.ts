import { Router } from "express";
import * as exerciciosController from "./exercicios.controller";

const router = Router();
router.get("/api/exercicios", exerciciosController.getAll);

export default router;
