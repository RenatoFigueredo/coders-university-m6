# Segurança de dependências

Registro das decisões tomadas pela política de `.agents/skills/check-security-dependencys/references/fix-policy.md`. Todo `overrides` no `package.json` raiz precisa de uma linha aqui; remova a linha (e o override) quando o pacote pai publicar versão corrigida.

## Overrides ativos

| Pacote      | Versão forçada | Vulnerável | Advisories (maior severidade)                                                                              | Caminho                                                | Por que override                                                                 | Verificação                                                              |
| ----------- | -------------- | ---------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `undici`    | `6.29.2`       | `6.20.1`   | 7 high (ex.: [GHSA-2m5v-pch6-74hx](https://github.com/advisories/GHSA-2m5v-pch6-74hx)), 10 moderate, 4 low | `api > @nestjs/mau > undici`                           | `@nestjs/mau@0.2.9` (última) fixa `6.20.1`. Mesmo major, só patches.             | gates verdes; única versão de `undici` na árvore                         |
| `tmp`       | `0.2.7`        | `0.0.33`   | 1 high ([GHSA-ph9p-34f9-6g65](https://github.com/advisories/GHSA-ph9p-34f9-6g65)), 1 low                   | `api > @nestjs/mau > inquirer > external-editor > tmp` | `external-editor@3.1.0` pede `^0.0.33`. Usa só `tmpNameSync`, presente na 0.2.x. | `tmpNameSync`/`fileSync` testados na 0.2.7; gates verdes                 |
| `minimatch` | `11.0.10`      | `11.0.9`   | 1 low ([GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w))                           | `api > @nestjs/cli > minimatch`                        | `@nestjs/cli@12.0.15` fixa `11.0.9`. Patch.                                      | `nest build` (gate `build`) verde; única versão de `minimatch` na árvore |

Todos são dependências de desenvolvimento do `apps/api`; nenhum entra no bundle de produção.

## Riscos aceitos (não corrigidos)

| Pacote    | Versão    | Advisory                                                                 | Severidade | Caminho                                                 | Razão                                                                                                                                                                                                                                                              |
| --------- | --------- | ------------------------------------------------------------------------ | ---------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `esbuild` | `0.18.20` | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) | moderate   | `api > drizzle-kit > @esbuild-kit/esm-loader > esbuild` | Override global quebraria `vite` (pede `^0.27 \|\| ^0.28`) e o próprio `drizzle-kit` (`^0.25`). A falha é no dev server do esbuild, que o `@esbuild-kit` não sobe (só transpila o `drizzle.config.ts`). Reavaliar quando o `drizzle-kit` remover o `@esbuild-kit`. |

Última auditoria: 2026-12-05 — `bun audit`: 25 (8 high, 11 moderate, 6 low) → 1 moderate.
