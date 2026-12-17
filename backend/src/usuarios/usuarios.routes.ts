import { Router } from "express";
import * as usuariosController from "./usuarios.controller";
import { adminMiddleware, authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.get(
  "/api/usuarios",
  authMiddleware,
  adminMiddleware,
  usuariosController.getAll
);
router.get(
  "/api/usuarios/:id",
  authMiddleware,
  adminMiddleware,
  usuariosController.getById
);
router.post(
  "/api/usuarios",
  authMiddleware,
  adminMiddleware,
  usuariosController.create
);
router.put(
  "/api/usuarios/:id",
  authMiddleware,
  adminMiddleware,
  usuariosController.update
);
router.delete(
  "/api/usuarios/:id",
  authMiddleware,
  adminMiddleware,
  usuariosController.remove
);

export default router;
