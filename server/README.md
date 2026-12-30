# API de sincronização — Meus Treinos

Esta pasta contém a primeira base do servidor. O GitHub Pages continua hospedando somente a interface; esta API precisa rodar no notebook Windows e ser publicada com HTTPS por meio do Cloudflare Tunnel.

## Requisitos

- Windows 10/11
- Node.js 20 ou superior
- PostgreSQL 15 ou superior
- Acesso à internet para a etapa de publicação
- Cloudflare Tunnel (será configurado em etapa posterior)

## Preparação local

1. Instale o Node.js LTS e o PostgreSQL.
2. Crie um banco chamado `meustreinos` e um usuário exclusivo para a aplicação.
3. Abra o terminal na pasta `server`.
4. Execute `npm install`.
5. Copie `.env.example` para `.env`.
6. Preencha `DATABASE_URL`, defina uma senha forte em `BOOTSTRAP_PASSWORD` e mantenha `APP_ORIGIN=https://thelusco.github.io`.
7. Execute `npm start`.
8. Acesse `http://localhost:3000/api/health`. A resposta esperada contém `"ok": true`.

Na primeira inicialização, a API cria as tabelas e a conta inicial definida nas variáveis `BOOTSTRAP_USERNAME` e `BOOTSTRAP_PASSWORD`, caso o usuário ainda não exista. Alterar essas variáveis depois não redefine a senha de uma conta já criada.

## Rotas disponíveis

- `GET /api/health`: verificação de disponibilidade e banco.
- `POST /api/auth/login`: autenticação e emissão de token de sessão.
- `POST /api/auth/logout`: encerra a sessão atual.
- `GET /api/auth/me`: identifica a conta autenticada.
- `POST /api/sync/push`: recebe até 100 operações idempotentes por lote.
- `GET /api/sync/pull?cursor=0&limit=200`: baixa alterações incrementais da conta autenticada.

## Contrato inicial de sincronização

Cada operação enviada em `operations` deve conter:

- `operationId`: UUID único e persistente para repetição segura.
- `entityType`: `workout`, `exercise`, `session`, `history`, `settings`, `goal`, `measurement` ou `library`.
- `entityId`: identificador estável do registro.
- `action`: `upsert` ou `delete`.
- `baseVersion`: versão que o dispositivo leu no servidor; use zero para um registro ainda inexistente.
- `payload`: objeto JSON para `upsert`; omitido em `delete`.

O servidor confirma operações repetidas sem reaplicá-las. Se a versão-base não corresponder à versão atual, retorna `status: "conflict"` e preserva a versão remota. Exclusões são armazenadas como tombstones. Os dados são sempre filtrados pela conta autenticada.

## Segurança e limitações desta etapa

- Senhas são derivadas com scrypt e salt aleatório; tokens de sessão são aleatórios e somente seu hash é armazenado.
- Há limitação de tentativas de login e validação de origem CORS.
- Não existe cadastro público de contas.
- O servidor ainda não está ligado ao aplicativo; não altere o login atual esperando que esta API já o substitua.
- Antes de disponibilizar externamente, configure HTTPS no Cloudflare Tunnel, firewall, backups do PostgreSQL e uma senha forte para a conta inicial.
- Faça cópias de segurança do banco regularmente. Não exponha a porta PostgreSQL à internet.
