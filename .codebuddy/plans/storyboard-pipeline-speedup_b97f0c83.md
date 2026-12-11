---
name: storyboard-pipeline-speedup
overview: 在不降低输出质量的前提下，针对日志中分镜/文本阶段的明显冗余做提速：消除每次会话的 ToolSearch 往返、让确定性技能路由跳过失败的 LLM 重排、批量化阶段路由、避免分镜时长校验导致的整批重写，并减少重复上下文读取。
todos:
  - id: audit-speedup-points
    content: 使用 [subagent:code-explorer] 全量审计耗时与冗余点
    status: completed
  - id: eager-tools
    content: 开启工具全量直出并移除 ToolSearch 引导
    status: completed
    dependencies:
      - audit-speedup-points
  - id: optimize-routing
    content: 实现批量路由、高置信直达和失败熔断
    status: completed
    dependencies:
      - audit-speedup-points
  - id: storyboard-write-path
    content: 修复分镜语速重试并返回镜头 ID
    status: completed
    dependencies:
      - audit-speedup-points
  - id: chapter-snapshot
    content: 新增章节工作集快照减少重复读取
    status: completed
    dependencies:
      - audit-speedup-points
  - id: tests-benchmark
    content: 新增提速测试并验证质量基线
    status: completed
    dependencies:
      - eager-tools
      - optimize-routing
      - storyboard-write-path
      - chapter-snapshot
---

## 产品概述
针对分镜生成链路做无损提速。日志显示当前耗时主要不是模型写不出内容，而是会话启动、工具发现、技能路由、分镜校验和重复读取上下文之间产生了大量无收益往返。目标是在不改变剧本、分镜、视频提示词、音乐、市场契约和技能规则质量的前提下，删除重复调用、缩短失败等待、减少模型重写轮次。

## 核心功能
- 取消每次会话开头的 `ToolSearch` 往返，所有领域工具直接可用，工具能力不变。
- 技能路由从“每个阶段单独调用一次且大多失败回退”改为“一次批量路由 + 高置信确定性直达 + 失败熔断”，保留低置信场景的 LLM 重排能力。
- 分镜对白速度校验从“整批拒绝后模型重写”改为“可无损修复时自动调整时长，仅不可修复时返回精确修复清单”。
- `set_storyboard` 返回新增和更新镜头的 ID，避免紧接着再调用 `list_shots` 获取 ID。
- 减少每章重复读取完整项目、章节、资产和分镜上下文；提供一次性的章节工作集快照，但保留模型写分镜所需的全部锚点。
- 增加耗时与调用次数验证，确保优化后输出质量规则、市场过滤、国内覆盖条款和现有测试基线不受影响。


## 技术栈
- 沿用现有 Next.js、Node.js Agent runtime、openclaude SDK、SQLite/PostgreSQL 双驱动数据层。
- 沿用现有 `llmChat`、`skill-router.js`、`tools.js`、`agent-loop.js`、配置系统和测试体系。
- 不引入新框架、新依赖、新数据库；优先复用已成为项目事实标准的工具层、日志层和契约层。

## 实现策略与关键决策
核心策略是只去掉“无质量收益的等待和往返”，不删任何规则、不绕过任何质量闸门、不削弱国内剧/海外剧契约。

1. **工具发现改为全量直出**
   - 在 openclaude provider 环境里设置 `ENABLE_TOOL_SEARCH=false`，让 SDK 进入 `standard` 模式，直接在系统提示中提供所有领域工具 schema。
   - 同步修改系统提示中“plus ToolSearch for looking them up by name”的措辞，避免模型主动调用 `ToolSearch`。
   - 保留 `ToolSearch` 白名单兼容，但不主动引导；这样工具能力不减少，只减少 3 次 schema 拉取和一个模型轮次。

2. **技能路由降噪**
   - 当前日志中 `deterministic:true` 且每次耗时 10–17 秒，说明多数 LLM 重排没有收益却仍在等待。
   - 路由预筛增加“高置信命中”判定：命中人工覆盖规则中的高优先级技能或精确 reference 时，直接使用确定性排序，跳过 LLM 重排。
   - 只有低置信、候选冲突或缺少高优先级命中时才调用 LLM 重排。
   - 增加重排失败熔断：同一项目/阶段短时间内连续失败后，临时关闭重排并走确定性回退，日志只记录阶段、失败原因类型和耗时。
   - `route_skills` 支持一次请求多个阶段，返回分阶段技能包；保留原单阶段参数以兼容现有调用。

3. **分镜写入无损修复**
   - 对白速度校验失败时，先计算满足语速所需的最短时长。
   - 若该值不超过 10 秒且其他约束允许，自动把该镜头 `duration` 提升到合法值；对白和画面内容不变。
   - 若超过 10 秒或存在其他不可修复问题，则返回结构化修复清单，包含镜头 ID、当前时长、对白长度、建议拆分或压缩方向，避免整批重写。
   - `set_storyboard` 返回值增加新增/更新镜头 ID 映射，供后续 `update_shot` 直接使用。

