# coders-university-m6

Monorepo gerenciado com [Turborepo](https://turborepo.dev) e [Bun](https://bun.sh).

## Estrutura

- `apps/`: aplicações
- `packages/`: pacotes compartilhados

## Scripts

```sh
bun install       # instala as dependências
bun run dev       # executa as tarefas de dev
bun run build     # build de todos os workspaces
bun run lint      # lint
bun run check-types
```

## Qualidade e commits

```sh
bun run format:check   # Prettier
bun run test           # Vitest
bun run test:e2e
bun run lint:commit    # valida a última mensagem (commitlint)
```

Os commits seguem Conventional Commits, validados pelo hook `commit-msg` (husky + commitlint), que é instalado pelo `bun install`. Os gates e critérios de aceite estão em [.docs/QA.md](.docs/QA.md).

## Banco de dados

Postgres 17 via Docker Compose (porta 54322) e Drizzle ORM no `apps/api`:

```sh
cp .env.example .env
bun run infra:up       # sobe o Postgres
bun run db:generate    # gera migration a partir de apps/api/src/shared/database/schema.ts
bun run db:migrate     # aplica as migrations de /migrations
```

## Agentes (Claude Code)

- Skills em `.agents/skills/`, espelhadas em `.claude/skills/` (junction, fora do git). Depois de clonar: `New-Item -ItemType Junction -Path .claude\skills -Target (Resolve-Path .agents\skills)`
- Comandos em `.claude/commands/`: `/commit-and-push`, `/open-pr`, `/pr-review`, `/cto-audit`
- Subagentes em `.claude/agents/`: `code-reviewer`, `cto-auditor`, `security-deps-auditor`
