# Atividade 1

## 1. Quais tabelas você definiu inicialmente?

usuario, exercicio, rotina, modelo_de_treino, treino, execucao e series_execucao, grupos_musculares e musculos_secundarios.

## 2. Você utilizou migrations? Se sim, quantas migrations? Descreva em uma frase o que cada uma faz.

Sim, utilizei 10 migrations. De 001 a 007 criei as tabelas referentes às 7 primeiras tabelas mencionadas na questão 1. A 008 cria a tabela grupos_musculares e altera campos na tabela exercicios para utilizar a nova tabela, e a 009 cria a tabela musculos_secundarios para associar os musculos_secundarios aos exercicios, a 010 corrige o tipo da coluna grupo_muscular_id em exercicios.

## 3. Qual o caminho do arquivo que gera a seed do seu banco?

backend/seed.sql

## 4. Quais os endpoints que você irá implementar inicialmente? Cada endpoint deve ser um método e um path. Explique em um parágrafo por que você resolveu priorizar a implementação desses endpoints.

```
GET /api/exercicios
POST /api/rotina
POST /api/modelo
GET /api/rotina
GET /api/modelo
```

Vou priorizar a implementação desses endpoints pois eles são os fundamentais para o funcionamento da aplicação. Sem eles não será possível criar os modelos (templates) de treino a serem seguidos pelo usuário.

## 5. Você está usando algum framework para escrever os endpoints da sua API? Se sim, qual?

Sim, express.js