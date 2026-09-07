import "dotenv/config";
import { Pool } from "pg";
import fs from "fs";
import path from "path";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  const migrationsDir = path.join(process.cwd(), "migrations");

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  console.log(`🔍 ${files.length} migration(s) encontrada(s).\n`);

  const client = await pool.connect();

  try {
    for (const file of files) {
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, "utf-8");
      console.log(`Rodando: ${file}`);
      await client.query(sql);
      console.log(`Concluída: ${file}\n`);
    }
    console.log("Todas as migrations foram executadas com sucesso!");
  } catch (err: any) {
    console.error(`\n Erro ao rodar migration:`);
    console.error(err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();