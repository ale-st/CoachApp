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
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const appliedRes = await client.query<{ filename: string }>(
      "SELECT filename FROM schema_migrations"
    );
    const applied = new Set(appliedRes.rows.map((r) => r.filename));

    if (applied.size === 0) {
      const usuariosExists = await client.query<{ exists: boolean }>(
        "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'usuarios') AS exists"
      );

      if (usuariosExists.rows[0]?.exists) {
        const legacyFiles = files.filter((f) => /^(00[1-9])_/.test(f));
        for (const legacyFile of legacyFiles) {
          await client.query(
            "INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING",
            [legacyFile]
          );
          applied.add(legacyFile);
          console.log(`📌 Migration pré-existente registrada: ${legacyFile}`);
        }
        if (legacyFiles.length > 0) {
          console.log("");
        }
      }
    }

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`⏭️  Já aplicada: ${file}`);
        continue;
      }

      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, "utf-8");
      console.log(`▶️  Rodando: ${file}`);
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (filename) VALUES ($1)",
        [file]
      );
      await client.query("COMMIT");
      console.log(`✅ Concluída: ${file}\n`);
    }

    console.log("Todas as migrations foram executadas com sucesso!");
  } catch (err: unknown) {
    await client.query("ROLLBACK").catch(() => undefined);
    const message = err instanceof Error ? err.message : String(err);
    console.error("\n❌ Erro ao rodar migration:");
    console.error(message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
