CREATE TABLE grupos_musculares (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL
);

ALTER TABLE exercicios
    ADD COLUMN grupo_muscular_id INTEGER REFERENCES grupos_musculares(id),
    DROP COLUMN grupo_muscular_principal,
    DROP COLUMN grupo_muscular_secundario;