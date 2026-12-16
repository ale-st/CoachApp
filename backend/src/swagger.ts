export const swaggerDocument = {
  openapi: "3.0.3",
  info: {
    title: "CoachApp API",
    version: "1.0.0",
    description:
      "API REST do CoachApp para gerenciamento de exercícios, rotinas, modelos de treino e registro de sessões de treinamento.",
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
            description: "Usuário criado com sucesso",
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
        summary: "Autenticar usuário e obter JWT",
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
        summary: "Obter usuário autenticado",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Dados do usuário",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Usuario" },
              },
            },
          },
          "401": { description: "Não autorizado" },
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
        summary: "Listar exercícios com filtros opcionais",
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
        summary: "Criar novo exercício (JSON ou multipart/form-data com imagem)",
        security: [{ bearerAuth: [] }],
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
                  imagem: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Exercício criado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Exercicio" },
              },
            },
          },
        },
      },
    },
    "/api/exercicios/{id}": {
      get: {
        tags: ["Exercícios"],
        summary: "Buscar exercício por ID",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "200": {
            description: "Exercício encontrado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Exercicio" },
              },
            },
          },
          "404": { description: "Não encontrado" },
        },
      },
      put: {
        tags: ["Exercícios"],
        summary: "Atualizar exercício",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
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
                  imagem: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Exercício atualizado",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Exercicio" },
              },
            },
          },
        },
      },
      delete: {
        tags: ["Exercícios"],
        summary: "Excluir exercício",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "204": { description: "Exercício excluído" },
        },
      },
    },
    "/api/exercicios/{id}/imagem": {
      post: {
        tags: ["Exercícios"],
        summary: "Enviar imagem do exercício",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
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
        },
      },
      get: {
        tags: ["Exercícios"],
        summary: "Obter imagem do exercício",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "200": { description: "Arquivo binário da imagem" },
          "404": { description: "Imagem não encontrada" },
        },
      },
      delete: {
        tags: ["Exercícios"],
        summary: "Remover imagem do exercício",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "204": { description: "Imagem removida" },
        },
      },
    },
  },
};
