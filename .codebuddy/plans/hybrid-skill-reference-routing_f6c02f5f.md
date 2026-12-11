---
name: hybrid-skill-reference-routing
overview: 把打戏等少量硬编码触发升级为覆盖全部已安装技能及其 reference 的混合路由层：规则预筛 + 一次轻量 LLM 重排，按阶段/市场选 top-N skill/reference，自动注入或提示 Agent 调用，解决中英文漏触发和视频质量差的问题。
todos:
  - id: audit-skill-docs
    content: 使用 [subagent:code-explorer] 全量审计技能与 reference 结构
    status: completed
  - id: build-routing-index
    content: 实现索引生成脚本与全量 reference 覆盖校验
    status: completed
    dependencies:
      - audit-skill-docs
  - id: implement-router
    content: 实现规则预筛、LLM 重排、缓存与预算裁剪
    status: completed
    dependencies:
      - build-routing-index
  - id: wire-agent-tools
    content: 接入系统提示、route_skills 工具与市场覆盖
    status: completed
    dependencies:
      - implement-router
  - id: curate-critical-packs
    content: 为视频链路和短片套装补充高优先级规则
    status: completed
    dependencies:
      - implement-router
  - id: add-tests
    content: 新增中英触发、市场隔离与回归测试
    status: completed
    dependencies:
      - wire-agent-tools
      - curate-critical-packs
  - id: verify-performance
    content: 验证上下文预算、LLM 回退与完整测试基线
    status: completed
    dependencies:
      - add-tests
---

## User Requirements
用户指出当前技能与 reference 的触发过于依赖少量关键词，中英文场景下容易漏触发，尤其 `sd-combat-engine` 的大量 references 基本没有被自动读到，导致视频质量不好。用户要求用专业方案解决：覆盖全部已安装 skills 及其 references，让应该生效的技能与参考文件在合适阶段能被稳定触发；同时兼容国内剧/海外剧双模式，不能把中文内容带回英文/欧美硬规则。

## Product Overview
建设一套“技能与参考文件混合路由”能力。系统自动为每个技能、每个 reference 建立可检索索引，在执行任务时结合剧情文本、镜头文本、资产描述、任务阶段与市场模式，先做确定性预筛，再做一次轻量 LLM 重排，按预算选出最相关的技能与参考内容提供给 Agent。

## Core Features
- 自动索引全部 skills 与 references，识别中英文触发词、适用场景、阶段、优先级与参考文件用途。
- 规则预筛 + LLM 重排的混合路由；LLM 不可用时自动回退确定性排序。
- 按阶段输出 top-N 技能与 reference，支持上下文预算，避免把全部 459 个 md 文件塞进提示词。
- 国内剧/海外剧都支持中英文触发；国内模式继续屏蔽海外专属技能并追加中文叙事/东亚视觉覆盖规则。
- 保留 `skill` / `skill_reference` 手动调用入口，并新增可调用的路由工具，让 Agent 在不同阶段主动获取需要的参考内容。
- 路由结果带缓存、日志与覆盖率测试，确保新增 reference 不会成为“永远不会读到”的死文件。


## Tech Stack Selection
- 沿用现有 Next.js API Routes、Node.js Agent runtime、SQLite/PostgreSQL 双驱动数据层与现有 `llmChat` 调用链。
- 沿用现有 `skills/**/SKILL.md`、`references/**`、`skill()`、`skill_reference()`、`skillPipeline` 配置体系。
- 不引入新框架、新依赖、新数据库；新增纯 Node.js 模块、生成脚本、JSON 索引与测试。

## Implementation Approach
核心策略是把“少量硬编码关键词触发”升级为“可索引、可重排、可预算、可回退”的混合路由层。离线脚本扫描全部技能文档和 references，生成机器可读索引；运行时先按中英文触发词、阶段、市场与流水线默认技能做确定性预筛，再用一次轻量 LLM 调用对少量候选做重排，最终按上下文预算生成阶段技能包。

