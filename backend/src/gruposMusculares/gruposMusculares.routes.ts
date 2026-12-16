import { Router } from "express";
import * as gruposMuscularesController from "./gruposMusculares.controller";

const router = Router();

router.get("/api/grupos-musculares", gruposMuscularesController.getAll);

export default router;
