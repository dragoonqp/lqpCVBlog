---
name: preserve-pdf-paste-linebreaks-tasks
description: Plano executável para normalização de texto colado de PDF.
alwaysApply: false
---

# Tasks — Preservar quebras de linha ao colar PDF

## Plano

| #   | Task                                                     | Cobre AC               | Depende de | Gate (comando)                            | Status |
| --- | -------------------------------------------------------- | ---------------------- | ---------- | ----------------------------------------- | ------ |
| 1   | Criar normalização pura para quebras e listas numeradas  | AC-1, AC-2, AC-3, AC-4 | —          | `node --test tests/paste-format.test.cjs` | done   |
| 2   | Aplicar a colagem normalizada aos três campos multilinha | AC-1, AC-2, AC-3       | 1          | `node --test tests/paste-format.test.cjs` | done   |
| 3   | Atualizar a documentação viva e validar a esteira        | AC-1, AC-2, AC-3, AC-4 | 1, 2       | `node scripts/audit-esteira.mjs .`        | done   |

## Plano de teste

- Unidade: normalização, preservação de Espaços/Tabs/listas e inserção em seleção.
- Integração: os três textareas do gerenciador usam o mesmo tratamento de colagem.
- Aceite: cada `AC-N` tem uma referência explícita no teste executável.

## Divergências (SPEC_DEVIATION)

- [ ] Nenhuma divergência pendente.

## Checklist de Definition of Done

- [x] Todos os AC verdes pelo gate executável
- [x] Nenhum `SPEC_DEVIATION` pendente
- [x] Nenhum ADR necessário para esta mudança local
- [x] Glossário / context-map não alterados
- [x] Spec reflete o comportamento construído
- [x] `docs/STATE.md` atualizado
