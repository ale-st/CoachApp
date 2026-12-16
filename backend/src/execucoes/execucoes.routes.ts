import { Router } from "express";
import * as execucoesController from "./execucoes.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.get("/api/execucoes", authMiddleware, execucoesController.getAll);
router.get("/api/execucoes/:id", authMiddleware, execucoesController.getById);
router.post("/api/execucoes", authMiddleware, execucoesController.create);
router.put("/api/execucoes/:id", authMiddleware, execucoesController.update);
router.delete("/api/execucoes/:id", authMiddleware, execucoesController.remove);

router.post(
  "/api/execucoes/:id/series",
  authMiddleware,
  execucoesController.addSerie
);
router.put("/api/series/:id", authMiddleware, execucoesController.updateSerie);
router.delete("/api/series/:id", authMiddleware, execucoesController.removeSerie);

export default router;
