# Design System

> A `apps/web` ainda não existe. Este documento define o padrão que ela deve seguir; atualize-o quando os componentes forem instalados.

## Base

- **Tailwind CSS** para estilo, com tokens via variáveis CSS (tema claro e escuro).
- **shadcn/ui** para componentes (código copiado para `apps/web/src/components/ui/`). Carregue a skill `shadcn` antes de adicionar ou alterar componentes.
- **Ícones**: `lucide-react` (padrão do shadcn).
- Tom visual: ferramenta interna, densa e legível — prioriza tabelas, status claros e leitura de logs, não marketing.

## Componentes previstos

| Necessidade                                    | Componente shadcn/ui                                     |
| ---------------------------------------------- | -------------------------------------------------------- |
| Ações                                          | `Button`, `DropdownMenu`                                 |
| Formulário de agente                           | `Form`, `Input`, `Textarea`, `Select`, `Switch`, `Label` |
| Listas de agentes / execuções                  | `Table`, `Badge`, `Pagination`                           |
| Detalhe de agente (config, versões, execuções) | `Tabs`, `Card`, `Separator`                              |
| Confirmações (arquivar, excluir)               | `AlertDialog`                                            |
| Edição rápida / execução                       | `Dialog`, `Sheet`                                        |
| Feedback                                       | `Sonner` (toast), `Alert`, `Skeleton`                    |
| Logs e saída da execução                       | `ScrollArea` + bloco monoespaçado                        |
| Navegação                                      | `Sidebar`, `Breadcrumb`                                  |

Liste aqui, com o caminho, cada componente efetivamente instalado.

## Status

Use sempre o mesmo mapeamento de cor/variante de `Badge`:

| Status de execução | Variante                               |
| ------------------ | -------------------------------------- |
| `queued`           | neutro (`secondary`)                   |
| `running`          | informativo (azul) + indicador animado |
| `succeeded`        | sucesso (verde)                        |
| `failed`           | erro (`destructive`)                   |
| `cancelled`        | neutro (`outline`)                     |

Agente `active` → sucesso; `archived` → `outline`.

## Regras

- Todo dado assíncrono tem estado de carregamento (`Skeleton`), vazio (mensagem + ação) e erro (`Alert` com tentar novamente).
- Ações destrutivas pedem confirmação (`AlertDialog`).
- Segredos nunca são exibidos; campos de chave mostram apenas se estão configurados.
- Acessibilidade: rótulos em todos os campos, foco visível, contraste AA, navegação por teclado. Revise com a skill `web-design-guidelines`.
- Textos da interface em português.
