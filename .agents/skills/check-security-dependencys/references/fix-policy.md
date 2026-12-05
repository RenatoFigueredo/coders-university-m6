# Política de correção — Check Security Dependencies

## Estratégia de fix

O `bun audit --json` não traz `fixAvailable`. O sinal de correção vem de
`bun audit fix --dry-run --json` (Bun 1.4.x) e de `vulnerable_versions` de cada
advisory.

| Sinal                                                        | Ação                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------- |
| Item em `fixes` do dry-run (cabe nos ranges declarados)      | `bun audit fix` e re-verificar                                       |
| Dep direta com range que já aceita a versão corrigida        | `bun update <pkg>` (ou `bun audit fix`) e re-verificar               |
| Dep direta pinada exatamente na versão vulnerável            | Bump exato no `package.json` do workspace + `bun install`            |
| Item em `blocked` (dependente exige range vulnerável)        | Procurar versão nova do dependente (`blockers[].dependent`) que aceite a corrigida; bump exato dele |
| `blocked` sem versão nova do dependente                      | `overrides` no `package.json` raiz **com justificativa**, ou `unfixed` + escalar |
| Fix só com `--latest` (cruza major)                          | Investigar manualmente (changelog, breaking changes) antes de aplicar |
| Item em `unfixable` / nenhuma versão fora de `vulnerable_versions` | Sem fix upstream → escalar ao usuário, manter achado aberto     |

## Regras

1. **Versão exata**: correções de segurança aplicadas manualmente usam versão
   exata no `package.json` (sem `^`/`~`). Não introduza ranges novos na correção,
   mesmo que o workspace use ranges em outras deps.
2. **Lockfile**: sempre `bun install` após edição de versão para regenerar o
   `bun.lock`. `bun audit fix` e `bun update` já atualizam o `bun.lock`; revise
   o diff do `package.json` — `bun update` pode reescrever o range declarado.
3. **Breaking**: nunca aplicar via `bun audit fix --latest` cego. Pesquisar
   advisory, confirmar a versão corrigida, registrar justificativa no relatório.
4. **Overrides**: só com justificativa registrada em `.docs/SECURITY.md` e teste de regressão; preferir
   bump do dependente direto. Ficam no `package.json` raiz (`"overrides"`).
5. **DevDeps**: corrigir quando o fix for não-breaking; reportar quando exigir
   ação manual.
6. **Não silenciar**: nada de `bun audit --ignore <GHSA>`, `--omit=dev` ou
   `--production` para "zerar" o relatório.

## Pesquisa de versão corretora

- Registry: `bun info <pkg> versions`; `bun info <pkg>@<versao> version`;
  dependências de um dependente: `bun info <dependente>@<versao> dependencies`.
- Quem puxa a lib e com qual range: `bun why <pkg>`.
- Advisory: <https://github.com/advisories> (GHSA-...) do campo `url` da advisory.
- Confirmar que a versão corrigida fica fora de **todos** os `vulnerable_versions`
  do pacote (um pacote pode ter várias advisories com ranges diferentes).

## Re-verificação

Após cada correção aplicada:

1. `bun audit` → exit 0 = limpo (ou restos justificados).
2. Gates + validação funcional (Fases 4 e 5 do workflow).