4. **章节上下文快照**
   - 新增一次性的章节工作集读取能力，返回目标章节小说/剧本、分镜摘要、资产名称与关键描述、bible/style/continuity 锚点。
   - 不删除现有细粒度工具，只在系统提示中推荐优先使用快照，避免每章重复四次大上下文读取。
   - 快照只做压缩和聚合，不丢失角色名、道具名、站位、声音锚点等质量关键信息。

5. **性能与质量验证**
   - 新增针对路由批量化、重排熔断、分镜自动时长修复、工具返回 ID 的测试。
   - 用同一份日志场景统计优化前后的工具调用次数、路由次数、失败重试次数和阶段耗时。
   - 保持当前测试基线不恶化：当前 `pnpm test` 为 171 tests / 167 pass / 3 fail，3 个失败为改动前已存在。

## 架构示意
```mermaid
flowchart TD
    A[章节任务开始] --> B[全量工具直出，无 ToolSearch]
    B --> C[一次批量 route_skills]
    C --> D{高置信命中}
    D -->|是| E[确定性排序]
    D -->|否| F[低置信 LLM 重排]
    F -->|失败或超时| E
    E --> G[阶段技能包注入]
    G --> H[一次性章节工作集]
    H --> I[set_storyboard]
    I --> J{对白速度问题}
    J -->|可无损修复| K[自动提升时长并返回镜头 ID]
    J -->|不可修复| L[返回结构化修复清单]
    K --> M[直接用 ID 更新视频提示词]
```

## 实现注意事项
- 不改变任何市场契约、国内覆盖条款、技能正文和 reference 文件内容。
- 所有自动修复只改时长等结构性字段，不改对白、剧情、角色名、道具名和视觉提示词。
- 日志复用现有 `logger`，只记录阶段、市场、技能数量、修复数量、缓存命中、耗时和失败类型，不输出完整提示词或用户路径。
- 默认配置要能一键回退：若新逻辑异常，应恢复旧链路而不阻断生成。
- 工具 schema 变更必须向后兼容，`route_skills` 的单 `stage` 参数继续保留。
- 工具直出会增加单次系统提示体积，但以日志中实测的 ToolSearch 往返和模型轮次为代价对比，净收益更稳定；配置项允许恢复到延迟工具模式。

## 目录结构
```text
project-root/
├── lib/
│   ├── core/
│   │   └── config.js
│   │       # [MODIFY] 增加技能路由条件重排、失败熔断、批量路由与章节快照相关默认配置；保持旧配置可合并。
│   ├── agent/
│   │   ├── openclaude-agent.js
│   │   │   # [MODIFY] 设置 ENABLE_TOOL_SEARCH=false；会话启动改用批量阶段路由；系统提示移除主动 ToolSearch 引导。
│   │   ├── agent-loop.js
│   │   │   # [MODIFY] 更新工具边界、路由契约、set_storyboard 后直接使用返回 ID 的说明；保留所有硬规则。
│   │   ├── skill-router.js
│   │   │   # [MODIFY] 增加高置信跳过 LLM 重排、失败熔断、批量阶段路由和更细的性能日志。
│   │   ├── tools.js
│   │   │   # [MODIFY] route_skills 支持多阶段；set_storyboard 自动修复可无损解决的语速时长问题并返回镜头 ID；新增章节工作集工具。
│   │   └── skill-engine.js
│   │       # [MODIFY] 如批量路由需要，复用现有市场过滤与国内覆盖能力，不重复实现规则。
│   └── shared/
│       └── index.js
│           # [MODIFY] 如新增阶段批量枚举或工具名，复用统一常量。
├── tests/
│   ├── skill-routing.test.mjs
│   │   # [MODIFY] 覆盖高置信跳过重排、低置信重排、失败熔断、批量阶段路由。
│   ├── storyboard-speedup.test.mjs
│   │   # [NEW] 覆盖 set_storyboard 时长自动修复、不可修复错误结构、返回镜头 ID、章节工作集工具。
│   ├── english-output.test.mjs
│   │   # [MODIFY] 验证工具直出和路由优化后海外硬契约仍存在。
│   ├── westernization.test.mjs
│   │   # [MODIFY] 验证 R1/R2/R3 与质量闸门未被削弱。
│   └── drama-market.test.mjs
│       # [MODIFY] 验证国内模式下批量路由仍过滤海外技能并追加覆盖条款。
└── logs/
    # [READ ONLY] 用用户给出的项目日志与 studio-prod.log 作为优化前后耗时对照证据。


## Agent Extensions
### SubAgent
- **code-explorer**
  - Purpose: 实施前对 ToolSearch 调用点、技能路由调用点、`set_storyboard` 校验与返回结构、章节上下文重复读取点做一次彻底审计。
  - Expected outcome: 输出精确文件清单、行号、现有硬规则清单和兼容性风险，确认优化不会绕过市场契约、质量闸门或工具白名单。
