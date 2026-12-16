import { Router } from "express";
import * as modelosController from "./modelosDeTreino.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.get("/api/modelos", authMiddleware, modelosController.getAll);
router.get("/api/modelos/:id", authMiddleware, modelosController.getById);
router.post("/api/modelos", authMiddleware, modelosController.create);
router.put("/api/modelos/:id", authMiddleware, modelosController.update);
router.delete("/api/modelos/:id", authMiddleware, modelosController.remove);

export default router;
