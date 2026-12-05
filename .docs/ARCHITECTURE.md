# Arquitetura

## Visão geral

Monorepo [Turborepo](https://turborepo.dev) + [Bun](https://bun.sh) workspaces com duas aplicações:

```
┌──────────────────┐   HTTP/JSON (REST)   ┌──────────────────┐   SQL   ┌──────────────┐
│  apps/web        │ ───────────────────▶ │  apps/api        │ ──────▶ │  Postgres 17 │
│  React + Vite    │ ◀─────────────────── │  NestJS 12       │         │  (Docker)    │
└──────────────────┘   streaming (SSE)    └────────┬─────────┘         └──────────────┘
                                                   │
                                                   ▼
                                          Provedores de LLM / ferramentas
```

- **`apps/api`** é a única dona dos dados e dos segredos. Ela cadastra os agentes, executa-os junto aos provedores de LLM e persiste execuções e verificações.
- **`apps/web`** é a interface de gerenciamento. Não fala com o banco nem com provedores de LLM: tudo passa pela API.

## Estrutura do repositório

```
.
├── apps/
│   ├── api/                 # NestJS (existe)
│   └── web/                 # React + Vite (planejado)
├── packages/                # pacotes compartilhados (vazio por enquanto)
├── migrations/              # migrations Drizzle geradas a partir do schema da API
├── scripts/                 # scripts de suporte (ex.: cto-audit)
├── .docs/                   # documentação de contexto (este diretório)
├── .specs/                  # specs de features (create-spec / implement-me), modelo em _template.md
├── .plans/                  # planos de implementação aprovados (implement-me)
├── .agents/skills/          # skills dos agentes de código (espelhadas em .claude/skills)
├── .claude/                 # comandos e subagentes do Claude Code
├── docker-compose.yml       # Postgres local
└── turbo.json               # pipeline de tarefas
```

## Stack

| Camada          | Tecnologia                                                                     | Situação  |
| --------------- | ------------------------------------------------------------------------------ | --------- |
| Runtime / PM    | Node >= 24, Bun 1.4.5 (workspaces)                                             | existe    |
| Orquestração    | Turborepo 2                                                                    | existe    |
| Backend         | NestJS 12 (ESM), `@nestjs/platform-express`                                    | existe    |
| Banco           | Postgres 17 (Docker Compose, porta `54322`)                                    | existe    |
| ORM             | Drizzle ORM + drizzle-kit, migrations em `/migrations`                         | existe    |
| Observabilidade | NestJS Observe (`@nestjs/observe`), opcional via `.env`                        | existe    |
| Testes          | Vitest (unitário e e2e), Supertest                                             | existe    |
| Lint / format   | oxlint (`--type-aware`), Prettier                                              | existe    |
| Frontend        | React + Vite + TypeScript                                                      | planejado |
| UI              | Tailwind CSS + shadcn/ui (ver [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md))            | planejado |
| Agentes (LLM)   | A definir — candidato: `@nestjs/ai` (ver [BUSINESS.md](BUSINESS.md#em-aberto)) | planejado |

## apps/api (NestJS)

```
apps/api/src/
├── main.ts                      # bootstrap, escuta em PORT (8080 no .env.example)
├── app.module.ts                # módulo raiz: Observe + Database + módulos de domínio
├── shared/
│   └── database/
│       ├── database.module.ts   # módulo global: Pool pg + instância Drizzle (tokens DATABASE / DATABASE_POOL)
│       └── schema.ts            # schema Drizzle (fonte das migrations)
└── modules/                     # (planejado) um módulo por contexto de domínio
    ├── agents/                  # CRUD de agentes e versões
    ├── runs/                    # execução e histórico de execuções
    └── evaluations/             # casos de teste e verificações
```

Princípios:

- **Um módulo NestJS por contexto de domínio** (`agents`, `runs`, `evaluations`), cada um com controller → service → acesso a dados. Controllers só tratam HTTP (validação, status, DTOs); a regra de negócio fica no service.
- **`shared/`** guarda infraestrutura transversal (banco, config, integração com LLM). Módulos de domínio não importam uns dos outros por caminho interno; dependem do que o outro módulo exporta.
- **Banco**: injete `DATABASE` (`NodePgDatabase<typeof schema>`) via `@Inject(DATABASE)`. O schema fica em `shared/database/schema.ts` (ou é dividido por módulo e reexportado ali).
- **Execução de agentes** fica atrás de uma interface própria (ex.: `AgentRunner`) para que provedor de LLM e ferramentas possam ser trocados e simulados nos testes.
- **Segredos** (chaves de LLM e de ferramentas) vêm de variáveis de ambiente / armazenamento cifrado e nunca são devolvidos pela API.

### API HTTP

- REST com JSON, recursos no plural: `/agents`, `/agents/:id/versions`, `/runs`, `/runs/:id`, `/evaluations`.
- Execuções longas expõem o andamento por **Server-Sent Events** (`GET /runs/:id/events`) ou retorno em streaming (o Nest aceita `ReadableStream`/async generator no handler).
- Erros seguem o formato padrão de exceção do Nest (`statusCode`, `message`, `error`).
- Validação de entrada com Standard Schema (Zod) via `StandardSchemaValidationPipe`.
- Documentação OpenAPI via `@nestjs/swagger` quando os primeiros endpoints de domínio existirem.

## apps/web (React + Vite) — planejado

```
apps/web/src/
├── main.tsx                 # bootstrap React
├── app/                     # rotas, providers, layout
├── features/                # um diretório por contexto: agents/, runs/, evaluations/
│   └── agents/
│       ├── components/
│       ├── api.ts           # chamadas HTTP do contexto
│       └── hooks.ts
├── components/ui/           # componentes shadcn/ui
└── lib/                     # cliente HTTP, utilitários
```

- SPA servida pelo Vite; em desenvolvimento usa o proxy do Vite (`/api` → `http://localhost:8080`) para evitar CORS.
- A URL da API vem de `VITE_API_URL`. Nenhum segredo vai para variáveis `VITE_*` (elas entram no bundle).
- Estado do servidor (listas, detalhes, execuções) via biblioteca de data fetching com cache (ex.: TanStack Query); estado local de UI com React.
- **Não** é Next.js: as skills `next-best-practices` não se aplicam; use `vercel-react-best-practices` nas partes de React.

## packages/

Vazio por enquanto. Candidatos quando houver necessidade real nas duas apps:

- `packages/contracts` — tipos/schemas (Zod) dos DTOs compartilhados entre API e web.
- `packages/tsconfig` — configurações TypeScript base.

Só crie um pacote compartilhado quando o código for de fato usado pelas duas apps.

## Infraestrutura local

| Serviço  | Como sobe             | Endereço                                                  |
| -------- | --------------------- | --------------------------------------------------------- |
| Postgres | `bun run infra:up`    | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| API      | `bun run dev:api`     | `http://localhost:8080`                                   |
| Web      | `bun run dev` (turbo) | `http://localhost:5173` (padrão do Vite)                  |

## Variáveis de ambiente

Definidas em `.env` (copiar de `.env.example`). Nunca commite `.env`.

| Variável             | App | Uso                                     |
| -------------------- | --- | --------------------------------------- |
| `NODE_ENV`           | api | ambiente                                |
| `PORT`               | api | porta HTTP (8080)                       |
| `DATABASE_URL`       | api | conexão Postgres                        |
| `DATABASE_POOL_MAX`  | api | tamanho do pool                         |
| `OBSERVE_APP_KEY`    | api | NestJS Observe (vazio = sem telemetria) |
| `OBSERVE_APP_SECRET` | api | NestJS Observe                          |
| `VITE_API_URL`       | web | URL base da API (planejado)             |

Variáveis de provedores de LLM serão adicionadas quando o provedor for definido.
