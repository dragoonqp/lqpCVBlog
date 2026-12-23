---
name: STATE
description: Memória de trabalho volátil — onde paramos, próximo passo, bloqueios.
alwaysApply: true
---

# STATE — Memória viva do projeto

> Memória de trabalho **entre sessões** (humanos e agentes). É **volátil**: atualizada o tempo
> todo. Diferente do **ADR** (decisão durável e imutável). Decisão estrutural → ADR; estado do
> trabalho → aqui. Atualize ao **pausar/encerrar**; leia ao **retomar**. Use a skill `/handoff`.

**Última atualização:** 2026-12-23 por Codex

## Em andamento / próximo passo
> O que está aberto agora e a **próxima ação concreta** (não "continuar a feature" — diga o passo).
- 0003：[简历整栏替换](../specs/0003-resume-import/spec.md) 已实现并完成本地功能验证。[任务和证据](../specs/0003-resume-import/tasks.md) 记录未通过的仓库级检查。
- Concluído: `specs/0002-preserve-pdf-paste-linebreaks/` — textareas do gerenciador preservam
  whitespace e separam itens numerados fundidos pelo PDF.
- CR-0003-01（2026-12-22）用户已选 A。原始、上次确认的方案均自动合并技能和语言。现按独立项目、工作经历、联系方式仅补空缺执行，技能和工作语言仅手动。已完成项目存储、解析、管理与中英文公开展示，见 [ADR 0002](architecture/adr/0002-project-experience.md)。下一步处理仓库原有检查问题，再按发布安排部署。未修改线上数据。

- CR-0003-02（2026-12-23，已选 A）：用户反馈项目未导入，随后明确将工作和项目经历从增量合并改为文件整栏替换。原版无独立项目栏，最近版 CR-0003-01 A 合并两栏。继续保留技能和工作语言手动维护、联系方式仅补空缺和保存后发布。
- 只读核验发现本地项目为 0，新增工作记录职位以 Project 1: 开头。用脱敏样例复现了编号项目在工作栏目下被当作职位或描述、独立栏目下多个项目合为一条。已修复编号项目分段，工作和项目须同时通过完整性检查后才替换草稿。三格式及导入、撤销、保存、重新读取回归通过。未取得用户原件，下一步以实际文件复核导入明细和排版。未修改本地简历或部署。

- 2026-12-23 已批准 CR-0003-03/04 合并 A。截图样例曾由两条误拆为四条，Technology Stack 未归类。AC-11 至 AC-13 和 ADR 0003 已记录，本地修复和按次确认的分类已通过构建及浏览器验收，原供应商决定由 ADR 0004 取代。无真实技术栈原文，未调用真实模型。

- 2026-12-23 CR-0003-05 A 已批准。AC-12 至 AC-14、任务 11/12 和 ADR 0004 已更新。服务端仅使用 DeepSeek，默认 deepseek-flash。已创建 Git 忽略的 .env.local 空密钥模板。46 项测试、类型、生产构建、HTTP、模拟模型、浏览器三格式回归与 SDD 三项通过。详见任务 8 至 12。未使用真实密钥或发送简历，未部署。下一步由管理员配置 DEEPSEEK_API_KEY 后以实际文件验证，发布时在 Vercel 单独配置。

## Decisões recentes
> Resumo cronológico. Se for difícil de reverter, vire um ADR e linke aqui.
- 2026-12-22：原决定（导入范围已被 CR-0003-01 A 取代）：浏览器本地解析 PDF、DOC、DOCX，经历、技能、工作语言增量合并，联系方式只填空，管理员核对保存后才更新公开页。未引入新接口、数据库结构或外部服务。
- 2026-12-03: vídeo de apresentação publicado como arquivo estático em `public/`, mantendo a
  rota pública exata `/selfIntroduction.mp4`.
- 2026-12-03: colagem de PDF normaliza quebras estruturais e números de lista sem reconstruir
  quebras visuais ausentes do texto original.

## Bloqueios
- [x] CR-0003-05 已选择 A，仅 DeepSeek。
- [x] CR-0003-03 / CR-0003-04：用户已选择合并 A。
- [ ] 仓库级 lint 仍报基线已有的 166 项。生产依赖审计与基线一致，仍有 23 个受影响包。本次导入模块 lint、46 个测试、类型、构建、浏览器、HTTP 和 SDD 三项通过。

## Ideias adiadas / backlog técnico
- Incorporar o vídeo na página como player → quando houver requisito visual para isso.

## Todos soltos
- Nenhuma.
