const idParam = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string", format: "uuid" },
};

const authSecurity = [{ bearerAuth: [] }];

export const swaggerDocument = {
  openapi: "3.0.3",
  info: {
    title: "CoachApp API",
    version: "1.0.0",
    description:
      "API REST completa do CoachApp em Arquitetura em Camadas: autenticação JWT, 6 CRUDs de entidades, upload/leitura de imagem e cálculos de volume/1RM/estatísticas.",
  },
  servers: [
    {
      url: "http://localhost:3000",
      description: "Servidor local de desenvolvimento",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string" },
              message: { type: "string" },
            },
          },
        },
      },
      Usuario: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          nome: { type: "string" },
          email: { type: "string", format: "email" },
          admin: { type: "boolean" },
          foto_perfil: { type: "string", nullable: true },
        },
      },
      AuthResponse: {
        type: "object",
        properties: {
          token: { type: "string" },
          usuario: { $ref: "#/components/schemas/Usuario" },
        },
      },
      GrupoMuscular: {
        type: "object",
        properties: {
          id: { type: "integer" },
          nome: { type: "string" },
        },
      },
      Exercicio: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          nome: { type: "string" },
          descricao: { type: "string", nullable: true },
          grupo_muscular_id: { type: "integer", nullable: true },
          grupo_muscular_principal: { type: "string", nullable: true },
          cardio: { type: "boolean" },
          equipamento: { type: "string", nullable: true },
          tem_imagem: { type: "boolean" },
          imagem_url: { type: "string", nullable: true },
          grupos_musculares_secundarios: {
            type: "array",
            items: { $ref: "#/components/schemas/GrupoMuscular" },
          },
        },
      },
      ModeloDeTreino: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          rotina_id: { type: "string", format: "uuid" },
          rotina_nome: { type: "string" },
          exercicio_id: { type: "string", format: "uuid" },
          exercicio_nome: { type: "string" },
          grupo_muscular_principal: { type: "string", nullable: true },
          series_objetivo: { type: "integer" },
          repeticoes_objetivo: { type: "integer" },
          carga_objetivo: { type: "integer", nullable: true },
          ordem: { type: "integer" },
        },
      },
      Rotina: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          nome: { type: "string" },
          usuario_id: { type: "string", format: "uuid" },
          criado_em: { type: "string", format: "date-time" },
          total_exercicios: { type: "integer" },
          itens: {
            type: "array",
            items: { $ref: "#/components/schemas/ModeloDeTreino" },
          },
        },
      },
      SerieExecucao: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          execucao_id: { type: "string", format: "uuid" },
          numero_serie: { type: "integer" },
          peso_utilizado: { type: "integer", nullable: true },
          repeticoes_realizadas: { type: "integer", nullable: true },
          concluida: { type: "boolean" },
          tipo: {
            type: "string",
            enum: ["normal", "warmup", "drop", "failure"],
          },
        },
      },
      Execucao: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          treino_id: { type: "string", format: "uuid" },
          exercicio_id: { type: "string", format: "uuid" },
          exercicio_nome: { type: "string" },
          grupo_muscular_principal: { type: "string", nullable: true },
          ordem: { type: "integer", nullable: true },
          anotacoes: { type: "string", nullable: true },
          series: {
            type: "array",
            items: { $ref: "#/components/schemas/SerieExecucao" },
          },
        },
      },
      Treino: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          usuario_id: { type: "string", format: "uuid" },
          rotina_id: { type: "string", format: "uuid", nullable: true },
          rotina_nome: { type: "string", nullable: true },
          iniciado_em: { type: "string", format: "date-time", nullable: true },
          concluido_em: { type: "string", format: "date-time", nullable: true },
          concluido: { type: "boolean" },
          anotacoes: { type: "string", nullable: true },
          execucoes: {
            type: "array",
            items: { $ref: "#/components/schemas/Execucao" },
          },
        },
      },
    },
  },
  paths: {
    "/api/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Cadastrar novo usuário",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["nome", "email", "senha"],
                properties: {
                  nome: { type: "string" },
                  email: { type: "string", format: "email" },
                  senha: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Usuário criado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthResponse" },
              },
            },
          },
          "409": { description: "Email já cadastrado" },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Autenticar usuário e gerar token JWT",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "senha"],
                properties: {
                  email: { type: "string", format: "email" },
                  senha: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Login realizado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthResponse" },
              },
            },
          },
          "401": { description: "Credenciais inválidas" },
        },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Obter perfil do usuário autenticado",
        security: authSecurity,
        responses: {
          "200": {
            description: "Usuário autenticado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Usuario" },
              },
            },
          },
        },
      },
      put: {
        tags: ["Auth"],
        summary: "Atualizar perfil do usuário autenticado (nome, email, senha e foto_perfil)",
        security: authSecurity,
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  nome: { type: "string" },
                  email: { type: "string", format: "email" },
                  senha: { type: "string" },
                  foto_perfil: { type: "string", nullable: true },
                },
              },
            },
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  nome: { type: "string" },
                  email: { type: "string", format: "email" },
                  senha: { type: "string" },
                  foto_perfil: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Perfil atualizado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Usuario" },
              },
            },
          },
        },
      },
    },
    "/api/grupos-musculares": {
      get: {
        tags: ["Grupos Musculares"],
        summary: "Listar todos os grupos musculares",
        responses: {
          "200": {
            description: "Lista de grupos musculares",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/GrupoMuscular" },
                },
              },
            },
          },
        },
      },
    },
    "/api/exercicios": {
      get: {
        tags: ["Exercícios"],
        summary: "Listar exercícios",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "grupo_muscular_id", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Lista de exercícios",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Exercicio" },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Exercícios"],
        summary: "Criar exercício (restrito a administradores; JSON ou multipart/form-data com imagem)",
        security: authSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["nome"],
                properties: {
                  nome: { type: "string" },
                  descricao: { type: "string" },
                  grupo_muscular_id: { type: "integer" },
                  cardio: { type: "boolean" },
                  equipamento: { type: "string" },
                  musculos_secundarios_ids: {
                    type: "array",
                    items: { type: "integer" },
                  },
                  imagem_externa_url: {
                    type: "string",
                    nullable: true,
                    description: "URL de imagem da biblioteca externa (free-exercise-db) a ser baixada e salva no banco",
                  },
                },
              },
            },
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["nome"],
                properties: {
                  nome: { type: "string" },
                  descricao: { type: "string" },
                  grupo_muscular_id: { type: "integer" },
                  cardio: { type: "boolean" },
                  equipamento: { type: "string" },
                  musculos_secundarios_ids: { type: "string" },
                  imagem_externa_url: { type: "string" },
                  imagem: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Exercício criado" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
    },
    "/api/exercicios/externos": {
      get: {
        tags: ["Exercícios"],
        summary: "Buscar fotos de exercícios na biblioteca open-source free-exercise-db (restrito a administradores)",
        security: authSecurity,
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": { description: "Lista de exercícios externos com URLs de imagens" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
    },
    "/api/exercicios/{id}": {
      get: {
        tags: ["Exercícios"],
        summary: "Buscar exercício por ID",
        parameters: [idParam],
        responses: { "200": { description: "Exercício encontrado" } },
      },
      put: {
        tags: ["Exercícios"],
        summary: "Atualizar exercício (restrito a administradores)",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  nome: { type: "string" },
                  descricao: { type: "string" },
                  grupo_muscular_id: { type: "integer" },
                  cardio: { type: "boolean" },
                  equipamento: { type: "string" },
                  musculos_secundarios_ids: {
                    type: "array",
                    items: { type: "integer" },
                  },
                  imagem_externa_url: { type: "string", nullable: true },
                },
              },
            },
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  nome: { type: "string" },
                  descricao: { type: "string" },
                  grupo_muscular_id: { type: "integer" },
                  cardio: { type: "boolean" },
                  equipamento: { type: "string" },
                  musculos_secundarios_ids: { type: "string" },
                  imagem_externa_url: { type: "string" },
                  imagem: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Exercício atualizado" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
      delete: {
        tags: ["Exercícios"],
        summary: "Excluir exercício (restrito a administradores)",
        security: authSecurity,
        parameters: [idParam],
        responses: {
          "204": { description: "Exercício excluído" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
    },
    "/api/exercicios/{id}/imagem": {
      post: {
        tags: ["Exercícios"],
        summary: "Upload de imagem do exercício (restrito a administradores)",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["imagem"],
                properties: {
                  imagem: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Imagem salva" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
      get: {
        tags: ["Exercícios"],
        summary: "Obter imagem do exercício",
        parameters: [idParam],
        responses: { "200": { description: "Imagem binária" } },
      },
      delete: {
        tags: ["Exercícios"],
        summary: "Remover imagem do exercício (restrito a administradores)",
        security: authSecurity,
        parameters: [idParam],
        responses: {
          "204": { description: "Imagem removida" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
    },
    "/api/usuarios": {
      get: {
        tags: ["Usuários"],
        summary: "Listar usuários (restrito a administradores)",
        security: authSecurity,
        responses: {
          "200": { description: "Lista de usuários" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
      post: {
        tags: ["Usuários"],
        summary: "Criar usuário (restrito a administradores)",
        security: authSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["nome", "email", "senha"],
                properties: {
                  nome: { type: "string" },
                  email: { type: "string", format: "email" },
                  senha: { type: "string" },
                  admin: { type: "boolean" },
                  foto_perfil: { type: "string", nullable: true },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Usuário criado" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
    },
    "/api/usuarios/{id}": {
      get: {
        tags: ["Usuários"],
        summary: "Buscar usuário por ID (restrito a administradores)",
        security: authSecurity,
        parameters: [idParam],
        responses: {
          "200": { description: "Usuário encontrado" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
      put: {
        tags: ["Usuários"],
        summary: "Atualizar usuário (restrito a administradores)",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  nome: { type: "string" },
                  email: { type: "string", format: "email" },
                  senha: { type: "string" },
                  admin: { type: "boolean" },
                  foto_perfil: { type: "string", nullable: true },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Usuário atualizado" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
      delete: {
        tags: ["Usuários"],
        summary: "Excluir usuário (restrito a administradores)",
        security: authSecurity,
        parameters: [idParam],
        responses: {
          "204": { description: "Usuário excluído" },
          "403": { description: "Acesso restrito a administradores" },
        },
      },
    },
    "/api/rotinas": {
      get: {
        tags: ["Rotinas"],
        summary: "Listar rotinas do usuário autenticado",
        security: authSecurity,
        responses: { "200": { description: "Lista de rotinas" } },
      },
      post: {
        tags: ["Rotinas"],
        summary: "Criar rotina",
        security: authSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["nome"],
                properties: { nome: { type: "string" } },
              },
            },
          },
        },
        responses: { "201": { description: "Rotina criada" } },
      },
    },
    "/api/rotinas/{id}": {
      get: {
        tags: ["Rotinas"],
        summary: "Buscar rotina por ID",
        security: authSecurity,
        parameters: [idParam],
        responses: { "200": { description: "Rotina encontrada" } },
      },
      put: {
        tags: ["Rotinas"],
        summary: "Atualizar rotina",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["nome"],
                properties: { nome: { type: "string" } },
              },
            },
          },
        },
        responses: { "200": { description: "Rotina atualizada" } },
      },
      delete: {
        tags: ["Rotinas"],
        summary: "Excluir rotina",
        security: authSecurity,
        parameters: [idParam],
        responses: { "204": { description: "Rotina excluída" } },
      },
    },
    "/api/modelos": {
      get: {
        tags: ["Modelos de Treino"],
        summary: "Listar itens de modelo de treino",
        security: authSecurity,
        parameters: [
          {
            name: "rotina_id",
            in: "query",
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: { "200": { description: "Lista de modelos" } },
      },
      post: {
        tags: ["Modelos de Treino"],
        summary: "Adicionar exercício a uma rotina",
        security: authSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: [
                  "rotina_id",
                  "exercicio_id",
                  "series_objetivo",
                  "repeticoes_objetivo",
                ],
                properties: {
                  rotina_id: { type: "string", format: "uuid" },
                  exercicio_id: { type: "string", format: "uuid" },
                  series_objetivo: { type: "integer" },
                  repeticoes_objetivo: { type: "integer" },
                  carga_objetivo: { type: "integer", nullable: true },
                  ordem: { type: "integer" },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Modelo criado" } },
      },
    },
    "/api/modelos/{id}": {
      get: {
        tags: ["Modelos de Treino"],
        summary: "Buscar item de modelo por ID",
        security: authSecurity,
        parameters: [idParam],
        responses: { "200": { description: "Modelo encontrado" } },
      },
      put: {
        tags: ["Modelos de Treino"],
        summary: "Atualizar item de modelo",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  exercicio_id: { type: "string", format: "uuid" },
                  series_objetivo: { type: "integer" },
                  repeticoes_objetivo: { type: "integer" },
                  carga_objetivo: { type: "integer", nullable: true },
                  ordem: { type: "integer" },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Modelo atualizado" } },
      },
      delete: {
        tags: ["Modelos de Treino"],
        summary: "Excluir item de modelo",
        security: authSecurity,
        parameters: [idParam],
        responses: { "204": { description: "Modelo excluído" } },
      },
    },
    "/api/treinos": {
      get: {
        tags: ["Treinos"],
        summary: "Listar histórico de treinos do usuário",
        security: authSecurity,
        responses: { "200": { description: "Histórico de treinos" } },
      },
      post: {
        tags: ["Treinos"],
        summary: "Iniciar ou registrar treino (preenche da rotina se informada)",
        security: authSecurity,
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  rotina_id: { type: "string", format: "uuid", nullable: true },
                  anotacoes: { type: "string", nullable: true },
                  iniciado_em: { type: "string", format: "date-time" },
                  concluido_em: { type: "string", format: "date-time" },
                  concluido: { type: "boolean" },
                  preencher_da_rotina: { type: "boolean" },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Treino criado" } },
      },
    },
    "/api/treinos/estatisticas": {
      get: {
        tags: ["Treinos"],
        summary:
          "Processamento/cálculo no backend: estatísticas históricas, volume, recordes (1RM Epley) e distribuição muscular",
        security: authSecurity,
        responses: { "200": { description: "Estatísticas calculadas" } },
      },
    },
    "/api/treinos/{id}": {
      get: {
        tags: ["Treinos"],
        summary: "Obter treino detalhado com execuções e séries",
        security: authSecurity,
        parameters: [idParam],
        responses: { "200": { description: "Treino encontrado" } },
      },
      put: {
        tags: ["Treinos"],
        summary: "Atualizar ou finalizar treino",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  iniciado_em: { type: "string", format: "date-time" },
                  concluido_em: { type: "string", format: "date-time" },
                  concluido: { type: "boolean" },
                  anotacoes: { type: "string", nullable: true },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Treino atualizado" } },
      },
      delete: {
        tags: ["Treinos"],
        summary: "Excluir treino",
        security: authSecurity,
        parameters: [idParam],
        responses: { "204": { description: "Treino excluído" } },
      },
    },
    "/api/treinos/{id}/resumo": {
      get: {
        tags: ["Treinos"],
        summary:
          "Processamento/cálculo no backend: resumo do treino com volume total, duração, 1RM estimado e divisão muscular",
        security: authSecurity,
        parameters: [idParam],
        responses: { "200": { description: "Resumo calculado do treino" } },
      },
    },
    "/api/execucoes": {
      get: {
        tags: ["Execuções e Séries"],
        summary: "Listar execuções de exercícios",
        security: authSecurity,
        parameters: [
          {
            name: "treino_id",
            in: "query",
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: { "200": { description: "Lista de execuções" } },
      },
      post: {
        tags: ["Execuções e Séries"],
        summary: "Adicionar exercício executado ao treino (opcionalmente com séries)",
        security: authSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["treino_id", "exercicio_id"],
                properties: {
                  treino_id: { type: "string", format: "uuid" },
                  exercicio_id: { type: "string", format: "uuid" },
                  ordem: { type: "integer" },
                  anotacoes: { type: "string" },
                  series: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        numero_serie: { type: "integer" },
                        peso_utilizado: { type: "integer" },
                        repeticoes_realizadas: { type: "integer" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Execução criada" } },
      },
    },
    "/api/execucoes/{id}": {
      get: {
        tags: ["Execuções e Séries"],
        summary: "Buscar execução por ID",
        security: authSecurity,
        parameters: [idParam],
        responses: { "200": { description: "Execução encontrada" } },
      },
      put: {
        tags: ["Execuções e Séries"],
        summary: "Atualizar execução (e opcionalmente substituir séries)",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  ordem: { type: "integer" },
                  anotacoes: { type: "string", nullable: true },
                  series: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        numero_serie: { type: "integer" },
                        peso_utilizado: { type: "integer" },
                        repeticoes_realizadas: { type: "integer" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Execução atualizada" } },
      },
      delete: {
        tags: ["Execuções e Séries"],
        summary: "Excluir execução",
        security: authSecurity,
        parameters: [idParam],
        responses: { "204": { description: "Execução excluída" } },
      },
    },
    "/api/execucoes/{id}/series": {
      post: {
        tags: ["Execuções e Séries"],
        summary: "Adicionar série à execução",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  numero_serie: { type: "integer" },
                  peso_utilizado: { type: "integer" },
                  repeticoes_realizadas: { type: "integer" },
                  concluida: { type: "boolean" },
                  tipo: {
                    type: "string",
                    enum: ["normal", "warmup", "drop", "failure"],
                  },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Série adicionada" } },
      },
    },
    "/api/series/{id}": {
      put: {
        tags: ["Execuções e Séries"],
        summary: "Atualizar série",
        security: authSecurity,
        parameters: [idParam],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  numero_serie: { type: "integer" },
                  peso_utilizado: { type: "integer" },
                  repeticoes_realizadas: { type: "integer" },
                  concluida: { type: "boolean" },
                  tipo: {
                    type: "string",
                    enum: ["normal", "warmup", "drop", "failure"],
                  },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Série atualizada" } },
      },
      delete: {
        tags: ["Execuções e Séries"],
        summary: "Remover série",
        security: authSecurity,
        parameters: [idParam],
        responses: { "204": { description: "Série removida" } },
      },
    },
  },
};
