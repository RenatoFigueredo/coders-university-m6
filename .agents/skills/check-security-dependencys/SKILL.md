---
name: check-security-dependencys
description: Audita as dependências do monorepo (Bun workspaces) quanto a vulnerabilidades conhecidas, pesquisa a versão corretora disponível na internet, aplica a correção com segurança e valida que nada quebrou. Use sempre que o usuário pedir para "checar dependências", "auditar segurança", "verificar vulnerabilidades", "bun audit", "npm audit", "tem alguma lib com alerta", "atualizar lib com problema" ou "dependência com vulnerabilidade" — mesmo que ele não diga "security" nem "audit". Também use antes de releases, ao adicionar uma nova dependência ou quando uma advisory de segurança for publicada para uma lib em uso.
compatibility: Bun 1.4.x (lockfile texto `bun.lock`) e Node.js >= 24. Comandos em Git Bash/sh; redirecione a saída com `>` no próprio shell.
---

# Check Security Dependencies

Audita as dependências do monorepo, tria vulnerabilidades conhecidas, pesquisa a
versão corretora, aplica a correção e valida a superfície afetada.

O objetivo não é apenas rodar `bun audit` e declarar pronto: cada achado precisa
virar correção com versão exata, gates verdes e validação funcional nos
workspaces que consomem a lib trocada.

## Quando usar

- "Checa as dependências do projeto?", "roda o bun audit?", "tem vulnerabilidade?"
- Antes de release, após receber advisory, ao adicionar dependência nova.
- Quando o usuário menciona "atualizar", "corrigir", "patch", "upgrade" de libs.

Não use para:

- Auditoria de código, segredos ou arquitetura (use `cto-audit` / agente
  `cto-auditor`, se existirem no projeto).
- Bump de versão sem advisory associado (use `refactor-vertical-slices` só se
  o bump virar mudança arquitetural).

## Pré-voo

Item bloqueante que falhar interrompe a skill.

| # | Verificação              | Como                                                             | Bloqueante |
| - | ------------------------ | ---------------------------------------------------------------- | ---------- |
| 1 | Working tree limpo       | `git status --porcelain`                                         | sim        |
| 2 | Bun/Node                 | `bun --version` (1.4.x); `node -v`                               | sim        |
| 3 | Escopo do monorepo       | `package.json` (com `workspaces`) e `bun.lock` na raiz; `apps/*`, `packages/*` | sim        |
| 4 | Diretório de runs        | criar `.security-deps/{run-id}/`                                 | não        |

- Working tree sujo: pare; peça commit/stash. Nunca descarte trabalho alheio.
- Se `bun audit` exigir rede e falhar: registre o bloqueio, não invente achados.

## Fluxo

### Fase 1 — Inventário e varredura

1. Rode o inventário e a varredura:

   ```bash
   bun audit --json > .security-deps/{run-id}/audit.json
   bun audit > .security-deps/{run-id}/audit-raw.txt   # saída humana, com a cadeia de dependência
   bun .agents/skills/check-security-dependencys/scripts/inventory-deps.mjs \
     --json .security-deps/{run-id}/inventory.json \
     --md   .security-deps/{run-id}/inventory.md \
     --audit .security-deps/{run-id}/audit.json
   ```

2. O `bun.lock` na raiz cobre todos os workspaces (`apps/*`, `packages/*`), portanto
   um único `bun audit` na raiz é suficiente.
3. `bun audit` sai com código `1` quando há vulnerabilidades — isso não é falha
   de execução. Falha real é erro de rede/registry ou JSON inválido.
4. Salve o JSON e a saída humana em `.security-deps/{run-id}/`. O JSON é a fonte
   da verdade para severidade/advisory; a saída humana dá o caminho de dependência.

### Fase 2 — Triagem

O `bun audit --json` (Bun 1.4.x) **não** tem o formato do `npm audit`
(`metadata`/`vulnerabilities`/`fixAvailable`). É um objeto chaveado pelo nome do
pacote, com a lista de advisories:

```json
{
  "undici": [
    {
      "id": 1114592,
      "url": "https://github.com/advisories/GHSA-f269-vfmq-vjvj",
      "title": "Undici: Malicious WebSocket 64-bit length overflows parser ...",
      "severity": "high",
      "vulnerable_versions": ">=6.0.0 <6.24.0",
      "cwe": ["CWE-248", "CWE-1284"],
      "cvss": { "score": 7.5, "vectorString": "CVSS:3.1/..." }
    }
  ]
}
```

- Totais por severidade: conte as advisories por `severity` (low, moderate, high,
  critical). A última linha de `audit-raw.txt` traz o mesmo total
  (`N vulnerabilities (x high, y moderate, z low)`) — confira que bate.
- Versão instalada, caminho e direto/transitivo **não** vêm no JSON. Obtenha de:
  - `audit-raw.txt`: `undici@6.20.1` + `workspace:api > @nestjs/mau > undici`;
  - `bun why <pkg>`: árvore reversa com o range exigido por cada dependente;
  - seção "Cruzamento com `bun audit --json`" do `inventory.md`.
- Achado **direto** (declarado no `package.json` de algum workspace) exige ação
  deliberada no workspace que declara.
- Achado que só chega via devDependency (`bun why` mostra `dev`) — reportar, mas
  priorizar a correção quando o fix for trivial e não-breaking.
- A versão corretora mínima sai de `vulnerable_versions` de cada advisory: a
  versão alvo precisa estar fora de **todos** os ranges vulneráveis do pacote.

### Fase 3 — Correção (com segurança)

