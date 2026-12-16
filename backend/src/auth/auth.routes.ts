import { Router } from "express";
import * as authController from "./auth.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.post("/api/auth/register", authController.register);
router.post("/api/auth/login", authController.login);
router.get("/api/auth/me", authMiddleware, authController.me);

export default router;
