export interface AwsS3Config {
  region: string;
  bucket: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
}

export interface AppConfig {
  port: number;
  databaseURL: string;
  jwtSecret: string;
  aws?: AwsS3Config;
}

export function loadConfig(): AppConfig {
  const databaseURL = process.env.DATABASE_URL;

  if (!databaseURL) {
    console.error("Erro: DATABASE_URL não está definida.");
    process.exit(1);
  }

  const bucket = process.env.AWS_S3_BUCKET?.trim();
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();
  const sessionToken = process.env.AWS_SESSION_TOKEN?.trim();

  const aws: AwsS3Config | undefined = bucket
    ? {
        region: process.env.AWS_REGION?.trim() || "us-east-1",
        bucket,
        ...(accessKeyId && secretAccessKey
          ? {
              accessKeyId,
              secretAccessKey,
              ...(sessionToken ? { sessionToken } : {}),
            }
          : {}),
      }
    : undefined;

  return {
    port: parseInt(process.env.PORT ?? "3000", 10),
    databaseURL,
    jwtSecret: process.env.JWT_SECRET ?? "coachapp-dev-secret-change-in-prod",
    aws,
  };
}
