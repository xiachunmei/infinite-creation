---
name: domestic-overseas-drama-mode
overview: 新增项目级「国内剧 / 海外剧」模式：默认海外保持现有行为；国内剧把小说、剧本、对白、人物/地点名、TTS 文本改为中文，同时保留图片/视频提示词为英文但切换为东亚审美。
todos:
  - id: verify-injection-points
    content: 使用 [subagent:code-explorer] 复核所有英文和西方审美硬编码注入点
    status: pending
  - id: add-market-field
    content: 新增 drama_market 字段，贯通数据库、白名单、API 和前端
    status: pending
    dependencies:
      - verify-injection-points
  - id: central-contracts
    content: 在 prompts.js 增加集中式双模式契约并改造直接 builder
    status: pending
    dependencies:
      - add-market-field
  - id: agent-and-tools
    content: 改造 Agent 系统提示、工具描述和服装年龄提示为模式感知
    status: pending
    dependencies:
      - central-contracts
  - id: stage-caches
    content: 让素材、音色、音乐扩写与缓存按 drama_market 失效和重建
    status: pending
    dependencies:
      - central-contracts
  - id: tests-verify
    content: 新增双模式测试并运行验证海外默认与国内行为
    status: pending
    dependencies:
      - stage-caches
      - agent-and-tools
---

## User Requirements
- 新增项目级「国内剧 / 海外剧」双模式，默认海外，存量项目行为保持不变。
- 项目设置里可手动切换；切换后同时决定故事语言、人名规则和视觉审美区域。
- 国内剧：小说、剧本、场景头、动作、对白、人物名、地点名、作品名、TTS 朗读文本改为中文；图片提示词和视频提示词仍保持英文，但视觉审美改为东亚/中式。
- 海外剧：完全保持当前英文输出和欧美审美规则。
- 生成图片和视频仍不强制出现字幕、水印、LOGO、签名或无关文字；国内审美不等于往画面里塞中文文字。
- 不改 ComfyUI 工作流 JSON；只改项目设置、契约选择、提示词构造和缓存失效逻辑。

## Product Overview
- 用户在项目设置里选择「海外剧」或「国内剧」。
- 选择「海外剧」时，当前小说转视频链路完全不变。
- 选择「国内剧」时，Agent 写故事相关文本使用中文并保留中文人名；镜头视觉描述仍用英文写给图像和视频模型，但人物、服装、场景、道具、美术方向按东亚/中式审美生成。

## Core Features
- 项目级双模式字段，默认海外。
- 集中式市场契约选择：根据项目模式返回故事语言契约和视觉审美契约。
- 中文故事链路：小说、剧本、对白、人物圣经、风格指南、连续性记录、章节音乐歌词、TTS 朗读文本中文化。
- 中文人名保护：国内剧不再把中文名改成西方英文名，也不做拼音替换。
- 英文化生成提示词保留：图片和视频提示词仍为英文，方便 Qwen-Image、MiniMax H3 稳定理解。
- 东亚视觉契约：国内剧提示词使用东亚面孔、中式服饰、中式建筑、东亚场景道具；排除欧美专属硬约束。
- 切换模式后，提示词扩写缓存失效，下次运行对应阶段时按新模式重写。


## Tech Stack
- 沿用现有 Next.js API Routes、React 项目设置弹窗、SQLite/PostgreSQL 双驱动 `lib/core/db.js`。
- 沿用现有 LLM prompt builder、Agent 系统提示、阶段扩写和缓存机制。
- 不引入新框架、新依赖或新工作流 JSON。

## Implementation Approach
- 在 `lib/shared/index.js` 新增单一事实来源：`DRAMA_MARKETS = ['overseas', 'domestic']`、默认常量和前端标签；前端 `app/studio/lib/shared.js` 继续 re-export。
- 在 `lib/core/prompts.js` 新增集中式市场契约层：
  - `getDramaMarket(project)`：只返回 `overseas` 或 `domestic`，缺省 `overseas`。
  - `getNarrativeContract(market)`：海外返回现有 `ENGLISH_OUTPUT_CONTRACT`；国内返回 `CHINESE_NARRATIVE_CONTRACT`。
  - `getVisualAestheticContract(market)`：海外返回 `WESTERN_AESTHETIC_CONTRACT`；国内返回 `EAST_ASIAN_AESTHETIC_CONTRACT`。
  - `getPromptContextContracts(project)` 统一返回故事契约、视觉契约、是否为国内模式。
