# Validação do armazenamento local — Meus Treinos 4.0.18

Este roteiro valida a migração para IndexedDB na branch `offline-sync-v1`.
A versão publicada na branch `main` não deve ser alterada durante estes testes.

## Preparação
1. Abra a versão de desenvolvimento pelo GitHub Pages ou ambiente de teste configurado para esta branch.
2. Confirme que a tela de login mostra **Versão 4.0.18**.
3. Antes de testar, exporte um backup JSON em Ajustes.
4. Faça os testes em um perfil de navegador de teste ou com dados que possam ser restaurados.

## Testes funcionais
- [ ] Entrar no aplicativo e confirmar que o painel abre sem erros.
- [ ] Confirmar que fichas, biblioteca de exercícios e histórico existentes continuam visíveis.
- [ ] Criar uma ficha de teste e um exercício de teste.
- [ ] Iniciar um treino, registrar pelo menos uma série e finalizar o treino.
- [ ] Fechar a aba, abrir novamente e confirmar que os dados continuam presentes.
- [ ] Recarregar a página e confirmar novamente os dados.
- [ ] Exportar um backup JSON e verificar se o arquivo é baixado.
- [ ] Restaurar o backup em ambiente de teste e confirmar fichas, exercícios e histórico.

## Testes de recuperação
- [ ] Com o navegador offline, abrir o aplicativo após ele já ter sido carregado e armazenado em cache.
- [ ] Confirmar que o aplicativo continua permitindo registrar dados offline.
- [ ] Reabrir online e confirmar que os registros offline permanecem.
- [ ] Em um perfil de teste, simular indisponibilidade do IndexedDB e confirmar que o aplicativo informa a contingência para localStorage.
- [ ] Confirmar que a cópia original `treinos` e a cópia de recuperação `treinos-backup-pre-4` não foram apagadas.

## Critérios para avançar
Só iniciar a implementação da fila de sincronização quando:
- os testes funcionais forem concluídos;
- os dados sobreviverem a fechamento e reabertura;
- exportação e restauração JSON forem confirmadas;
- não houver perda de dados nos cenários de contingência.

## Observações
- Não limpar os dados do navegador nem remover as chaves antigas durante esta fase.
- O IndexedDB é armazenamento local do navegador; ainda não existe sincronização com servidor nesta etapa.
- O cache offline de imagens e da biblioteca XLSX é uma etapa separada.
