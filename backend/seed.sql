-- =============================================================
-- SEED: CoachApp
-- Usa subqueries para buscar UUIDs, evitando dependência de IDs hardcoded
-- =============================================================

-- 1. Usuários
INSERT INTO usuarios (nome, email, senha) VALUES
    ('Admin',          'admin@coachapp.com',        'admin'),
    ('Ana Silva',      'anasilva@coachapp.com',      'aninha123'),
    ('Pedro Almeida',  'pedroalmeida@coachapp.com',  'pedrinho123'),
    ('Carlos Andrade', 'carlosandrade@coachapp.com', 'carlinhos123');

-- 2. Grupos Musculares (SERIAL, IDs serão 1-10 nessa ordem)
INSERT INTO grupos_musculares (nome) VALUES
    ('Peitoral'),    -- 1
    ('Costas'),      -- 2
    ('Pernas'),      -- 3
    ('Glúteos'),     -- 4
    ('Ombros'),      -- 5
    ('Tríceps'),     -- 6
    ('Bíceps'),      -- 7
    ('Abdômen'),     -- 8
    ('Panturrilha'), -- 9
    ('Cardio');      -- 10

-- 3. Exercícios (grupo_muscular_id é INTEGER referenciando o SERIAL de grupos_musculares)
INSERT INTO exercicios (nome, descricao, grupo_muscular_id, cardio, equipamento) VALUES
    ('Supino Reto',         'Exercício para peitoral, ombros e tríceps.',  1,  FALSE, 'barra'),
    ('Agachamento Livre',   'Exercício para pernas e glúteos.',            3,  FALSE, 'barra'),
    ('Levantamento Terra',  'Exercício para pernas e glúteos.',            3,  FALSE, 'barra'),
    ('Desenvolvimento',     'Exercício para ombros e tríceps.',            5,  FALSE, 'barra'),
    ('Rosca Direta',        'Exercício para bíceps.',                      7,  FALSE, 'barra'),
    ('Tríceps Testa',       'Exercício para tríceps.',                     6,  FALSE, 'barra'),
    ('Flexão de Braço',     'Exercício para peitoral, ombros e tríceps.',  1,  FALSE, 'peso corporal'),
    ('Levantamento Lateral','Exercício para ombros.',                      5,  FALSE, 'halteres'),
    ('Remada Curvada',      'Exercício para costas.',                      2,  FALSE, 'barra'),
    ('Puxada Frontal',      'Exercício para costas.',                      2,  FALSE, 'máquina'),
    ('Panturrilha',         'Exercício para panturrilha.',                 9,  FALSE, 'máquina'),
    ('Prancha',             'Exercício para abdômen.',                     8,  FALSE, 'peso corporal'),
    ('Esteira',             'Exercício para cardio.',                      10, TRUE,  'esteira'),
    ('Bicicleta',           'Exercício para cardio.',                      10, TRUE,  'bicicleta'),
    ('Remada Sentada',      'Exercício para costas.',                      2,  FALSE, 'máquina'),
    ('Leg Press',           'Exercício para pernas e glúteos.',            3,  FALSE, 'máquina');

-- 4. Músculos Secundários (usa subquery para buscar UUID do exercício pelo nome)
INSERT INTO exercicio_musculos_secundarios (exercicio_id, grupo_muscular_id) VALUES
    ((SELECT id FROM exercicios WHERE nome = 'Supino Reto'),          5), -- Ombros
    ((SELECT id FROM exercicios WHERE nome = 'Supino Reto'),          6), -- Tríceps
    ((SELECT id FROM exercicios WHERE nome = 'Agachamento Livre'),    4), -- Glúteos
    ((SELECT id FROM exercicios WHERE nome = 'Agachamento Livre'),    8), -- Abdômen (core)
    ((SELECT id FROM exercicios WHERE nome = 'Levantamento Terra'),   4), -- Glúteos
    ((SELECT id FROM exercicios WHERE nome = 'Levantamento Terra'),   6), -- Tríceps (iso)
    ((SELECT id FROM exercicios WHERE nome = 'Desenvolvimento'),      1), -- Peitoral
    ((SELECT id FROM exercicios WHERE nome = 'Desenvolvimento'),      6), -- Tríceps
    ((SELECT id FROM exercicios WHERE nome = 'Rosca Direta'),         7), -- Bíceps (antebraço via Bíceps)
    ((SELECT id FROM exercicios WHERE nome = 'Tríceps Testa'),        5), -- Ombros
    ((SELECT id FROM exercicios WHERE nome = 'Flexão de Braço'),      5), -- Ombros
    ((SELECT id FROM exercicios WHERE nome = 'Flexão de Braço'),      6), -- Tríceps
    ((SELECT id FROM exercicios WHERE nome = 'Remada Curvada'),       7), -- Bíceps
    ((SELECT id FROM exercicios WHERE nome = 'Puxada Frontal'),       7); -- Bíceps

