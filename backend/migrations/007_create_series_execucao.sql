CREATE TABLE series_execucao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    execucao_id UUID REFERENCES execucao(id),
    numero_serie INTEGER NOT NULL,
    peso_utilizado INTEGER,
    repeticoes_realizadas INTEGER
);