- 国内叙事契约为硬规则：所有故事类 creative values 用中文；保留原中文人名、地名、作品名；不得翻译或拼音化；JSON 键名和文件名不变。
- 国内视觉契约为硬规则：图片/视频提示词用英文；人物、服饰、场景、道具按东亚/中式审美；真实可见文字仍不强制写入画面；若剧情明确需要牌匾/招牌文字，需由剧情锁定，否则不写可见文字。
- 直接 LLM builder 统一接收可选 `market` 参数，默认 `overseas`。所有调用方从项目读取 `drama_market` 后传入；缺少 project 时保持旧行为。
- Agent 系统提示改为按项目模式注入契约，并改造写死的英文流程描述，使国内模式下故事流程说中文，但视觉提示词流程仍说英文。
- 工具 schema 和 handler 里写死的 Western/English 文案改成基于项目模式的描述，避免工具层反向覆盖系统提示。
- 音色扩写：国内模式朗读文本 `text` 中文，`voice_description` 仍为可执行的音色描述，但明确中文口播、中文节奏和项目模式；缓存键加入 `drama_market`。
- 音乐扩写：国内模式歌词中文；海外模式保持英文；`optimizeMusicBrief` 接收 `market`。
- 服装/年龄变体图像指令：仍输出英文 editing instruction，但视觉审美契约按项目模式切换。
- 性能影响：模式判断和契约选择为 O(1) 字符串判断；不增加常规生成阶段 LLM 调用次数；只会在模式切换导致缓存签名变化时触发一次重扩写。
- 技术债务控制：契约集中在一个模块，避免每个 builder 写 if/else；保留旧常量名，海外模式仍复用现有常量和测试口径。

## Implementation Notes
- 默认值必须严格为 `overseas`。存量项目没有新列时由迁移 `DEFAULT 'overseas'` 和 `toProject` 兜底。
- `drama_market` 需要进入 PATCH/create 白名单、DB 创建/更新/读取、创建项目表单和项目设置弹窗。
- `projectEnums()` 需要验证 `drama_market` 只能是 `overseas` 或 `domestic`，非法值抛 `BAD_PROJECT_ENUM`。
- 切换 `drama_market` 时应让素材提示词缓存和音色提示词缓存失效；若 `auto_regenerate_on_style_change` 开启，也把市场变化视作视觉变化触发自动重出。
- `needsPipelinePromptExpansion(asset, project)`、`buildPipelinePromptCacheKey()`、`buildAssetPromptCacheKey()` 和缓存条目都要纳入 `drama_market`，否则切换国内/海外后阶段扩写会误命中旧缓存。
- `buildStoryboardMessages` 国内模式需要明确：视觉描述和 camera 用英文，角色名和对白用中文；不要再把整个 `sub_shots` 标成英文。
- `set_storyboard` 的对白速度校验已兼容 CJK，国内模式无需改算法，只需让描述不再写死“全部英文”。
- 不改已有小说正文、剧本、资产表内容；用户切换模式后由用户重新运行相应阶段或开启自动重出。

## Architecture Design
```text
Project settings / create form
  -> drama_market saved in projects table
  -> getPromptContextContracts(project)
     -> Agent system prompt
     -> chapter script builder
     -> storyboard builder
     -> asset image prompt builder
     -> voice prompt builder
     -> music caption builder
     -> outfit/age edit prompt handlers
  -> overseas: English + Western contracts
  -> domestic: Chinese story + English visual prompts with East Asian contract
```