-- 5. Rotinas (usa subquery para buscar UUID do usuário pelo email)
INSERT INTO rotinas (nome, usuario_id) VALUES
    ('Treino A', (SELECT id FROM usuarios WHERE email = 'anasilva@coachapp.com')),
    ('Treino B', (SELECT id FROM usuarios WHERE email = 'anasilva@coachapp.com')),
    ('Treino C', (SELECT id FROM usuarios WHERE email = 'anasilva@coachapp.com')),
    ('Treino A', (SELECT id FROM usuarios WHERE email = 'pedroalmeida@coachapp.com')),
    ('Treino B', (SELECT id FROM usuarios WHERE email = 'pedroalmeida@coachapp.com')),
    ('Treino C', (SELECT id FROM usuarios WHERE email = 'pedroalmeida@coachapp.com')),
    ('Treino A', (SELECT id FROM usuarios WHERE email = 'carlosandrade@coachapp.com')),
    ('Treino B', (SELECT id FROM usuarios WHERE email = 'carlosandrade@coachapp.com')),
    ('Treino C', (SELECT id FROM usuarios WHERE email = 'carlosandrade@coachapp.com'));

-- 6. Modelo de Treino: exercícios da rotina "Treino A" da Ana
INSERT INTO modelo_de_treino (rotina_id, exercicio_id, series_objetivo, repeticoes_objetivo, carga_objetivo, ordem)
SELECT
    r.id,
    e.id,
    3,   -- séries
    10,  -- repetições
    60,  -- carga alvo (kg)
    row_number() OVER (ORDER BY e.nome) -- ordem automática
FROM rotinas r
JOIN exercicios e ON e.nome IN ('Supino Reto', 'Desenvolvimento', 'Tríceps Testa', 'Flexão de Braço')
WHERE r.nome = 'Treino A'
  AND r.usuario_id = (SELECT id FROM usuarios WHERE email = 'anasilva@coachapp.com');

-- 7. Treino (sessão realizada pela Ana no dia 2022-01-01)
INSERT INTO treinos (usuario_id, modelo_de_treino_id, iniciado_em, concluido_em, concluido, anotacoes)
SELECT
    (SELECT id FROM usuarios WHERE email = 'anasilva@coachapp.com'),
    (SELECT id FROM modelo_de_treino
        WHERE rotina_id = (SELECT id FROM rotinas WHERE nome = 'Treino A'
            AND usuario_id = (SELECT id FROM usuarios WHERE email = 'anasilva@coachapp.com'))
        ORDER BY ordem ASC LIMIT 1),
    '2022-01-01 09:00:00',
    '2022-01-01 10:00:00',
    TRUE,
    'Treino realizado com sucesso.';

-- 8. Execuções do Treino (exercícios feitos naquele dia)
INSERT INTO execucao (treino_id, exercicio_id, ordem, anotacoes)
SELECT
    (SELECT id FROM treinos WHERE iniciado_em = '2022-01-01 09:00:00' LIMIT 1),
    e.id,
    row_number() OVER (ORDER BY e.nome),
    NULL
FROM exercicios e
WHERE e.nome IN ('Supino Reto', 'Desenvolvimento', 'Tríceps Testa', 'Flexão de Braço');

-- 9. Séries de cada execução (3 séries por exercício)
INSERT INTO series_execucao (execucao_id, numero_serie, peso_utilizado, repeticoes_realizadas)
SELECT
    ex.id,
    s.numero_serie,
    60,
    10
FROM execucao ex
CROSS JOIN (VALUES (1), (2), (3)) AS s(numero_serie)
WHERE ex.treino_id = (SELECT id FROM treinos WHERE iniciado_em = '2022-01-01 09:00:00' LIMIT 1);
