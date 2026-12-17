import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import authRoutes from "./auth/auth.routes";
import gruposMuscularesRoutes from "./gruposMusculares/gruposMusculares.routes";
import exerciciosRoutes from "./exercicios/exercicios.route";
import usuariosRoutes from "./usuarios/usuarios.routes";
import rotinasRoutes from "./rotinas/rotinas.routes";
import modelosDeTreinoRoutes from "./modelosDeTreino/modelosDeTreino.routes";
import treinosRoutes from "./treinos/treinos.routes";
import execucoesRoutes from "./execucoes/execucoes.routes";
import { errorHandler, AppError } from "./errors/errorHandler";
import { loadConfig } from "./config";
import { swaggerDocument } from "./swagger";

const config = loadConfig();
export const app = express();

app.use(cors());
app.use(express.json({ limit: "6mb" }));

app.get("/api-docs.json", (_req: Request, res: Response) => {
  res.json(swaggerDocument);
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use(authRoutes);
app.use(gruposMuscularesRoutes);
app.use(exerciciosRoutes);
app.use(usuariosRoutes);
app.use(rotinasRoutes);
app.use(modelosDeTreinoRoutes);
app.use(treinosRoutes);
app.use(execucoesRoutes);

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