## Directory Structure
```text
project-root/
├── lib/
│   ├── shared/
│   │   └── index.js
│   │       # [MODIFY] Add DRAMA_MARKETS, DRAMA_MARKET_OVERSEAS, DRAMA_MARKET_DOMESTIC and Chinese labels. Keep existing style options unchanged.
│   ├── core/
│   │   ├── prompts.js
│   │   │   # [MODIFY] Add CHINESE_NARRATIVE_CONTRACT, EAST_ASIAN_AESTHETIC_CONTRACT, getDramaMarket, getNarrativeContract, getVisualAestheticContract, getPromptContextContracts. Make buildScriptMessages, buildChapterScriptMessages, buildAssetPromptMessages and buildStoryboardMessages accept market and select contracts centrally.
│   │   ├── db.js
│   │   │   # [MODIFY] Add projects.drama_market column, migration with default overseas, toProject default, create/update write, projectEnums validation.
│   │   ├── shot-write.js
│   │   │   # [MODIFY] Add drama_market to project field whitelist and enum validation path.
│   │   ├── asset-prompt.js
│   │   │   # [MODIFY] Add market parameter to optimizeAssetImagePrompt; include market in cache keys and source metadata; pass market to buildAssetPromptMessages.
│   │   ├── voice-prompt.js
│   │   │   # [MODIFY] Add domestic Chinese text rule; include market in cache key and cache metadata; keep timbre description executable for TTS.
│   │   ├── music-caption.js
│   │   │   # [MODIFY] Add market parameter and domestic Chinese lyrics rule while keeping section tags and arrangement format.
│   │   └── style-invalidation.js
│   │       # [MODIFY] Treat drama_market change like style change when auto regenerate is enabled; clear prompt caches through existing invalidation path.
│   ├── agent/
│   │   ├── agent-loop.js
│   │   │   # [MODIFY] Replace unconditional contract injection with market-aware contracts in buildSystemPrompt, buildOpuscarSystemPrompt and buildNovelSystemPrompt. Rewrite hardcoded English pipeline lines to use narrative language contract while keeping visual prompts English.
│   │   └── tools.js
│   │       # [MODIFY] Rewrite tool descriptions and outfit/age handlers to use project market contracts instead of hardcoded Western/English rules. Update set_storyboard, set_chapter_music and novel character naming descriptions.
│   └── studio/ or app/studio/
│       # [MODIFY] Frontend paths are under app/studio in this project.
├── app/
│   ├── api/
│   │   ├── projects/[id]/route.js
│   │   │   # [MODIFY] PATCH already saves whitelist fields; trigger invalidation when drama_market changes and auto regenerate is enabled.
│   │   ├── projects/[id]/chapters/[cid]/script/route.js
│   │   │   # [MODIFY] Pass project.drama_market into buildChapterScriptMessages.
│   │   ├── projects/[id]/music/route.js
│   │   │   # [MODIFY] Pass project.drama_market into optimizeMusicBrief.
│   │   └── projects/route.js
│   │       # [MODIFY] Ensure create validation accepts drama_market; default overseas when omitted.
│   └── studio/
│       ├── lib/shared.js
│       │   # [MODIFY] Re-export drama market constants and labels from @shared.
│       ├── components/ProjectSettingsDialog.jsx
│       │   # [MODIFY] Add drama market state, initialization, save field and Select control.
│       └── pages/ProjectsPage.jsx
│           # [MODIFY] Add create-project drama market selection and payload field, default overseas.
├── tests/
│   ├── english-output.test.mjs
│   │   # [MODIFY] Keep overseas assertions explicit and add domestic mode assertions for Chinese narrative with English visual prompts.
│   ├── westernization.test.mjs
│   │   # [MODIFY] Keep overseas default assertions; add domestic contract selection assertions.
│   └── drama-market.test.mjs
│       # [NEW] Cover DB default, validation, contract selection, builder output in both modes and cache key changes.
</text>


## Agent Extensions
### SubAgent
- **code-explorer**
  - Purpose: 执行阶段开始前复核所有 English/Western 硬编码注入点，确认 prompt builder、Agent 系统提示、工具 schema、阶段扩写和前端写入链没有遗漏。
  - Expected outcome: 输出精确文件清单和行号，避免国内模式仍被某个工具描述或缓存链路改回海外。
