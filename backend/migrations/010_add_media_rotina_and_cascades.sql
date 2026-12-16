-- Migration 010: Adiciona armazenamento de imagem em exercicios,
-- ligação de treinos com rotinas e cascades nas chaves estrangeiras.

ALTER TABLE exercicios
    ADD COLUMN IF NOT EXISTS imagem_dados BYTEA,
    ADD COLUMN IF NOT EXISTS imagem_mime TEXT;

ALTER TABLE treinos
    ADD COLUMN IF NOT EXISTS rotina_id UUID;

UPDATE treinos t
SET rotina_id = m.rotina_id
FROM modelo_de_treino m
WHERE t.rotina_id IS NULL
  AND t.modelo_de_treino_id = m.id;

DO $$
DECLARE
    fk_record RECORD;
    fk_targets CONSTANT TEXT[][] := ARRAY[
        ['exercicios', 'grupo_muscular_id', 'grupos_musculares', 'id', 'SET NULL'],
        ['exercicio_musculos_secundarios', 'exercicio_id', 'exercicios', 'id', 'CASCADE'],
        ['exercicio_musculos_secundarios', 'grupo_muscular_id', 'grupos_musculares', 'id', 'CASCADE'],
        ['rotinas', 'usuario_id', 'usuarios', 'id', 'CASCADE'],
        ['modelo_de_treino', 'rotina_id', 'rotinas', 'id', 'CASCADE'],
        ['modelo_de_treino', 'exercicio_id', 'exercicios', 'id', 'CASCADE'],
        ['treinos', 'usuario_id', 'usuarios', 'id', 'CASCADE'],
        ['treinos', 'modelo_de_treino_id', 'modelo_de_treino', 'id', 'SET NULL'],
        ['treinos', 'rotina_id', 'rotinas', 'id', 'SET NULL'],
        ['execucao', 'treino_id', 'treinos', 'id', 'CASCADE'],
        ['execucao', 'exercicio_id', 'exercicios', 'id', 'CASCADE'],
        ['series_execucao', 'execucao_id', 'execucao', 'id', 'CASCADE']
    ];
    i INT;
    tbl TEXT;
    col TEXT;
    ref_tbl TEXT;
    ref_col TEXT;
    on_del TEXT;
    cname TEXT;
BEGIN
    FOR i IN 1 .. array_length(fk_targets, 1) LOOP
        tbl := fk_targets[i][1];
        col := fk_targets[i][2];
        ref_tbl := fk_targets[i][3];
        ref_col := fk_targets[i][4];
        on_del := fk_targets[i][5];

        FOR fk_record IN
            SELECT con.conname
            FROM pg_constraint con
            JOIN pg_class rel ON rel.oid = con.conrelid
            JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
            JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY(con.conkey)
            WHERE con.contype = 'f'
              AND nsp.nspname = 'public'
              AND rel.relname = tbl
              AND att.attname = col
        LOOP
            EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I', tbl, fk_record.conname);
        END LOOP;

        cname := format('fk_%s_%s', tbl, col);
        EXECUTE format(
            'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I(%I) ON DELETE %s',
            tbl, cname, col, ref_tbl, ref_col, on_del
        );
    END LOOP;
END $$;
