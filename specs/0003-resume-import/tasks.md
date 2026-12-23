---
name: resume-import-tasks
description: 管理页导入任务与验收证据。
alwaysApply: false
---

# Tasks — 简历整栏替换

| # | Task | Cobre AC | Depende de | Gate (comando) | Status |
|---|---|---|---|---|---|
| 1 | 本地文件检测与三种文字提取 | AC-1, AC-6 | — | 三格式浏览器测试 + npm test | done |
| 2 | CR-0003-01 A，替换列表导入，分开项目和任职记录 | AC-2, AC-3, AC-4, AC-6, AC-7 | 1 | npm test | done |
| 3 | 项目后台、草稿、公开页 | AC-1, AC-3, AC-5, AC-6, AC-7, AC-8 | 2,5 | npm run build + 浏览器回归 | done |
| 4 | 回归、文档及交接 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9 | 3 | npm test、lint、tsc、test-http、SDD 三项 | blocked (lint) |
| 5 | 新增项目表、校验、迁移及旧客户端保护 | AC-5, AC-8, AC-9 | — | npm test | done |
| 6 | CR-0003-02 A，编号项目与任职分段，完整校验后替换 | AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-10 | 1,2 | npm test | done |
| 7 | 替换前后数量、诊断、撤销和发布 | AC-1, AC-5, AC-6, AC-8, AC-9, AC-10 | 6 | 构建、浏览器、HTTP、SDD、静态检查 | blocked (基线 lint) |
| 8 | CR-0003-03 A，修正日期说明和技术栈 | AC-7, AC-10, AC-11 | 6 | npm test + 文件回归 | done |
| 9 | CR-0003-04 A，片段预览、分类、验证和降级 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-11, AC-12, AC-13 | 8 | npm test + 模拟模型 + HTTP | done |
| 10 | 文档、构建、回归和交接 | AC-8, AC-9, AC-11, AC-12, AC-13 | 9 | lint、tsc、build、浏览器、SDD | blocked (基线 lint) |
| 11 | CR-0003-05 A，替换任务 9 的供应商，更新确认页和环境变量 | AC-12, AC-13, AC-14 | 9 | npm test + DeepSeek 模拟 HTTP | done |
| 12 | 更新任务 10 验收，浏览器、缺密钥和回退测试与部署说明 | AC-5, AC-6, AC-11, AC-12, AC-13, AC-14 | 11 | build、tsc、lint、test-http、浏览器、SDD | blocked (基线 lint) |
| 13 | CR-0003-06 B，独立记录、旧版回填和存储 | AC-8, AC-9, AC-16 | 5 | npm test + SQLite 与 libSQL | done |
| 14 | 分语言导入、编辑与公开页 | AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-10, AC-11, AC-12, AC-15, AC-16 | 13 | npm test + 浏览器 | done |
| 15 | 预览确认、双语配对、未匹配和校验 | AC-13, AC-14, AC-17 | 14 | 模拟上游 + 浏览器 | done |
| 16 | 文档、回归与交接 | AC-15, AC-16, AC-17 | 15 | build、tsc、lint、HTTP、SDD | blocked (基线 lint) |
| 17 | CR-0003-07 A，原始栏目与工作内项目，保留序号和续页完整性 | AC-2, AC-5, AC-6, AC-7, AC-10, AC-11, AC-18 | 14 | npm test + 实际 PDF 本地解析 | done |
| 18 | 独立项目字段、AI 约束及替换范围提示 | AC-4, AC-12, AC-13, AC-15, AC-18, AC-19 | 17 | npm test + 模拟分类 + Chrome | done |
| 19 | 两份 PDF 逐段核对、发布回归及文档 | AC-1, AC-5, AC-16, AC-17, AC-18, AC-19 | 18 | build、tsc、lint、HTTP、SDD | blocked (基线 lint) |
| 20 | CR-0003-08 A 按任职和独立项目提取、去重及显示技术标签 | AC-2, AC-3, AC-7, AC-8, AC-11, AC-12, AC-15, AC-18, AC-19, AC-20 | 18 | tests/tech-tags.test.mjs，npm test | done |
| 21 | 两份 PDF、模拟分类、编辑与发布核对，更新操作说明 | AC-16, AC-18, AC-19, AC-20 | 20 | build、tsc、lint、HTTP、SDD | blocked (基线 lint) |
| 22 | CR-0003-09 A，中文个人开发栏目、标题时间、说明、职责、标签和成果边界 | AC-7, AC-10, AC-11, AC-12, AC-15, AC-18, AC-19, AC-20, AC-21 | 20 | tests/personal-projects.test.mjs，npm test | done |
| 23 | 中文及两份英文原件、模拟分类、保存和公开页回归 | AC-5, AC-16, AC-21 | 22 | build、tsc、lint、HTTP、SDD | blocked (基线 lint) |

