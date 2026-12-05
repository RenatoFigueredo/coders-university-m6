---
description: Revisa um Pull Request do GitHub - coleta o diff, executa review com o agente code-reviewer, publica comentários inline (Conventional Comments) e submete a revisão final (approve/request changes)
argument-hint: '<url-do-pr>'
---

Revise o Pull Request informado.

PR informado pelo usuário: $ARGUMENTS

Siga o fluxo da skill `pr-review`:

1. Trate `$ARGUMENTS` como `pr-url`. Se estiver vazio, pergunte a URL do PR ao usuário.
2. Valide que é uma URL de PR do GitHub.
3. Verifique o acesso à API: `GITHUB_TOKEN`/`GH_TOKEN` definidos, ou `gh auth status` autenticado (os scripts usam `gh auth token` como fallback). Sem nenhum dos dois, informe e pare.
4. Carregue a skill `pr-review` e siga seu fluxo completo.
5. Use o subagente `code-reviewer` (ferramenta Agent) para a análise, passando os dados coletados.
6. Publique a revisão via `.agents/skills/pr-review/scripts/post-review.mjs`.
7. Reporte o resultado conforme a skill.

Não implemente mudanças no código do PR; apenas revise e publique a revisão no GitHub.
