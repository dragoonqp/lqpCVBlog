---
name: independent-project-experience
description: 项目经历独立保存，兼容历史简历和旧版编辑客户端。
alwaysApply: false
---

# ADR 0002 · 独立项目经历

2026-12-22 · 已接受，CR-0003-01 A。项目可跨工作或没有雇主，独立列表支持排序、编辑和删除。用 resume_projects 单行 JSON 数组与其他栏目事务提交，沿用简历版本号。兼容缺表、缺行和旧客户端。显式空数组表示清空。迁移带上项目并检查目标为空。旧版本回滚保留表，避免丢失项目。
