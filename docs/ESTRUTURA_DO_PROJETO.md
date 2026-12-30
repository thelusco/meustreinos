# Meus Treinos 4.0.20 — estrutura do projeto

## Objetivo
Separar a interface, os estilos e a lógica do aplicativo em arquivos independentes, mantendo a execução atual e o suporte ao uso local/offline.

## Arquivos principais

- `index.html`: estrutura das telas, formulário de login, área principal e carregamento dos módulos.
- `css/style.css`: cores, temas claro/escuro/preto, componentes, layout e responsividade.
- `js/00-core.js`: estado global, funções auxiliares, normalização e armazenamento local (IndexedDB/localStorage).
- `js/10-execucao.js`: execução do treino, séries, bi-set, descanso, cronômetros, notificações e tela ativa.
- `js/20-historico.js`: histórico, edição de sessões, calendário, cardio e resumo do treino.
- `js/30-telas.js`: composição das telas e formulários do aplicativo.
- `js/40-dados-backup.js`: importação Excel, exportação CSV, backup e restauração.
- `js/50-inicializacao.js`: renderização, navegação, autenticação e inicialização dos temporizadores.
- `sw.js`: cache versionado para suporte offline; inclui HTML, CSS e todos os módulos JavaScript.

## Ordem de carregamento
Os módulos são carregados como scripts clássicos, na ordem indicada no final do `index.html`. Essa estratégia mantém as funções e variáveis compartilhadas do código atual sem exigir uma migração ampla para ES Modules nesta etapa.

## Padrão de documentação
Cada rotina principal possui comentário com nome e finalidade. Os cabeçalhos dos arquivos registram sua responsabilidade. Comentários adicionais devem explicar regras de negócio, integrações, parâmetros não óbvios e decisões que possam afetar manutenção.

## Segurança e dados
Credenciais privadas do PostgreSQL/Neon não devem ser incluídas no HTML, CSS ou JavaScript enviados ao navegador. O frontend deve acessar o banco somente por meio da API do servidor.

## Atualização
Versão 4.0.20 — separação dos arquivos e documentação inicial do código. A versão 4.0.19 permanece disponível no histórico de commits do Git.