关键决策：
- **不改 459 个技能文档**：大多数 `SKILL.md` 已有 frontmatter `description`、触发词段落和 references 的“何时读”表格，生成器负责抽取；只对视频链路和短片套装增加少量人工覆盖规则。
- **规则预筛必须先于 LLM**：避免每次把 459 个文件描述都发给模型；把候选压到约 30 个技能与 60 个参考块，再交给轻量重排。
- **按 reference 块而非整文件注入**：大文件按标题切成 section chunk，候选带上触发词与用途摘要；短小关键文件可整篇注入，其他仍可用 `skill_reference()` 读全文。
- **LLM 是增强，不是单点依赖**：LLM 禁用、超时或返回非法 JSON 时，使用确定性排序结果；日志只记候选数、选中数、缓存命中与耗时。
- **市场模式作为硬过滤条件**：路由候选生成前过滤 `sd-overseas-engine` 等国内禁用技能；选中内容注入前再次应用国内覆盖条款，防止 reference 反向覆盖市场契约。
- **向后兼容**：保留现有 `COMBAT_ROUTING_CONTRACT`、`ASSET_REFERENCE_ROUTING_CONTRACT` 与 R1/R2/R3 打戏规则作为底层硬规则；新路由负责把对应技能和 reference 真正加载出来。

Performance & Reliability：
- 索引加载一次并缓存；文件哈希或技能数量变化时提示重建，不在每次 Agent 会话重复递归扫描 459 个文件。
- 每个章节会话最多增加一次轻量 LLM 重排；缓存键包含项目、市场、阶段、文本哈希、索引版本和模型名。
- 复杂度：索引生成 O(全部 markdown 文件大小)，运行时预筛 O(候选触发词数量)，LLM 输入固定上界，与技能库总量解耦。
- 主要瓶颈是 LLM 重排延时与注入上下文大小；通过候选上限、section chunk、字符预算和缓存控制。

## Implementation Notes
- 新增配置项 `skillRouting`，默认启用；包含 `maxSkills`、`maxRefChunks`、`maxChars`、`rerank`、`cacheTtlMs`。异常时回退旧链路，不让路由故障阻断生成。
- 生成器要输出索引版本号与文件清单；测试必须断言磁盘上的每个 reference 都能在索引中找到，防止新装技能包再次成为死文件。
- 中英文触发词匹配必须不同处理：中文用子串/词组匹配，英文用词边界与小写归一，避免 `sword` 命中 `swordfish` 之类误报。
- 打戏、场景、手部特写、音色、音乐、质检等已有硬编码路由要迁移为“高优先级覆盖规则”，不要简单删除；保留可回归行为。
- 注入内容顺序必须是：市场契约 > 流水线映射 > 路由技能包 > 普通技能正文；国内模式覆盖条款追加在最后并声明最高优先级。
- 新增 `route_skills` 工具供 Agent 在阶段切换时调用；工具参数只接受 `stage` 与可选 `focus`，不接受任意文件路径，避免路径逃逸。
- 外部 MCP 入口通过 `marketToolDefinitions()` 自动获得新工具；需验证 tools/list 数量变化不会破坏现有测试。
- 日志复用现有 `logger`，只输出技能名/参考名数量、阶段、市场、缓存命中与耗时，不输出完整提示词或用户路径。
- 已知测试基线：当前全量测试为 159 tests / 155 pass / 3 fail，3 个失败为改动前已存在；新方案不得增加失败数。

## Architecture Design
```mermaid
flowchart TD
    A[章节小说/剧本/镜头/资产描述] --> B[规则预筛]
    B --> C[候选技能与参考块]
    C --> D{LLM重排可用}
    D -->|是| E[轻量LLM JSON重排]
    D -->|否| F[确定性排序回退]
    E --> G[预算裁剪 top-N]
    F --> G
    G --> H[市场过滤与国内覆盖]
    H --> I[系统提示注入阶段技能包]
    H --> J[route_skills 与 skill_reference 工具]
    I --> K[Agent 执行]
    J --> K
    L[生成索引脚本] --> M[技能路由索引]
    M --> B
```

## Directory Structure
### Summary
本次改动新增技能路由索引与运行时路由器，改造 Agent 系统提示和工具层，并为全部 skills/references 提供覆盖校验与阶段路由测试。

