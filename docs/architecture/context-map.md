---
name: context-map
description: Bounded contexts e relações. Puxe ao modelar ou cruzar contextos.
alwaysApply: false
---

# Context Map

> Visão DDD estratégica: os bounded contexts do sistema e como se relacionam.
> Atualize quando uma feature cria/move fronteiras. Combine com diagramas C4 se útil.

## Bounded Contexts
| Contexto   | Subdomínio (core/supporting/generic) | Responsabilidade        | Dono |
|------------|--------------------------------------|-------------------------|------|
| <Contexto> | core                                 | <o que ele decide>      | <time>|

## Relações entre contextos
> Padrões de integração DDD: Customer/Supplier, Conformist, Anti-Corruption Layer (ACL),
> Shared Kernel, Open Host Service, Published Language.

```
[Contexto A] ──(ACL)──► [Contexto B]
     │
     └──(Customer/Supplier)──► [Contexto C]
```

| Upstream   | Downstream | Padrão              | Por quê |
|------------|------------|---------------------|---------|
| <A>        | <B>        | Anti-Corruption Layer | <protege o modelo de B> |

## Diagramas
Os diagramas de arquitetura de alto nível (contexto C4, containers, mapa de contextos) ficam em
[`diagrams.md`](./diagrams.md) — gere/atualize com a skill `/diagramar`.
## CR-0003-01

简历管理负责工作经历和独立项目经历的解析、编辑与保存。公开简历按保存顺序展示。项目技术栈不写入技能库。

## CR-0003-05

简历管理 → 同源管理员 API → DeepSeek。仅在预览确认后发送筛选过的经历片段。服务端与浏览器共同校验分类编号，模型不接触数据库或保存接口。

CR-0003-06 B 将双语配对与文档分类分开确认。两种语言各自保存，匹配建议停留在当前管理页。
