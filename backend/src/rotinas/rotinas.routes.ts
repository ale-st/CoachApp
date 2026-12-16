import { Router } from "express";
import * as rotinasController from "./rotinas.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.get("/api/rotinas", authMiddleware, rotinasController.getAll);
router.get("/api/rotinas/:id", authMiddleware, rotinasController.getById);
router.post("/api/rotinas", authMiddleware, rotinasController.create);
router.put("/api/rotinas/:id", authMiddleware, rotinasController.update);
router.delete("/api/rotinas/:id", authMiddleware, rotinasController.remove);

export default router;
