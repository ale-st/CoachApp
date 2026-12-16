import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import authRoutes from "./auth/auth.routes";
import gruposMuscularesRoutes from "./gruposMusculares/gruposMusculares.routes";
import exerciciosRoutes from "./exercicios/exercicios.route";
import { errorHandler, AppError } from "./errors/errorHandler";
import { loadConfig } from "./config";
import { swaggerDocument } from "./swagger";

const config = loadConfig();
export const app = express();

app.use(cors());
app.use(express.json());

app.get("/api-docs.json", (_req: Request, res: Response) => {
  res.json(swaggerDocument);
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use(authRoutes);
app.use(gruposMuscularesRoutes);
app.use(exerciciosRoutes);

app.use((req: Request, res: Response, next: NextFunction) => {
  const err: AppError = new Error("A rota solicitada não existe.");
  err.statusCode = 404;
  err.code = "ROUTE_NOT_FOUND";
  next(err);
});

app.use(errorHandler);

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`Servidor rodando em http://localhost:${config.port}`);
  });
}