## Plano de teste

使用合成简历和临时数据库。覆盖历史数据替换、编号项目、缺一栏或部分损坏、日期、冲突、异常、撤销和重新读取。覆盖率用 node --experimental-test-coverage 记录，仓库未设置最低阈值。

## 2026-12-23 CR-0003-09 A 验收

- AC-21，任务 22：基线 d93bda5 在中文 PDF 识别出 4 段工作、0 项个人项目，AI 预处理同样无项目片段。lib/resume-import.mjs 共用分段识别个人开发栏目、带括号的日期和后续说明，分离技术栈和亮点。tests/personal-projects.test.mjs 先复现再验证本地与模拟分类、标题别名、空栏目与无名项目拒绝、重导幂等及语言隔离。操作说明见 README-admin.md。
- 任务 23：Chrome 通过项目的 PDF 读取器实测中文原件，4 个独立项目和 4 段任职。剔除字段标记、日期括号及版面空白后，逐项比对个人项目内容与原文一致，122 个片段模拟分类与本地相同。临时 SQLite 验证保存前不写入、撤销、保存、公开页、375px、英文及技能和工作语言不变，再次导入无差异。两份英文原件、合成 DOC/DOCX/PDF、模拟 DeepSeek、双语配对和错误回退通过。未向外部模型发送文件或片段，未部署或修改实际简历。
- npm test 62/62，导入、分类和技术标签模块行覆盖 97.53%，分支 95.63%，函数 100%。tsc、生产构建、HTTP 集成、解析器及新增测试 lint 通过。全仓 lint 仍为上次的 162 项，按文件、规则及消息对照历史基线无新增。依赖、数据库及 API 不变。

## 2026-12-23 CR-0003-08 A 验收

- AC-20 · 任务 20：lib/resume-import.mjs 在两条路径共同收尾时生成每段任职的 tags，工作描述保留原文。lib/tech-tags.mjs 统一分词和去重。components/admin.tsx、components/resume-import.tsx、components/resume-view.tsx 支持检查工作标签、编辑独立项目原技术栈及显示相同标签，README-admin.md 已更新。tests/tech-tags.test.mjs 覆盖旧空标签重导、分段、版本、括号、续行、无明示栈、越界和中英文隔离。
- AC-18 至 AC-20 · 两份本地原 PDF 的工作标签数分别为 9/8/9/5 和 10/8/9/5，独立项目均为 0/5/9/5。原文与字段逐项比对、模拟分类与本地一致。Chrome 在隔离构建和临时 SQLite 验证录入框、独立项目标签、撤销、保存、公开页、中文保护、再次导入及 375px 布局。合成三格式、模拟 DeepSeek、双语配对及失败回退通过。补测技术栈后的未标注完整句，本地保留到简介，AI 可识别为成果，不混入标签。未调用外部模型、写入真实简历或部署。
- 任务 21：npm test 60/60，三个导入模块行覆盖 97.49%，分支 95.51%，函数 100%。tsc、构建、HTTP 集成、单独检查提取模块及测试通过。全仓 lint 保留 CR-0003-07 的 162 项，较原 f703ac1 减少 4 项，按文件、规则、消息比对无新增。依赖及存储结构不变。

## 2026-12-23 CR-0003-07 A 验收

- AC-18：先用两份本地 PDF 重现每份 4 段工作、10 个项目，任职描述只剩标题。更新 lib/resume-import.mjs 分栏、工作正文、续页和项目字段逻辑。tests/resume-sections.test.mjs、tests/resume-import.test.mjs、tests/resume-ai.test.mjs 覆盖工作内项目、独立栏目、空标题、续行、无独立栏时保留项目、无效独立栏时保持草稿。
- AC-19：lib/resume-ai.mjs、server/resume-classifier.ts 限制 AI 归属，components/resume-import.tsx 显示实际替换范围。使用 Chrome、项目 PDF 读取器、本机模拟分类和隔离生产构建，各文件均为 4 段任职、4 个独立项目。忽略版面空白并去除相应字段标签后，比对 8 段工作全文和 8 个独立项目正文均通过，首段各保留 2 个工作内项目、6 条编号职责、两组技术栈及亮点。PDF.js 字体警告未影响结果。原件未复制进仓库，未调用外部模型。
- 临时 SQLite 及 Chrome 验证真实文件选择、保存前无写请求、撤销、保存、公开页面、中文隔离、重导幂等和 375px。合成 DOC/DOCX/PDF、无效文件、确认与降级、双语配对回归通过。未修改用户简历或部署。
- npm test 56/56。导入与 AI 分段模块行覆盖 97.16%，分支 94.46%，函数 100%。生产构建、HTTP 集成、tsc、变更模块 lint、SDD 审计、Mermaid、19/19 追踪通过。全仓 lint 仍有与本次变更前一致的 162 项，无新增。

