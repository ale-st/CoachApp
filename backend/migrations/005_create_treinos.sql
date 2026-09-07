CREATE TABLE treinos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID REFERENCES usuarios(id),
    modelo_de_treino_id UUID REFERENCES modelo_de_treino(id),
    iniciado_em TIMESTAMP,
    concluido_em TIMESTAMP,
    concluido BOOLEAN DEFAULT FALSE,
    anotacoes TEXT
);