-- =============================================================
-- Schema consolidado do Banco de Dados Relacional: CoachApp
-- PostgreSQL (compatível com execução do zero)
-- =============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha TEXT NOT NULL,
    admin BOOLEAN NOT NULL DEFAULT FALSE,
    foto_perfil TEXT
);

CREATE TABLE IF NOT EXISTS grupos_musculares (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exercicios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    descricao TEXT,
    grupo_muscular_id INTEGER REFERENCES grupos_musculares(id) ON DELETE SET NULL,
    cardio BOOLEAN DEFAULT FALSE,
    equipamento TEXT,
    imagem_dados BYTEA,
    imagem_mime TEXT
);

CREATE TABLE IF NOT EXISTS exercicio_musculos_secundarios (
    exercicio_id UUID REFERENCES exercicios(id) ON DELETE CASCADE,
    grupo_muscular_id INTEGER REFERENCES grupos_musculares(id) ON DELETE CASCADE,
    PRIMARY KEY (exercicio_id, grupo_muscular_id)
);

CREATE TABLE IF NOT EXISTS rotinas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL,
    usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS modelo_de_treino (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rotina_id UUID REFERENCES rotinas(id) ON DELETE CASCADE,
    exercicio_id UUID REFERENCES exercicios(id) ON DELETE CASCADE,
    series_objetivo INTEGER NOT NULL,
    repeticoes_objetivo INTEGER NOT NULL,
    carga_objetivo INTEGER,
    ordem INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS treinos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
    modelo_de_treino_id UUID REFERENCES modelo_de_treino(id) ON DELETE SET NULL,
    rotina_id UUID REFERENCES rotinas(id) ON DELETE SET NULL,
    iniciado_em TIMESTAMP,
    concluido_em TIMESTAMP,
    concluido BOOLEAN DEFAULT FALSE,
    anotacoes TEXT
);

CREATE TABLE IF NOT EXISTS execucao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    treino_id UUID REFERENCES treinos(id) ON DELETE CASCADE,
    exercicio_id UUID REFERENCES exercicios(id) ON DELETE CASCADE,
    ordem INTEGER,
    anotacoes TEXT
);

CREATE TABLE IF NOT EXISTS series_execucao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    execucao_id UUID REFERENCES execucao(id) ON DELETE CASCADE,
    numero_serie INTEGER NOT NULL,
    peso_utilizado INTEGER,
    repeticoes_realizadas INTEGER,
    concluida BOOLEAN NOT NULL DEFAULT FALSE,
    tipo TEXT NOT NULL DEFAULT 'normal'
);
