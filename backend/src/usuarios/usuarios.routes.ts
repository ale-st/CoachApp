import { Router } from "express";
import * as usuariosController from "./usuarios.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.get("/api/usuarios", authMiddleware, usuariosController.getAll);
router.get("/api/usuarios/:id", authMiddleware, usuariosController.getById);
router.post("/api/usuarios", authMiddleware, usuariosController.create);
router.put("/api/usuarios/:id", authMiddleware, usuariosController.update);
router.delete("/api/usuarios/:id", authMiddleware, usuariosController.remove);

export default router;
