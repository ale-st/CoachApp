CREATE TABLE exercicio_musculos_secundarios (
    exercicio_id UUID REFERENCES exercicios(id),
    grupo_muscular_id INTEGER REFERENCES grupos_musculares(id),
    PRIMARY KEY (exercicio_id, grupo_muscular_id)
);
