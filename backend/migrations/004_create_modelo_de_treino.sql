CREATE TABLE modelo_de_treino (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rotina_id UUID REFERENCES rotinas(id),
    exercicio_id UUID REFERENCES exercicios(id),
    series_objetivo INTEGER NOT NULL,
    repeticoes_objetivo INTEGER NOT NULL,
    carga_objetivo INTEGER,
    ordem INTEGER NOT NULL
);