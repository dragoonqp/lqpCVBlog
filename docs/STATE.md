---
name: STATE
description: Memória de trabalho volátil — onde paramos, próximo passo, bloqueios.
alwaysApply: true
---

# STATE — Memória viva do projeto

> Memória de trabalho **entre sessões** (humanos e agentes). É **volátil**: atualizada o tempo
> todo. Diferente do **ADR** (decisão durável e imutável). Decisão estrutural → ADR; estado do
> trabalho → aqui. Atualize ao **pausar/encerrar**; leia ao **retomar**. Use a skill `/handoff`.

**Última atualização:** 2026-12-03 por Codex

## Em andamento / próximo passo
> O que está aberto agora e a **próxima ação concreta** (não "continuar a feature" — diga o passo).
- Feature ativa: nenhuma.
- Concluído: `specs/0002-preserve-pdf-paste-linebreaks/` — textareas do gerenciador preservam
  whitespace e separam itens numerados fundidos pelo PDF.
- Próximo passo: executar o deploy do projeto para publicar o vídeo atualizado e a correção de
  colagem.

## Decisões recentes
> Resumo cronológico. Se for difícil de reverter, vire um ADR e linke aqui.
- 2026-12-03: vídeo de apresentação publicado como arquivo estático em `public/`, mantendo a
  rota pública exata `/selfIntroduction.mp4`.
- 2026-12-03: colagem de PDF normaliza quebras estruturais e números de lista sem reconstruir
  quebras visuais ausentes do texto original.

## Bloqueios
- [ ] Nenhum bloqueio conhecido.

## Ideias adiadas / backlog técnico
- Incorporar o vídeo na página como player → quando houver requisito visual para isso.

## Todos soltos
- Nenhuma.