```text
project-root/
├── scripts/
│   └── build-skill-routing-index.mjs
│       # [NEW] 扫描 skills/**/SKILL.md 与 references/**，抽取 frontmatter、触发词段落、references “何时读”表格与标题分块，生成 lib/agent/generated/skill-routing-index.json；计算索引版本与文件清单。
├── lib/
│   ├── agent/
│   │   ├── skill-router.js
│   │   │   # [NEW] 混合路由核心：加载索引、规则预筛、LLM 重排、缓存、预算裁剪、市场过滤、国内覆盖、阶段技能包渲染。
│   │   ├── generated/
│   │   │   └── skill-routing-index.json
│   │   │   # [NEW] 由生成脚本产出的只读索引，包含所有技能与 reference chunk 的中英文触发词、阶段、优先级、摘要与字符数。
│   │   ├── skill-routing-overrides.json
│   │   │   # [NEW] 人工校验的高优先级规则：短片套装、视频链路、打戏三件套、手部锁、场景锚点、音色/音乐/质检等；不覆盖市场契约。
│   │   ├── skill-engine.js
│   │   │   # [MODIFY] 暴露路由所需的安全技能读取能力，统一市场过滤与国内覆盖，避免 skill-router 重复实现读取逻辑。
│   │   ├── tools.js
│   │   │   # [MODIFY] 新增 route_skills 工具定义与 handler；增强 skill_reference 的错误提示与路由建议；marketToolDefinitions 覆盖新工具描述。
│   │   ├── agent-loop.js
│   │   │   # [MODIFY] buildSystemPrompt 接入阶段技能包注入；保留原打戏/素材硬契约作为回退；删除或降级当前单一 R2 自动加载硬编码。
│   │   ├── openclaude-agent.js
│   │   │   # [MODIFY] 会话开始时调用一次混合路由并将阶段技能包传给 buildSystemPrompt；buildMcpTools 自动包含 route_skills。
│   │   ├── agent-runtime.js
│   │   │   # [MODIFY] 如验证发现阶段信息未透传，则补充 stageHint；不改变现有 runtime 选择逻辑。
│   │   └── external/mcp-server.mjs
│   │       # [MODIFY] 验证 tools/list 自动包含 route_skills；如测试需要则补充工具名断言。
│   ├── core/
│   │   ├── config.js
│   │   │   # [MODIFY] 新增 skillRouting 默认配置段、合并与校验，支持关闭路由与调整 maxSkills/maxRefChunks/maxChars/rerank/cacheTtlMs。
│   │   └── prompts.js
│   │       # [MODIFY] 新增通用 SKILL_ROUTING_CONTRACT，保留 COMBAT/ASSET 契约作为硬规则回退，国内变体继续生效。
│   └── shared/
│       └── index.js
│           # [MODIFY] 如有需要新增 SKILL_ROUTING_STAGES 常量，供配置、路由与测试共用阶段枚举。
├── app/
│   └── api/
│       └── config/
│           # [MODIFY] 若配置白名单按固定字段校验，则允许 skillRouting 段读写；否则无需改动。
├── package.json
│   # [MODIFY] 新增 scripts: skills:route-index 与可选 skills:route-check。
└── tests/
    ├── skill-routing.test.mjs
    │   # [NEW] 覆盖索引完整性、所有 references 不遗漏、中英文触发、市场过滤、LLM 失败回退、缓存、预算裁剪与 route_skills 工具。
    ├── drama-market.test.mjs
    │   # [MODIFY] 补充国内模式下路由不注入 sd-overseas-engine、路由内容追加覆盖条款的断言。
    ├── english-output.test.mjs
    │   # [MODIFY] 保留海外默认契约断言，补充路由关闭时旧行为仍可回归。
    └── westernization.test.mjs
        # [MODIFY] 补充打戏 R1/R2/R3 高优先级规则仍能从索引中激活的断言。
```

## Key Code Structures
```text
SkillRoutingEntry = {
  name: string,
  description: string,
  triggersZh: string[],
  triggersEn: string[],
  stages: string[],
  priority: number,
  market: 'all' | 'overseas' | 'domestic',
  references: SkillReferenceChunk[]
}

SkillReferenceChunk = {
  skill: string,
  path: string,
  section: string,
  summary: string,
  triggersZh: string[],
  triggersEn: string[],
  chars: number,
  priority: number
}

RouteRequest = {
  projectId: string,
  market: 'overseas' | 'domestic',
  stage: string,
  focusText: string,
  chapterTitle: string,
  maxSkills: number,
  maxRefChunks: number,
  maxChars: number
}

RouteResult = {
  skills: [{ name, reason, references: [{ path, section, reason }] }],
  deterministic: boolean,
  cacheHit: boolean,
  dropped: number,
  elapsedMs: number
}
```


## Agent Extensions
### SubAgent
- **code-explorer**
  - Purpose: 在实施前对 `skills/**`、Agent 系统提示、工具层、市场覆盖规则和测试基线做一次 very thorough 审计，确认所有技能与 reference 的索引来源、冲突规则和调用点。
  - Expected outcome: 输出精确文件清单、关键行号、技能文档结构分类、现有硬编码路由清单、国内/海外冲突点，并验证方案没有遗漏视频链路、短片套装和小说链路。
