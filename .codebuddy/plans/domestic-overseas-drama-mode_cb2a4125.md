---
name: domestic-overseas-drama-mode
overview: 新增项目级「国内剧 / 海外剧」双模式，默认海外；视频项目创建、项目设置、小说创建/写作台都能选择与继承。国内剧故事文本中文、生成提示词英文但东亚审美。
todos:
  - id: verify-injection-points
    content: 使用 [subagent:code-explorer] 复核英文和西方硬编码注入点
    status: completed
  - id: add-market-field
    content: 新增 drama_market 字段并贯通数据库前端
    status: completed
    dependencies:
      - verify-injection-points
  - id: central-contracts
    content: 增加集中式双模式契约并改造 builder
    status: completed
    dependencies:
      - add-market-field
  - id: agent-and-tools
    content: 改造 Agent 提示工具描述为模式感知
    status: completed
    dependencies:
      - central-contracts
  - id: stage-caches
    content: 让素材音色音乐缓存按市场失效
    status: completed
    dependencies:
      - central-contracts
  - id: tests-verify
    content: 新增双模式测试并验证继承行为
    status: completed
    dependencies:
      - stage-caches
      - agent-and-tools
---

## User Requirements
- 支持「国内剧 / 海外剧」双模式，默认海外剧，存量项目行为保持不变。
- 项目设置和项目创建表单都要能选择市场模式；小说生成也要能选择海外或国内，不只是小说转视频后的项目设置。
- 项目级一体切换：选择后同时决定故事语言、人名规则、视觉审美区域。
- 国内剧时，小说、剧本、场景头、动作、对白、人物名、地点名、作品名、TTS 朗读文本改为中文；保留原中文名，不翻译、不拼音化。
- 国内剧的图片提示词和视频提示词仍保持英文，但人物、服饰、场景、道具、美术方向改为东亚/中式审美。
- 海外剧完全保持当前英文输出和欧美审美规则。
- 生成图片和视频仍不强制出现字幕、水印、LOGO、签名或无关文字；国内审美不等于往画面里塞中文文字。
- 小说转视频时必须继承小说的市场模式，避免小说选了国内剧，转成视频项目后又被改成海外剧。


## Tech Stack
- 沿用现有 Next.js API Routes、React Studio 前端、SQLite/PostgreSQL 双驱动 `lib/core/db.js`。
- 沿用现有 LLM prompt builder、Agent 系统提示、阶段扩写与缓存机制。
- 不引入新框架、新依赖、新工作流 JSON，不修改 ComfyUI 工作流文件。

## Implementation Approach
核心策略是新增一个项目级字段 `drama_market`，并把当前分散写死的英文/西方契约集中成"按市场选择"的契约层。海外剧继续复用现有常量，国内剧使用中文叙事契约和东亚视觉契约；故事文本与生成提示词分工明确，避免为了中文化而牺牲图像/视频模型的提示词稳定性。

关键决策：
- `drama_market` 默认 `overseas`：保证存量项目、现有测试与现有输出完全不变。
- 故事文本中文化、视觉提示词英文化：小说/剧本/TTS 对中文用户更自然，图片/视频模型仍接收英文提示词，稳定性更高。
- 视觉审美单独切换：国内剧并不把图片/视频提示词整体改成中文，而是保留英文提示词结构，替换其中的人物、服饰、场景、道具审美约束。
- 契约集中化：在 `lib/core/prompts.js` 提供统一选择器，所有 builder 和 Agent 系统提示只调用选择器，不各自写 if/else。
- 小说链路同等处理：`NovelPage.jsx` 创建小说时选择市场，写作台可修改市场，小说转视频时继承市场。
- 缓存签名纳入市场：避免从海外切到国内后，素材/音色/音乐扩写仍命中旧缓存。

性能影响：模式判断和契约选择为 O(1) 字符串判断；不增加正常阶段 LLM 调用次数；只有市场变化导致缓存签名变化时，下一次对应阶段才重新扩写。