1. Priorize: `critical > high > moderate > low`.
2. Veja antes o que o fix automático (dentro dos ranges) consegue:

   ```bash
   bun audit fix --dry-run --json > .security-deps/{run-id}/fix-dry-run.json
   bun audit fix
   ```

   O `--dry-run --json` traz `fixes` (aplicáveis), `blocked` (com `from`, `to` e
   `blockers[].dependent`/`range` — o dependente cujo range impede o fix) e
   `unfixable`.
3. Se `bun audit` sair limpo depois do fix, manter. Se ainda houver achados,
   investigue cada item de `blocked`/`unfixable`.
4. Fix fora do range (`blocked` por dependente que pinna a versão vulnerável, ou
   `bun audit fix --latest` cruzando major): NÃO aplique às cegas. Pesquise:
   - `bun info <pkg> versions` e `bun info <pkg>@<versao> version`;
   - para transitiva bloqueada, se existe versão nova do **dependente** que já
     aceita a versão corrigida: `bun info <dependente> dependencies`;
   - conferir advisory em <https://github.com/advisories> (via web) para a versão
     exata corrigida.
5. Aplique a versão exata no `package.json` do workspace que declara a
   dependência (ou o dependente direto que puxa a transitiva). Não introduza
   ranges novos (`^`/`~`) na correção.
6. Atualize o lockfile: `bun install`. Sem correção pelo dependente, último
   recurso: `overrides` no `package.json` raiz, com justificativa registrada.

### Fase 4 — QA gates

Rode os gates do projeto (ver `.docs/QA.md`) e registre resultado real:

- `bun run format:check`
- `bun run lint`
- `bun run check-types`
- `bun run test`
- `bun run build`

Para isolamento por workspace:

```bash
bunx turbo run <task> --filter=<workspace>
```

Falha pré-existente no baseline → `pre-existing`; falha nova em arquivo tocado →
regressão.

### Fase 5 — Validação funcional nos workspaces afetados

A lib foi trocada; agora valide o uso real:

1. Identifique os workspaces consumidores da lib vulnerável (do caminho
   `workspace:<nome> > ...` em `audit-raw.txt`, do `bun why <pkg>` ou do
   `package.json` onde a dep direta está).
2. Rode os testes e o build **desses workspaces específicos**.
3. Suba a aplicação apenas se o usuário autorizar e a infra estiver de pé; caso
   contrário, registre `deferred (infra)`.

### Fase 6 — Relatório

Escreva `.security-deps/{run-id}/security-audit.md`:

1. Resumo (totais por severidade, achados bloqueadores).
2. Achados corrigidos (lib, advisory, versão anterior → versão corrigida).
3. Achados não corrigidos (sem fix disponível) — ação necessária.
4. Resultado dos gates e da validação funcional.
5. Pendências.

## Referências

Antes de executar cada fase, leia o documento correspondente:

- `references/workflow.md` — passo a passo completo das fases (inventário, triagem,
  correção, gates, validação).
- `references/fix-policy.md` — como decidir entre `bun audit fix`, `bun update`,
  bump manual e `overrides`, política de versões e pesquisa de advisory.
- `references/report-template.md` — template obrigatório do relatório.

## Comandos portáveis

- Use `bun ...` direto no Bash (Git Bash). Redirecione com `>` no próprio shell;
  o arquivo sai em UTF-8.
- Cite caminhos com espaços entre aspas no comando.
- Comandos somente-leitura úteis: `bun audit`, `bun audit fix --dry-run`,
  `bun why <pkg>`, `bun pm ls [--all]`, `bun info <pkg> [versions]`, `bun outdated`.

## Política de correção

- Correção não-breaking: `bun audit fix` (dentro dos ranges declarados).
- Correção breaking: pesquisa + bump de versão exata + validação; nunca
  `bun audit fix --latest` cego sem justificativa registrada.
- Nunca introduzir ranges flexíveis (`^`, `~`) em correção de segurança.
- Nunca silenciar advisories (`--ignore`, `--omit=dev`, `--production`,
  `overrides` sem justificativa).

## Tratamento de falhas

| Situação | Ação |
| -------- | ------ |
| Working tree sujo | Pare; peça commit/stash |
| Sem rede / audit falha | Bloqueie; registre; não invente achados |
| Fix bloqueado por range de dependente | Procure versão nova do dependente; senão `overrides` justificado ou escale |
| Fix breaking sem versão conhecida | Pesquise advisory; escale ao usuário |
| Gate vermelho após correção | Regrediu? Corrija ou reverta; nunca ignore |
| Lib sem versão corrigida | Reporte no relatório; ação manual pendente |

## Regras não negociáveis

- Auditoria antes da correção; correção aplicada; gates depois.
- Nenhuma correção sem advisory confirmado.
- Correção em versão exata; `bun.lock` consistente (`bun install` sem erro).
- Toda correção aplicada passa nos gates e na validação funcional.
- Nada de segredo no relatório; valores mascarados.

## Exemplo

`check-security-dependencys`

1. Pré-voo: working tree limpo, Bun 1.4.x ok.
2. Varredura: `bun audit` → 24 vulnerabilidades (8 high, 10 moderate, 6 low) em
   3 pacotes, todos transitivos de `apps/api`.
3. Triagem: `undici` via `@nestjs/mau` (high), `tmp` via
   `@nestjs/mau > inquirer > external-editor` (high), `minimatch` via
   `@nestjs/cli` (low).
4. Correção: `bun audit fix --dry-run` mostra os três em `blocked` (o dependente
   pinna a versão vulnerável) → pesquisar versão nova do dependente; sem ela,
   `overrides` justificado ou `unfixed`.
5. Gates: format/lint/types/test/build verdes nos workspaces tocados.
6. Relatório: `.security-deps/{run-id}/security-audit.md`.
