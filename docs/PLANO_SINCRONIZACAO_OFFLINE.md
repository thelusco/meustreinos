# Plano técnico — sincronização offline do Meus Treinos

## Estado auditado da aplicação (base 4.0.15)

- Aplicação web/PWA em um único arquivo principal: `index.html`.
- Persistência atual em `localStorage`, chave `treinos`; o estado completo é serializado como um único objeto JSON.
- A normalização atual define `schemaVersion = 4` e mantém coleções como fichas (`w`), histórico (`h`), biblioteca de exercícios (`library`), sessões (`sessions`), exclusões (`deleted`) e medidas corporais (`bodyMeasurements`), além de configurações e metas.
- O salvamento atual substitui o JSON inteiro em cada gravação. Ainda não existe camada de repositório, IndexedDB, fila de operações ou API de sincronização.
- O Service Worker faz cache dos arquivos principais da PWA e usa rede primeiro para recursos da mesma origem. Imagens dos exercícios e a biblioteca XLSX carregada por CDN dependem de recursos externos e não estão garantidas no modo offline.
- O login atual é validado no JavaScript do navegador. Portanto, não é autenticação segura para proteger dados publicados na internet. A autenticação real deverá ocorrer no servidor.

## Requisitos definidos

1. Sincronização manual: só ocorre quando a pessoa aciona o botão de sincronizar.
2. Sincronizar todos os dados da conta: fichas, biblioteca de exercícios, sessões, séries, histórico, configurações, metas e medidas.
3. O aplicativo continua utilizável sem internet.
4. Uma falha de sincronização nunca apaga nem substitui alterações locais ainda não confirmadas pelo servidor.
5. A sincronização envia primeiro as alterações locais pendentes e, após confirmação, baixa as alterações remotas.
6. Operações repetidas devem ser idempotentes; exclusões precisam ser representadas por tombstones.
7. Conflitos de edição devem ser identificados e preservados para resolução, sem aplicar sobrescrita silenciosa por “última gravação vence”.
8. A aplicação publicada na `main` não deve ser alterada durante o desenvolvimento e os testes desta implementação.

## Arquitetura-alvo

```
Interface PWA
    |
Camada de repositório (API interna de dados)
    |
IndexedDB
  |-- dados locais normalizados
  |-- fila de operações pendentes
  |-- metadados do dispositivo e cursor de sincronização
    |
Sincronização manual
    |
API HTTPS autenticada
    |
PostgreSQL
```

### Identificadores e metadados

- Cada instalação terá um `device_id` persistente.
- Cada registro sincronizável terá um UUID estável, independente dos identificadores numéricos/temporários atuais.
- Cada operação terá um `operation_id` único, tipo de operação, entidade, identificador, versão-base e payload.
- O servidor registrará versão, data de atualização e proprietário/conta de cada registro.
- Exclusões serão enviadas como tombstones para que outros dispositivos também as apliquem.
- O download será incremental, usando cursor/versão do servidor.

### Fluxo da sincronização manual

1. Verificar conexão e autenticação no servidor.
2. Ler a fila local sem remover operações pendentes.
3. Enviar operações em lotes com IDs idempotentes.
4. Marcar como confirmadas somente as operações reconhecidas pelo servidor.
5. Receber alterações remotas desde o último cursor confirmado.
6. Aplicar alterações remotas somente quando não houver conflito com alterações locais pendentes.
7. Registrar o novo cursor e mostrar resumo: enviados, recebidos e conflitos.
8. Em qualquer falha, manter dados locais e operações não confirmadas intactos.

## Etapas de implementação

### Etapa 1 — concluída nesta branch
- Criar branch isolada `offline-sync-v1`, partindo de `main`.
- Registrar este plano e os pontos de atenção da auditoria.

### Etapa 2 — persistência local
- Criar camada de repositório para desacoplar a interface do armazenamento.
- Migrar dados existentes de `localStorage` para IndexedDB sem apagar a origem até validar a migração.
- Manter compatibilidade com exportação/importação de backup.
- Testar migração, recarga, armazenamento cheio e operação sem rede.

### Etapa 3 — servidor e autenticação
- Definir API HTTPS e esquema PostgreSQL.
- Implementar autenticação e autorização no servidor, com senhas armazenadas por hash forte.
- Isolar todos os registros por conta.
- Não considerar o login atual no cliente como mecanismo de segurança.

### Etapa 4 — sincronização
- Implementar fila de operações, envio idempotente, tombstones, cursor incremental e detecção de conflitos.
- Não remover operações locais até confirmação explícita do servidor.

### Etapa 5 — interface e operação
- Adicionar ação manual “Sincronizar agora”, estado da conexão e horário da última sincronização.
- Exibir resultados e conflitos de forma compreensível.
- Preservar todos os fluxos atuais de treino.

### Etapa 6 — PWA offline e validação
- Disponibilizar localmente os recursos necessários para as funções offline.
- Testar dois dispositivos, edições concorrentes, exclusões, falhas de rede, reinício do navegador e restauração de backup.
- Só depois preparar publicação/merge na `main`.

## Riscos e cuidados

- A migração do JSON único para IndexedDB precisa ser transacional e recuperável.
- Os IDs atuais podem ser numéricos ou baseados em timestamp; não devem ser usados como identificadores globais entre dispositivos sem uma estratégia de UUID.
- Sessões e resultados de séries concluídas devem ser preservados como registros históricos; não podem ser reconstruídos ou descartados a partir da ficha atual.
- A primeira sincronização entre dispositivos pode encontrar registros duplicados ou divergentes; será necessário um processo explícito de associação/migração da conta.
- O notebook servidor precisa de backups automáticos do PostgreSQL, monitoramento e política de recuperação.
