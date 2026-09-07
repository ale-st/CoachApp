# CoachApp

## Resumo do Projeto

O **CoachApp** é um aplicativo voltado para o gerenciamento pessoal de rotinas de treinamento físico. Inspirado em aplicativos de tracking (como o Hevy), o projeto foca exclusivamente na experiência de registro e progressão de treinos, eliminando funcionalidades de redes sociais para proporcionar uma interface mais limpa, direta e sem distrações (CRUD de listas de exercícios).

O foco central é permitir que o usuário cadastre seus exercícios, monte rotinas personalizadas e registre seu progresso (cargas, repetições e séries) de forma eficiente no dia a dia.

## Lista de Funcionalidades

### 1. Gerenciamento de Exercícios
- Visualização de uma biblioteca padrão de exercícios (classificados por nome, equipamento).
- Pesquisa de exercícios por nome.
- Criação, leitura, atualização e exclusão (CRUD) de exercícios personalizados pelo usuário.

### 2. Gestão de Rotinas de Treino (CRUD de Listas)
- **Criar:** Montar novas listas de exercícios/rotinas de treino (ex: "Treino A - Peito e Tríceps", "Treino B - Costas e Bíceps").
- **Ler:** Visualizar os detalhes de uma rotina (ordem dos exercícios, séries, repetições e cargas alvo).
- **Atualizar:** Editar rotinas existentes (adicionar/remover exercícios, alterar a ordem, ajustar metas de repetição).
- **Deletar:** Excluir rotinas de treino que não são mais utilizadas.

### 3. Registro e Execução do Treino (Tracking)
- Iniciar um treino com base em uma rotina pré-criada ou iniciar um "Treino Livre".
- Preenchimento rápido de séries (registrar o peso utilizado e o número de repetições realizadas em cada série).
- Adição de notas textuais para um exercício específico ou para o treino como um todo.
- Finalizar o treino e salvá-lo no histórico do usuário.

### 4. Histórico e Acompanhamento de Progresso
- Visualização do histórico completo de treinos realizados organizados por data (calendário ou lista).

### 5. Autenticação e Sincronização
- Cadastro e login de usuários.
- Sincronização automática dos dados (rotinas e histórico) na nuvem, permitindo acesso simultâneo através dos frontends Mobile e Web.
