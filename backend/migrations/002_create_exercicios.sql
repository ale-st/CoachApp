CREATE TABLE exercicios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    descricao TEXT,
    grupo_muscular_principal TEXT,
    grupo_muscular_secundario TEXT,
    cardio BOOLEAN DEFAULT FALSE,
    equipamento TEXT
);