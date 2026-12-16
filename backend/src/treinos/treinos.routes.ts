import { Router } from "express";
import * as treinosController from "./treinos.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.get("/api/treinos", authMiddleware, treinosController.getAll);
router.get(
  "/api/treinos/estatisticas",
  authMiddleware,
  treinosController.getEstatisticas
);
router.get("/api/treinos/:id", authMiddleware, treinosController.getById);
router.get("/api/treinos/:id/resumo", authMiddleware, treinosController.getResumo);
router.post("/api/treinos", authMiddleware, treinosController.create);
router.put("/api/treinos/:id", authMiddleware, treinosController.update);
router.delete("/api/treinos/:id", authMiddleware, treinosController.remove);

export default router;
