# Negócio

## Visão

Uma plataforma interna para **gerenciar nossos agentes de IA customizados e privados** em um só lugar: criar, configurar, executar, versionar e verificar cada agente, com histórico do que ele fez e de quanto custou.

Hoje os agentes vivem espalhados (prompts em arquivos, scripts soltos, configurações copiadas entre projetos). A plataforma centraliza a definição de cada agente e torna suas execuções observáveis e reproduzíveis.

## Público

| Perfil                | Necessidade                                                                   |
| --------------------- | ----------------------------------------------------------------------------- |
| Quem cria agentes     | Definir instruções, modelo e ferramentas; iterar com segurança (versões)      |
| Quem usa agentes      | Executar um agente com uma entrada e acompanhar o resultado                   |
| Quem mantém a solução | Verificar se os agentes continuam funcionando, ver falhas, custo e desempenho |

A plataforma é **privada**: uso interno, sem cadastro público.

## Capacidades

As quatro capacidades centrais do produto:

1. **Criar** — cadastrar um agente com nome, descrição, instruções (system prompt), modelo, parâmetros e ferramentas.
2. **Executar** — rodar um agente com uma entrada e obter a saída, acompanhando o andamento (status, logs, tokens, duração).
3. **Atualizar** — editar a configuração de um agente; cada alteração publicada gera uma nova versão, e as versões anteriores continuam consultáveis.
4. **Verificar** — consultar o histórico de execuções e rodar verificações (casos de teste com entrada e resultado esperado) para saber se o agente se comporta como deveria.

## Glossário (linguagem ubíqua)

Use estes termos no código, na API, na interface e nas specs. O modelo de dados detalhado é decidido em cada spec; aqui fica o significado.

| Termo         | Código (en)    | Significado                                                                                               |
| ------------- | -------------- | --------------------------------------------------------------------------------------------------------- |
| Agente        | `Agent`        | Um agente customizado: identidade (nome, slug, descrição) e status (ativo/arquivado).                     |
| Versão        | `AgentVersion` | Configuração imutável de um agente: instruções, modelo, parâmetros e ferramentas. Toda execução usa uma.  |
| Ferramenta    | `Tool`         | Capacidade que o agente pode chamar durante a execução (ex.: busca HTTP, consulta a banco, servidor MCP). |
| Execução      | `Run`          | Uma chamada do agente com uma entrada. Tem status, saída, erro, tokens, custo estimado e duração.         |
| Passo         | `RunStep`      | Evento dentro de uma execução: mensagem do modelo, chamada de ferramenta, resultado de ferramenta, erro.  |
| Caso de teste | `TestCase`     | Entrada + critério de sucesso usado para verificar uma versão do agente.                                  |
| Verificação   | `Evaluation`   | Rodada de casos de teste contra uma versão, com o resultado de cada caso (passou/falhou).                 |

### Status de uma execução

`queued` → `running` → `succeeded` | `failed` | `cancelled`

## Regras de negócio

- Uma versão publicada **não é editada**: alterar um agente cria uma nova versão.
- Toda execução registra **qual versão** do agente foi usada, para que o resultado seja reproduzível.
- Um agente arquivado não pode ser executado, mas seu histórico continua acessível.
- Segredos usados por agentes (chaves de provedores de LLM, tokens de ferramentas) **nunca** aparecem na interface, em logs ou na resposta da API.

## Fora do escopo (por enquanto)

- Marketplace ou compartilhamento público de agentes.
- Multi-tenant / múltiplas organizações.
- Cobrança.

## Em aberto

Decisões que ainda serão tomadas em specs (registre aqui quando forem resolvidas):

- Provedor(es) de LLM suportados e como a chave de cada um é configurada.
- Autenticação de quem acessa a plataforma (usuário único, login próprio, SSO).
- Execução síncrona (resposta na mesma requisição) ou assíncrona (fila + acompanhamento por streaming/polling).
- Formato dos critérios de sucesso de um caso de teste (comparação exata, regex, avaliação por LLM).
