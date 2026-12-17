import { Router } from "express";
import * as authController from "./auth.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/upload.middleware";

const router = Router();

router.post("/api/auth/register", authController.register);
router.post("/api/auth/login", authController.login);
router.get("/api/auth/me", authMiddleware, authController.me);
router.put(
  "/api/auth/me",
  authMiddleware,
  upload.single("foto_perfil"),
  authController.updateMe
);

export default router;
