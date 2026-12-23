---
name: deepseek-resume
description: DeepSeek 专用的简历分类协议和密钥隔离。
alwaysApply: false
---

# ADR 0004 · 仅使用 DeepSeek

2026-12-23 用户批准 CR-0003-05 A。取代 ADR 0003 的服务商及请求协议，沿用其余边界。目标是复用已有 DeepSeek Token，避免双供应商误配置，不在失败时切换服务商。

服务端读取 DEEPSEEK_API_KEY，向固定的 DeepSeek Chat Completions 地址请求 JSON。默认 deepseek-flash，允许 DEEPSEEK_RESUME_MODEL 覆盖。禁止重定向，关闭思考和流式输出。JSON 模式不能保证字段有效，检查 finish_reason、非空内容和每条映射后才回填。前端显示接收方与片段，由管理员按次确认。外部调用存在费用、时延与信息披露风险。

无需迁移数据库。移除密钥并重启即可停止调用，回滚代码时不得把同一密钥配置给其他服务商。
