# Regras de trabalho

Regras para qualquer agente de código (ou pessoa) que altere este repositório.

## Antes de mudar

- Leia o contexto: [AGENTS.md](AGENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md), [BUSINESS.md](BUSINESS.md), [DEVELOPMENT.md](DEVELOPMENT.md).
- Features passam por spec (`.specs/`) e plano aprovado (`.plans/`) antes do código.
- Não invente regra de negócio: o que estiver em "Em aberto" no [BUSINESS.md](BUSINESS.md#em-aberto) é perguntado, não presumido.

## Durante

- Uma mudança lógica por vez; não misture refatoração com feature.
- Mudança de schema vem com a migration gerada.
- Não toque em `.env`, segredos ou chaves; não escreva as chaves do NestJS Observe.
- Não desative lint, tipos ou testes para "passar".
- Decisões não previstas na spec são registradas no plano.

## Depois

- Rode todos os gates de [QA.md](QA.md). Tarefa com gate vermelho não está concluída.
- Se a mudança altera stack, estrutura, domínio ou convenções, atualize o documento correspondente em `.docs/`.

## Entrega

Ao finalizar uma implementação, apresente:

| Item               | Conteúdo                              |
| ------------------ | ------------------------------------- |
| Resumo             | O que foi implementado                |
| Decisões           | Racional técnico das escolhas         |
| Arquivos alterados | Lista de arquivos criados/modificados |
| Verificação        | Resultado de cada comando de QA       |
| Próximos passos    | O que falta ou pode ser melhorado     |

Seja fiel ao resultado: se algo falhou ou foi pulado, diga.
