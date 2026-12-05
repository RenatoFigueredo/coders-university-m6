# Template de relatório — Check Security Dependencies

Salvo em `.security-deps/{run-id}/security-audit.md`.

```markdown
# Relatório de segurança — dependências

- Run: `.security-deps/{run-id}/`
- Gerado em: {data}
- Bun: {versão}
- Working tree: {limpo|sujo}

## Resumo

- Total de vulnerabilidades (advisories): {N} em {P} pacotes
- Por severidade: critical {x}, high {x}, moderate {x}, low {x}
- Workspaces afetados: {lista}

## Achados e correções

| Lib | Severidade | Advisory | Caminho | Versão anterior | Versão corrigida | Fix | Status |
| --- | ---------- | -------- | ------- | --------------- | ---------------- | --- | ------ |
| lib-a | critical | GHSA-xxx | workspace:api > lib-a | 1.2.3 | 1.2.4 | bump exato | aplicado |
| lib-b | high | GHSA-yyy | workspace:api > pai > lib-b | 2.4.0 | 2.4.1 | bun audit fix | aplicado |

## Não corrigidos

- {lib} — {razão} (sem fix upstream / bloqueado pelo range de {dependente} / decisão pendente).

## QA gates

| Gate | Status | Observação |
| ---- | ------ | ---------- |
| format:check | pass/fail | ... |
| lint | pass/fail | ... |
| check-types | pass/fail | ... |
| test | pass/fail | ... |
| build | pass/fail | ... |

## Validação funcional

- Workspaces com testes/build após a correção: {lista}
- Subida de ambiente: {feito|deferred|bloqueado}

## Próximos passos

- {ações pendentes}
```

Campos obrigatórios: resumo, achados com versão anterior → corrigida, gates com
status real, validação funcional, próximos passos. Não omitir.
