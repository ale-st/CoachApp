import { Router } from "express";
import * as exerciciosController from "./exercicios.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/upload.middleware";

const router = Router();

router.get("/api/exercicios", exerciciosController.getAll);
router.get("/api/exercicios/:id", exerciciosController.getById);
router.post(
  "/api/exercicios",
  authMiddleware,
  upload.single("imagem"),
  exerciciosController.create
);
router.put(
  "/api/exercicios/:id",
  authMiddleware,
  upload.single("imagem"),
  exerciciosController.update
);
router.delete("/api/exercicios/:id", authMiddleware, exerciciosController.remove);

router.post(
  "/api/exercicios/:id/imagem",
  authMiddleware,
  upload.single("imagem"),
  exerciciosController.uploadImage
);
router.get("/api/exercicios/:id/imagem", exerciciosController.getImage);
router.delete(
  "/api/exercicios/:id/imagem",
  authMiddleware,
  exerciciosController.removeImage
);

export default router;
