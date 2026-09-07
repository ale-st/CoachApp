CREATE TABLE execucao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    treino_id UUID REFERENCES treinos(id),
    exercicio_id UUID REFERENCES exercicios(id),
    ordem INTEGER,
    anotacoes TEXT
);