## Implementation Notes
- `drama_market` 只接受 `overseas` / `domestic`，非法值由 `projectEnums()` 抛 `BAD_PROJECT_ENUM`。
- 数据库迁移需 `DEFAULT 'overseas'`，`toProject()` 对空值兜底为 `overseas`。
- 普通视频项目创建表单、项目设置弹窗、小说创建弹窗、小说写作台都要可选；小说创建默认海外。
- `NovelPage.jsx` 的 `importToAgent()` 调 `/api/projects/:id/novel/import` 时，新视频项目必须继承小说项目的 `drama_market`。
- `buildSystemPrompt()`、`buildOpuscarSystemPrompt()`、`buildNovelSystemPrompt()` 不再无条件注入 `ENGLISH_OUTPUT_CONTRACT` / `WESTERN_AESTHETIC_CONTRACT`；改为通过契约层选择。
- 国内模式下的小说系统提示必须移除 `[WESTERN-ENGLISH NAMES IRON RULE]`，替换为中文人名保护规则。
- `tools.js` 的工具 schema 和 handler 不得反向覆盖系统提示，尤其是 `set_chapter_script`、`design_outfits`、`change_age`、`design_ages`、`design_voice`。
- `buildStoryboardMessages()` 国内模式需明确：角色名、对白中文；视觉描述和 camera 仍英文。
- `set_storyboard` 的对白速度校验已兼容 CJK，不需要重写算法，只改描述口径。
- 素材、音色、音乐缓存键与缓存元数据都要纳入 `drama_market`。
- 市场变化在 `auto_regenerate_on_style_change` 开启时也应触发产物失效；开关关闭时仍只失效缓存，不清理产物。
- 日志复用现有 `logger`，只记录项目 id、市场变化、失效数量，不输出提示词全文或用户路径。

## Architecture Design
```mermaid
graph TD
A[项目设置或小说创建] --> B[projects.drama_market]
B --> C[getPromptContextContracts]
C --> D[Agent 系统提示]
C --> E[小说 builder 和剧本 builder]
C --> F[图片提示词 builder]
C --> G[视频提示词 builder]
C --> H[音色和音乐扩写]
B --> I[小说转视频导入]
I --> J[视频项目继承 drama_market]
C --> K[overseas 英文加欧美审美]
C --> L[domestic 中文故事加英文视觉提示词]
```

## Directory Structure
### Summary
本改动贯通数据库字段、API 白名单、前端入口、提示词契约、Agent 工具描述、阶段缓存与测试，重点保证小说项目和视频项目都能正确选择并继承国内/海外模式。