## 2026-12-23 CR-0003-06 B 验收

- 基线 31005ff。原始共享列表、CR-0003-02 整替与 CR-0003-05 分类演进到按语言替换。先以 tests/bilingual.test.mjs 重现旧版没有独立列表、配对和旧库保护。旧规则中英文导入补空联系人被本次 AC-4、AC-15 替代。中文仍按原规则补空。
- AC-15、AC-16：lib/resume-import.mjs、lib/resume-ai.mjs、lib/resume-i18n.cjs、server/resume-defaults.mjs、双存储、迁移、保存和前后台组件。测试旧版翻译和项目回填、语言冲突拒绝、手选目标、双向导入、旧请求、中文显式清空和并发保存。使用临时 SQLite 和内存 libSQL。
- AC-17：lib/resume-pairs.mjs、components/resume-pairs.tsx、server/resume-classifier.ts、app/api/admin/resume-ai/route.ts。模拟 DeepSeek，覆盖片段筛选、序号、同类配对、错误和重复、双方未匹配。Chrome 生产构建验证未保存中文编辑及倒序项目在英文导入后保留，撤销恢复编辑语言，配对取消无请求，错误配对被拒绝，合法建议不写库，保存后公开页双语切换，反向中文导入及 375px 宽度。三文件格式、无密钥、分类失败回退、保存与撤销回归通过。未调用真实模型。
- npm test 52/52。导入、配对、模型适配三模块综合行覆盖 97.14%，分支 94.14%，函数 100%。tsc、生产构建（Webpack 缓存快照警告）、HTTP、导入模块 lint 和三项 SDD 验证。全仓 lint 仍有 162 项，比原有 166 项少 4 项，按文件、规则和消息无新增。未部署或写入实际简历数据。

## 2026-12-23 CR-0003-03/04 合并 A、CR-0003-05 A 验收

- AC-11：先在 tests/resume-ai.test.mjs 重现两个项目误拆成四条。lib/resume-import.mjs 修正日期附注、常见技术栈标签及多行归属。合成 PDF 在浏览器显示两条，日期后的 In progress 在第二条简介，技术栈未进入技能列表。未取得真实技术栈原文。
- AC-2、AC-10、AC-12：lib/resume-ai.mjs 和 components/resume-import.tsx 提供片段预览与编号回填。只有嵌套项目的任职从原项目名构成描述，验证不会串入下一份工作。
- AC-13、AC-14：server/resume-classifier.ts 和 app/api/admin/resume-ai/route.ts 固定 DeepSeek。切换前测试先检测到旧请求地址，切换后验证令牌、默认及自定义模型、JSON、拒绝空响应、截断、漏行、越界与异常。Chrome + 隔离生产构建 + 临时 SQLite + 模拟上游，验证匿名 401、跨域 403、敏感片段 400、无密钥 503、错误分类 502、预览取消、确认后单次请求、改用本地、恢复未保存编辑、正确填入无标签技术栈和成果、保存前数据库不变、保存后两条项目和原技能语言、375px 无溢出。未调用真实模型。
- npm test 46/46。Node 解析和分类三模块综合行覆盖 95.41%，分支 92.46%，函数 98.18%。DeepSeek 适配器三项 100%。生产构建（Webpack 缓存快照警告）、HTTP、类型、三种文件浏览器回归、静态检查变更模块、SDD 三项和 14/14 追踪通过。全仓 lint 与 f703ac1 按文件、规则和消息一致，仍有 166 项。未部署或修改用户简历。

## 2026-12-23 CR-0003-02 A 验收

