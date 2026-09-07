export interface AppConfig {
    port: Number,
    databaseURL: string,
}

export function loadConfig(): AppConfig {
  const databaseURL = process.env.DATABASE_URL;

  if (!databaseURL) {
    console.error("Erro: DATABASE_URL não está definida.");
    process.exit(1);
  }

  return {
    port: parseInt(process.env.PORT ?? "3000", 10),
    databaseURL: databaseURL,
  };
}