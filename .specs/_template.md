# [NNN] Nome da feature

| Campo     | Valor                                        |
| --------- | -------------------------------------------- |
| Status    | `draft` \| `refined` \| `approved` \| `done` |
| Criada em | AAAA-MM-DD                                   |
| Apps      | `api` \| `web` \| `api, web`                 |
| Plano     | `.plans/NNN-nome-da-feature-plan.md`         |

## Objetivo

O que será feito e por quê. Qual problema resolve e para quem (ver perfis em `.docs/BUSINESS.md`).

## Contexto

O que já existe no código e se relaciona com a feature (módulos, rotas, telas, tabelas). Use os termos do glossário de `.docs/BUSINESS.md`.

## Escopo

### Dentro

- ...

### Fora

- ...

## Requisitos funcionais

- **RF1** — ...
- **RF2** — ...

## Requisitos não-funcionais

- **RNF1** — ... (performance, segurança, acessibilidade, observabilidade)

## Impacto técnico

| Área                  | Mudança                                         |
| --------------------- | ----------------------------------------------- |
| API (`apps/api`)      | Módulos, endpoints (método + rota), DTOs        |
| Web (`apps/web`)      | Telas, componentes, rotas                       |
| Banco                 | Tabelas/colunas/índices e migration             |
| Integrações           | Provedor de LLM, ferramentas, serviços externos |
| Variáveis de ambiente | Novas variáveis (atualizar `.env.example`)      |

## Critérios de aceite

- [ ] **CA1** — Dado ..., quando ..., então ...
- [ ] **CA2** — ...
- [ ] Gates de `.docs/QA.md` passam

## Riscos e trade-offs

- ...

## Dependências

- Specs: ...
- Bibliotecas: ...

## Pendências

- Pontos ainda em aberto (remova a seção quando a spec estiver `refined`).
