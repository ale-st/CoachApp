import { Router } from "express";
import * as exerciciosController from "./exercicios.controller";
import { adminMiddleware, authMiddleware } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/upload.middleware";

const router = Router();

router.get(
  "/api/exercicios/externos",
  authMiddleware,
  adminMiddleware,
  exerciciosController.searchExternal
);
router.get("/api/exercicios", exerciciosController.getAll);
router.get("/api/exercicios/:id", exerciciosController.getById);
router.post(
  "/api/exercicios",
  authMiddleware,
  adminMiddleware,
  upload.single("imagem"),
  exerciciosController.create
);
router.put(
  "/api/exercicios/:id",
  authMiddleware,
  adminMiddleware,
  upload.single("imagem"),
  exerciciosController.update
);
router.delete(
  "/api/exercicios/:id",
  authMiddleware,
  adminMiddleware,
  exerciciosController.remove
);

router.post(
  "/api/exercicios/:id/imagem",
  authMiddleware,
  adminMiddleware,
  upload.single("imagem"),
  exerciciosController.uploadImage
);
router.get("/api/exercicios/:id/imagem", exerciciosController.getImage);
router.delete(
  "/api/exercicios/:id/imagem",
  authMiddleware,
  adminMiddleware,
  exerciciosController.removeImage
);

export default router;