```text
project-root/
├── lib/
│   ├── shared/
│   │   └── index.js
│   │       # [MODIFY] 新增 DRAMA_MARKETS、DRAMA_MARKET_OVERSEAS、DRAMA_MARKET_DOMESTIC、中文标签和默认值。前端通过 app/studio/lib/shared.js re-export。
│   ├── core/
│   │   ├── prompts.js
│   │   │   # [MODIFY] 新增 CHINESE_NARRATIVE_CONTRACT、EAST_ASIAN_AESTHETIC_CONTRACT、getDramaMarket、getNarrativeContract、getVisualAestheticContract、getPromptContextContracts。改造 buildScriptMessages、buildChapterScriptMessages、buildAssetPromptMessages、buildStoryboardMessages 及相关视频/音色/音乐 builder，使其接受 market 参数并按契约层选择。
│   │   ├── db.js
│   │   │   # [MODIFY] projects 表新增 drama_market 列；旧库迁移默认 overseas；toProject 布尔/枚举兜底；create/update 写列；projectEnums 校验枚举。
│   │   ├── shot-write.js
│   │   │   # [MODIFY] 将 drama_market 加入 PROJECT_ENUM_FIELDS，使 create/PATCH 白名单接受该字段。
│   │   ├── asset-prompt.js
│   │   │   # [MODIFY] optimizeAssetImagePrompt 接收 market；buildPipelinePromptCacheKey、buildAssetPromptCacheKey 纳入 drama_market；缓存元数据记录市场。
│   │   ├── voice-prompt.js
│   │   │   # [MODIFY] 国内模式 text 中文、voice_description 面向中文口播；缓存键和元数据纳入 drama_market。
│   │   ├── music-caption.js
│   │   │   # [MODIFY] 国内模式歌词中文、海外模式保持英文；缓存键纳入市场。
│   │   └── style-invalidation.js
│   │       # [MODIFY] 市场变化与画风变化同等处理：开启自动重出时清旧图/音色，关闭时至少清提示词扩写缓存。
│   ├── agent/
│   │   ├── agent-loop.js
│   │   │   # [MODIFY] buildSystemPrompt、buildOpuscarSystemPrompt、buildNovelSystemPrompt 改为市场感知；移除无条件英文/西方注入；国内小说移除西方人名铁律，改中文人名保护。
│   │   └── tools.js
│   │       # [MODIFY] 工具 schema/handler 改为项目市场感知，修正 set_chapter_script、design_outfits、change_age、design_ages、design_voice 等写死英文/欧美的描述。
│   └── agent/
│       └── stages.js
│           # [MODIFY] 如验证发现阶段入口未把 project 传给扩写函数，则补最小接线，让 asset/voice/music 扩写读取 drama_market。
├── app/
│   ├── api/
│   │   ├── projects/
│   │   │   # [MODIFY] create 接受 drama_market，缺省 overseas。
│   │   ├── projects/[id]/route.js
│   │   │   # [MODIFY] PATCH 接受并保存 drama_market；市场变化时按自动重出开关触发失效。
│   │   ├── projects/[id]/novel/import/route.js
│   │   │   # [MODIFY] 小说转视频创建视频项目时显式传入小说的 drama_market。
│   │   ├── projects/[id]/chapters/[cid]/script/route.js
│   │   │   # [MODIFY] 调章节剧本 builder 时传入 project.drama_market。
│   │   └── projects/[id]/music/route.js
│   │       # [MODIFY] 调音乐扩写时传入 project.drama_market。
│   └── studio/
│       ├── lib/shared.js
│       │   # [MODIFY] re-export 市场常量与标签。
│       ├── components/ProjectSettingsDialog.jsx
│       │   # [MODIFY] 新增市场选择 state、初始化、PATCH 提交和控件；默认海外。
│       ├── pages/ProjectsPage.jsx
│       │   # [MODIFY] 视频项目创建表单新增市场选择，payload 默认 overseas。
│       └── pages/NovelPage.jsx
│           # [MODIFY] NewNovelModal 新增市场选择；写作台可修改市场；importToAgent 继承市场。
└── tests/
    ├── english-output.test.mjs
    │   # [MODIFY] 保留海外模式断言，新增国内模式中文叙事与英文视觉提示词断言。
    ├── westernization.test.mjs
    │   # [MODIFY] 保留海外默认断言，新增市场契约选择断言。
    └── drama-market.test.mjs
        # [NEW] 覆盖 DB 默认值、枚举校验、契约选择、builder 双模式输出、缓存键变化、小说转视频继承。
```

## Key Code Structures
```text
getDramaMarket(project: object): 'overseas' | 'domestic'
getNarrativeContract(market: string): string
getVisualAestheticContract(market: string): string
getPromptContextContracts(project: object): {
  market: 'overseas' | 'domestic',
  narrativeContract: string,
  visualAestheticContract: string,
  isDomestic: boolean
}
```


## Agent Extensions
### SubAgent
- **code-explorer**
  - Purpose: 实施前复核所有英文输出与欧美审美硬编码注入点，覆盖 prompt builder、Agent 系统提示、工具 schema、阶段扩写缓存和前端写入链。
  - Expected outcome: 输出精确文件清单与行号，确认小说创建、小说写作台、小说转视频继承、项目设置和视频项目创建五条链路没有遗漏。
