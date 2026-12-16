export interface AppConfig {
  port: number;
  databaseURL: string;
  jwtSecret: string;
}

export function loadConfig(): AppConfig {
  const databaseURL = process.env.DATABASE_URL;

  if (!databaseURL) {
    console.error("Erro: DATABASE_URL não está definida.");
    process.exit(1);
  }

  return {
    port: parseInt(process.env.PORT ?? "3000", 10),
    databaseURL,
    jwtSecret: process.env.JWT_SECRET ?? "coachapp-dev-secret-change-in-prod",
  };
}
