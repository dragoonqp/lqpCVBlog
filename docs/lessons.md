---
name: lessons
description: Aprendizados transversais e gotchas descobertos durante o trabalho — quirks de lib, armadilhas de setup, suposições que se provaram erradas. Área de staging volátil que se auto-poda (o que estabiliza vira ADR/glossary/CLAUDE.md/TESTING e sai daqui). Puxe quando for mexer numa área com histórico de armadilha, ou antes de tomar uma decisão que já esbarrou num gotcha registrado.
alwaysApply: false
---

# LESSONS — Aprendizados & gotchas

> **Área de staging, não cemitério.** Registra o que se aprende na marra: quirks de biblioteca,
> armadilhas de ambiente, suposições que quebraram. É **volátil** — diferente do **ADR** (decisão
> durável) e do **STATE** (o que estamos fazendo agora). A lição que **estabiliza** é **promovida**
> e **removida** daqui (ver poda abaixo). Se este arquivo cresce sem parar, a poda não está rolando.

## Como usar
- **Captura inline (na hora):** ao corrigir um erro não-óbvio, quebrar uma suposição ou descobrir
  um gotcha, adicione **1 linha aqui na hora** — não espere o handoff (o detalhe some).
- **Consolidação (no `/handoff`):** ao pausar, revise as lições da sessão: alguma duplicada?
  alguma já estabilizou → **promova e remova**.

### Poda — para onde a lição vai quando amadurece
| A lição virou… | Vai para | Sai daqui |
|---|---|---|
| Decisão difícil de reverter | ADR (`docs/architecture/adr/`) | ✅ |
| Termo/conceito de negócio | `docs/glossary.md` | ✅ |
| Convenção de código/agente | `CLAUDE.md` | ✅ |
| Padrão de teste/quality gate | `docs/engineering/TESTING.md` | ✅ |
| Gotcha que ainda não estabilizou | **fica aqui** | — |

## Aprendizados ativos
> Formato: `- <YYYY-MM-DD> · <área/arquivo> · o gotcha em 1 linha · como evitar/mitigar`.
> Mantenha acionável e curto. Se não é acionável, não é uma lição — é desabafo.

- <YYYY-MM-DD> · <área> · <o que mordeu> · <como não morder de novo>

## Promovidas (histórico curto)
> Rastro de para onde foram as lições podadas — só o link, sem reexplicar. Poda este histórico também.
- <YYYY-MM-DD: "<lição>" → [ADR-NNNN](architecture/adr/NNNN-*.md) / glossary / CLAUDE.md>

- 2026-12-22 · Next 14 会对作为静态资源输出的 PDF.js worker 再次压缩，导致 import.meta 构建报错。使用 Webpack 的模块 Worker 入口。

- 2026-12-22 · 使用 STSong-Light 等 CID 字体且未嵌入字符映射的中文 PDF 需要本地 cmap 支持。用文字可选的 CID 样本和纯图片样本分别回归。
- 2026-12-23 · 编号项目可能直接嵌在工作经历下。先分离 Project 1: 等标题，再寻找公司和职位，避免把城市和项目名当作雇主、岗位。
- 2026-12-23 · CR-0003-07 A 取代仅用编号标题作描述的规则。编号在独立开发栏目和每段工作内都会重新开始。先判断栏目，再保留任职内完整原文或提取独立项目字段，避免把 Key Highlights 和续页标题并入技术栈。
- 2026-12-23 · 单语言导入的撤销应同时恢复编辑语言和草稿。中英两套列表可以独立排序，配对序号只在当前核对中有效。
- 2026-12-23 · 检查 Tech Stack 需同时比对原文、每项标签和所属经历。在分词时保护 C++、版本后缀及限定语，遇到完整叙述句要结束技术栈续行。
- 2026-12-23 · 中文简历的「个人开发项目」是独立栏目，「项目经历亮点」是成果字段。在共享分段处区分两者，再按括号内日期切分标题和尾注，避免本地与 AI 同时漏项。
