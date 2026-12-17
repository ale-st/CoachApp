ALTER TABLE series_execucao
    ADD COLUMN IF NOT EXISTS concluida BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'normal';

UPDATE series_execucao s
SET concluida = TRUE
FROM execucao ex
JOIN treinos t ON t.id = ex.treino_id
WHERE s.execucao_id = ex.id
  AND t.concluido = TRUE
  AND s.concluida = FALSE;