- 原版增量导入，CR-0003-01 A 分栏增量导入，当前 A 同时替换两栏。删除与旧数据逐条合并的逻辑。关联本次工作区 lib/resume-import.mjs、类型、管理导入组件、tests/resume-import.test.mjs 和 tests/projects.test.mjs。原文件未提供，依据本地错误记录的结构构造脱敏样例。
- 先观测旧逻辑把编号项目当职位或描述。测试现已覆盖多行公司与职位、城市和日期、后续任职、独立标题、编号项目、丢弃旧字段、过长或缺少条目时整份草稿及联系人不变。npm test 40/40。合并前校验与解析模块行覆盖率 95.71%，分支 91.46%，函数 100%。
- 隔离目录生产构建、类型和 HTTP 集成通过。Webpack 发出缓存快照警告，不影响产物。Chrome + 临时 SQLite 导入合成 DOC、DOCX、PDF。同一份编号项目样例在 PDF 和 DOCX 中都得到 2 条工作、3 个项目。验证保存前无写请求、撤销恢复、保存后公开页顺序、跨格式重导不变、手机宽度、缺栏、缺职位、个别项目缺名、扫描件、加密及超页数。
- 新改动文件 lint 通过。全仓 npm run lint 仍有与 f703ac1 相同的 166 项，按文件、规则和消息比对无新增。SDD 三项及全部 10 条验收追踪通过。开发服务及用户数据库未更动，未部署。

## 2026-12-22 CR-0003-01 A 验收

- 用户选择独立栏目。对照原始及最近版 AC-3，移除自动合并技能和语言的行为。沿用 AC-1、AC-2、AC-4、AC-5、AC-6，增加 AC-7 至 AC-9。对应当前工作树的导入、项目编辑与展示、保存与迁移差异。
- npm test 38/38，项目合并见 tests/resume-import.test.mjs，项目 CRUD、旧请求、冲突、校验、迁移、空列表和缺表见 tests/projects.test.mjs 和 tests/remote-store.test.cjs。合并模块行覆盖 95.70%，分支 88.99%，函数 100%。采用临时 SQLite 和内存 libSQL，未连接线上 Turso。
- Chrome 生产构建下，合成 DOC 识别 1 条工作和 1 个项目，DOCX 与中文 CID PDF 各识别 1 条工作和 2 个项目。导入前后技能及工作语言完全一致，技术栈仅属于项目。新增、编辑、排序、删除、撤销、跨格式去重、保存前零写请求、错误文件保留草稿及公开页中英文标题和空栏目隐藏均通过。375px 后台和公开页无横向溢出。
- 生产构建、TypeScript、HTTP 集成、SDD 审计、Mermaid 与 9/9 规格追踪通过。npm run lint 仍报原有 166 项，按文件、规则和消息对比 f703ac1 无新增。未部署。

## 2026-12-22 原版本验收记录（CR-0003-01 之前）

- AC-1、AC-5、AC-6：Chrome 生产构建，临时 SQLite 和合成简历。相同正文分别导出为 DOC、DOCX、PDF，再使用 STSong-Light CID 字体生成另一份 PDF。四次均识别出 1 条经历、2 个新技能、1 门工作语言，保留已有邮箱和技能。
- 在第一项公司字段输入未保存内容，导入后撤销，确认原输入恢复。再次导入同一份 PDF 无新增。选择纯图、加密、51 页、损坏、类型不符及超过 10 MiB 的文件，均提示且草稿未变。点击保存前无写请求，公开页不含新经历，保存发出一次写请求后公开页可见，刷新后改用 DOCX 重导仍无新增。375px 宽度无页面横向溢出。
- AC-2 至 AC-6：见 tests/resume-import.test.mjs。npm test 34/34。node --experimental-strip-types --experimental-test-coverage --test-coverage-include=lib/resume-import.mjs --test tests/resume-import.test.mjs 显示合并模块行覆盖 96.01%，分支 90.30%，函数 100%。仓库未定义阈值。
- npm run build、tsc --noEmit --incremental false、node scripts/test-http.cjs、结构审计、Mermaid 和规格追踪通过。6/6 AC 关联任务和测试。
- 全仓 npm run lint 未通过。对 f703ac1 和当前工作树的 oxlint JSON 按文件、规则、消息逐条比较，两者均为相同 166 项。新增模块和 next.config.mjs 单独检查通过。npm audit --omit=dev 前后均有相同 23 个受影响包（3 critical、11 high、9 moderate），本次新增依赖未报问题。未改动无关代码或放宽配置。

## Divergências (SPEC_DEVIATION)

无。
