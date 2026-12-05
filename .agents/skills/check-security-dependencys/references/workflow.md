# Fluxo detalhado — Check Security Dependencies

Referência de execução da skill. O `SKILL.md` é o contrato resumido; este
arquivo detalha cada fase.

## Fase 1 — Inventário e varredura

1. Criar run dir: `.security-deps/{run-id}/` (id `YYYYMMDD-HHMMSS`).
2. Varredura:

   ```bash
   bun audit --json > ".security-deps/{run-id}/audit.json"
   bun audit > ".security-deps/{run-id}/audit-raw.txt"
   ```

   `bun audit` sai com `1` quando há achados; isso é esperado. Erro de rede ou
   registry (ou `audit.json` que não é JSON válido) é bloqueio.

3. Inventário (roda com `bun` ou `node`; lê os `package.json` dos workspaces e o
   `bun.lock`, sem alterar nada):

   ```bash
   bun .agents/skills/check-security-dependencys/scripts/inventory-deps.mjs \
     --json  ".security-deps/{run-id}/inventory.json" \
     --md    ".security-deps/{run-id}/inventory.md" \
     --audit ".security-deps/{run-id}/audit.json"
   ```

   Com `--audit`, o inventário cruza cada pacote vulnerável com as versões
   instaladas no `bun.lock`, o caminho no lockfile e se ele é declarado
   diretamente por algum workspace.

4. Capturar `exit code` e resumo em `run.md`.

## Fase 2 — Triagem

Formato do `audit.json` (Bun 1.4.x): `{ "<pacote>": [ { id, url, title,
severity, vulnerable_versions, cwe, cvss } ] }`. Uma entrada por pacote, uma
advisory por item. Não há `metadata`, `isDirect`, `isDev`, `effects` nem
`fixAvailable`.

Critérios de priorização:

| Severidade | Prioridade | Ação |
| ---------- | ---------- | ---- |
| critical   | 1          | Correção imediata, com validação obrigatória |
| high       | 2          | Correção no ciclo atual |
| moderate   | 3          | Correção no ciclo atual se não-breaking |
| low        | 4          | Correção se trivial; senão reportar |

Regras de classificação:

- Direto (pacote declarado no `package.json` de um workspace; coluna "Direto?" do
  inventário) → ação deliberada no workspace que declara.
- Só via devDependency (`bun why <pkg>` mostra `dev <workspace>`) → reportar;
  corrigir se fix não-breaking disponível.
- Caminho `workspace:<nome> > ...` em `audit-raw.txt` / `bun why <pkg>` →
  workspaces consumidores a validar após o fix e dependente direto a bumpar.
- Versão alvo: menor versão fora de todos os `vulnerable_versions` do pacote.

## Fase 3 — Correção

Ordem de aplicação:

1. `bun audit fix --dry-run --json > ".security-deps/{run-id}/fix-dry-run.json"`
   para ver `fixes`, `blocked` e `unfixable`.
2. `bun audit fix` → se limpar, encerrar ciclo aqui.
3. Caso restante: pesquisa de versão corretora via registry/advisory
   (`bun info`, `bun why`, GHSA). Para `blocked`, verificar se há versão nova do
   dependente (`blockers[].dependent`) que aceite a versão corrigida.
4. Bump de versão exata no `package.json` do workspace afetado.
5. `bun install`.
6. Re-rodar `bun audit` até limpar ou escalar.

Nunca: `bun audit fix --latest` cego, `overrides` sem justificativa,
`--ignore`/`--omit` para esconder achado, downgrade.

## Fase 4 — QA gates

Sequência canônica do `.docs/QA.md`:

1. `bun run format:check`
2. `bun run lint`
3. `bun run check-types`
4. `bun run test`
5. `bun run build`

Comportamento em caso de falha:

- Falha pré-existente (no baseline) e fora do diff → `pre-existing`.
- Falha nova ou em arquivo tocado → regrediu; corrigir ou reverter.

## Fase 5 — Validação funcional

1. Mapear consumidores via caminho do `bun audit`/`bun why` + inventário.
2. Rodar testes/build dos workspaces consumidores
   (`bunx turbo run test build --filter=<workspace>`).
3. Subir a aplicação somente com autorização e infra de pé → senão `deferred`.

## Fase 6 — Relatório

Ver `references/report-template.md`.
