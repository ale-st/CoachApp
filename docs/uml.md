# Modelagem Conceitual UML — CoachApp

O **CoachApp** é uma API Web e sistema multiplataforma (Web + Mobile) para gerenciamento pessoal de exercícios, rotinas de treino e registro/acompanhamento de sessões de treino e progressão de carga.

## Entidades do Sistema (9 tabelas no modelo relacional)

- **Usuario (`usuarios`)**: conta autenticada dona de rotinas e treinos.
- **GrupoMuscular (`grupos_musculares`)**: catálogo de grupos musculares (Peitoral, Costas, Pernas, etc.).
- **Exercicio (`exercicios`)**: catálogo de exercícios com grupo muscular principal, equipamento, flag de cardio e **dados não estruturados** (`imagem_dados`, `imagem_mime`).
- **ExercicioMusculoSecundario (`exercicio_musculos_secundarios`)**: entidade associativa N:N entre `Exercicio` e `GrupoMuscular` para músculos secundários trabalhados.
- **Rotina (`rotinas`)**: lista/ficha de treino criada pelo usuário (ex.: "Treino A").
- **ModeloDeTreino (`modelo_de_treino`)**: entidade associativa/configuração dos exercícios planejados dentro de uma `Rotina` (séries, repetições, carga alvo e ordem).
- **Treino (`treinos`)**: sessão de treino iniciada/executada pelo usuário (vinculada opcionalmente a uma `Rotina` ou como treino livre).
- **Execucao (`execucao`)**: exercício realizado dentro de um `Treino`.
- **SerieExecucao (`series_execucao`)**: séries individuais (`peso_utilizado`, `repeticoes_realizadas`) pertencentes a uma `Execucao`.

## Diagrama de Classes UML

```mermaid
classDiagram
    class Usuario {
        +UUID id
        +String nome
        +String email
        +String senha
        +Boolean admin
        +String foto_perfil
    }

    class GrupoMuscular {
        +Integer id
        +String nome
    }

    class Exercicio {
        +UUID id
        +String nome
        +String descricao
        +Integer grupo_muscular_id
        +Boolean cardio
        +String equipamento
        +Bytea imagem_dados
        +String imagem_mime
    }

    class ExercicioMusculoSecundario {
        +UUID exercicio_id
        +Integer grupo_muscular_id
    }

    class Rotina {
        +UUID id
        +String nome
        +UUID usuario_id
        +Timestamp criado_em
    }

    class ModeloDeTreino {
        +UUID id
        +UUID rotina_id
        +UUID exercicio_id
        +Integer series_objetivo
        +Integer repeticoes_objetivo
        +Integer carga_objetivo
        +Integer ordem
    }

    class Treino {
        +UUID id
        +UUID usuario_id
        +UUID rotina_id
        +UUID modelo_de_treino_id
        +Timestamp iniciado_em
        +Timestamp concluido_em
        +Boolean concluido
        +String anotacoes
    }

    class Execucao {
        +UUID id
        +UUID treino_id
        +UUID exercicio_id
        +Integer ordem
        +String anotacoes
    }

    class SerieExecucao {
        +UUID id
        +UUID execucao_id
        +Integer numero_serie
        +Integer peso_utilizado
        +Integer repeticoes_realizadas
        +Boolean concluida
        +String tipo
    }

    Usuario "1" --> "0..*" Rotina : cria
    Usuario "1" --> "0..*" Treino : realiza
    GrupoMuscular "1" --> "0..*" Exercicio : grupo principal
    Exercicio "1" --> "0..*" ExercicioMusculoSecundario : possui
    GrupoMuscular "1" --> "0..*" ExercicioMusculoSecundario : secundário em
    Rotina "1" --> "0..*" ModeloDeTreino : contém
    Exercicio "1" --> "0..*" ModeloDeTreino : planejado em
    Rotina "0..1" --> "0..*" Treino : origina
    ModeloDeTreino "0..1" --> "0..*" Treino : referência legada
    Treino "1" --> "0..*" Execucao : registra
    Exercicio "1" --> "0..*" Execucao : executado em
    Execucao "1" --> "0..*" SerieExecucao : composta por
```

## Processamento / Cálculo no Backend

Além dos CRUDs das entidades, a API executa processamento analítico no backend (`src/treinos/treinos.service.ts`):
- **Resumo do Treino (`GET /api/treinos/:id/resumo`)**: calcula duração em minutos, total de exercícios/séries/repetições, volume total (`∑ peso × repetições`), agrupamento por exercício com **estimativa de 1RM pela Fórmula de Epley** (`peso * (1 + reps / 30)`), e distribuição percentual de volume por grupo muscular.
- **Estatísticas Gerais (`GET /api/treinos/estatisticas`)**: agrega volume histórico, média de volume e duração, recordes pessoais (maior carga e maior 1RM estimado por exercício), distribuição muscular global e evolução recente dos últimos 10 treinos.
