# CoachApp

Aplicação multiplataforma (**API Backend + Frontend Web + Frontend Mobile**) para gerenciamento pessoal de exercícios, rotinas de treino e registro/progressão de sessões de treinamento físico (inspirada no Hevy), desenvolvida como Trabalho Prático de Programação B.

## Arquitetura do Monorepo

```text
CoachApp/
├── docs/                  # Modelagem UML (uml.md) e script SQL consolidado (schema.sql)
├── backend/               # API REST em Node.js + Express 5 + TypeScript + PostgreSQL + Swagger + S3
├── web/                   # Frontend Web em React + Vite + TypeScript + Tailwind CSS v3 + shadcn/ui
├── mobile/                # Frontend Mobile em Expo + React Native + NativeWind v4 + Reusables
└── README.md
```

### Branches do Projeto
- `entrega1`: Marco 1 — Modelagem conceitual UML, script SQL, autenticação JWT, CRUD de exercícios com imagem e documentação Swagger.
- `entrega2`: Marco 2 — Backend completo + Frontend Web com login/cadastro e CRUD de exercícios integrado com upload de imagem.
- `main`: Entrega Final — Backend completo + Frontend Web + Frontend Mobile integrados.
- Branches de desenvolvimento por camada: `feat/backend`, `feat/frontend-web`, `feat/frontend-mobile`.

---

## Principais Funcionalidades e Requisitos Atendidos

- **Modelagem e Banco Relacional (`docs/uml.md`, `docs/schema.sql`, `backend/migrations/`)**: 9 tabelas no PostgreSQL (Neon DB) com chaves estrangeiras em cascata e seed inicial (`backend/seed.sql`).
- **API Web em Arquitetura em Camadas (`Route -> Controller -> Service -> Repository`)**:
  - Autenticação JWT (`POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/auth/me`) com controle de perfil administrativo (`admin`) e fotos de perfil no **Amazon S3 privado** (via Presigned URLs).
  - **6 CRUDs completos**: `usuarios` (admin), `exercicios` (escrita restrita a admin + busca ao vivo na biblioteca open-source `free-exercise-db`), `rotinas`, `modelos`, `treinos` e `execucoes` + `series`.
  - **Dados não estruturados**: armazenamento de imagens (`BYTEA` + MIME) em `exercicios` e fotos de perfil no S3.
  - **Processamento/Cálculo no Backend**: resumo por treino (`GET /api/treinos/:id/resumo`) e estatísticas históricas (`GET /api/treinos/estatisticas`) com volume total, duração média, divisão percentual por grupo muscular e estimativa de **1RM pela Fórmula de Epley**.
  - **Documentação Swagger**: disponível em `GET /api-docs` e `GET /api-docs.json`.
- **Frontend Web (`web/`)**:
  - Tailwind CSS v3 + componentes estilo `shadcn/ui`.
  - Menu condicional (`Dashboard`, `Exercícios`, `Rotinas`, `Treinos`, `Perfil` para usuários; `Exercícios` e `Usuários` para administradores).
  - Execução de treino estilo **Hevy**: salvamento automático local + sincronização em background, check de série concluída (`✓`), tipos de série (`Normal`, `W`, `D`, `F`), coluna `Anterior`, cronômetro ao vivo e timer de descanso automático.
- **Frontend Mobile (`mobile/`)**:
  - Expo + NativeWind v4 + componentes React Native Reusables.
  - Navegação com React Navigation (`native-stack` + `bottom-tabs` e `route.params`), áreas seguras (`SafeAreaProvider`/`SafeAreaView`) e listas virtualizadas (`FlatList`).
  - **Suporte Offline-First (`AsyncStorage` + `NetInfo`)**: rotinas, exercícios e treinos ficam em cache local; é possível iniciar e executar treinos offline (livre ou de rotina) e o upload é feito automaticamente quando a conexão retorna.
  - **Notificações locais (`expo-notifications`)**: aviso de treino em andamento e notificação ao concluir o timer de descanso.

---

## Como Executar Localmente

### 1. Backend
```powershell
cd backend
npm install
# Configure backend/.env (DATABASE_URL, PORT, JWT_SECRET e opcionalmente AWS_REGION/AWS_S3_BUCKET)
npm run migrate
npm run dev
```
Swagger UI: `http://localhost:3000/api-docs`

### 2. Frontend Web
```powershell
cd web
npm install
npm run dev
```
Acesse: `http://localhost:5173`

### 3. Frontend Mobile (Expo)
```powershell
cd mobile
npm install
# Opcional: crie mobile/.env a partir de mobile/.env.example apontando EXPO_PUBLIC_API_URL
npx expo start
```

### Contas de Demonstração (`backend/seed.sql`)
- **Usuário comum**: `anasilva@coachapp.com` / `aninha123`
- **Administrador**: `admin@coachapp.com` / `admin`
