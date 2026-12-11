---
name: 统一照片级3D风格并清理对照项目
overview: 把原项目全面切换到喜欢的照片级 3D 风格，补齐宋代与人物质感规则到所有视觉素材/视频提示词和项目设置，然后硬删除照片级对照项目。
todos:
  - id: extract-song-rules
    content: 抽取宋代视觉规则常量并创建提示词收口脚本
    status: completed
  - id: apply-final-style
    content: 执行收口脚本更新原项目风格与提示词
    status: completed
    dependencies:
      - extract-song-rules
  - id: delete-photo-project
    content: 创建并执行硬删除脚本移除对照项目
    status: completed
    dependencies:
      - apply-final-style
  - id: verify-final-state
    content: 校验提示词、项目设置与删除结果
    status: completed
    dependencies:
      - apply-final-style
      - delete-photo-project
---

## 用户需求
- 用户确认喜欢照片级 3D 对照风格，要求将原项目从 AI 漫剧风改为该风格，并删除照片级 3D 对照项目。
- 原项目的所有视觉素材提示词需要补齐并统一规则：宋代背景、服饰、建筑、道具与色彩；不要网红脸或同质化偶像脸；保留此前针对人物皮肤、服装阶层匹配、自然表演、环境接地、头发胡须细节等修正。
- 原项目所有视频提示词也要按同一套照片级 3D、宋代视觉、人物质感规则统一改写。
- 项目设置中的风格字段和项目风格指南也要同步为最终照片级 3D 风格，不能残留互相矛盾的 AI 漫剧说明。
- 手改过的关键角色素材正文必须保留，例如李大丫的高大体格及李大丫、林秀才、林诗音的重写内容，只在末尾规范化规则块。

## 技术选型
- 继续使用项目现有 Node.js ESM 脚本体系与 SQLite 数据层，不引入新框架。
- 复用 `lib/core/index.js` 中的 `Projects`、`Assets`、`Shots`、`Jobs`、`projectDir`、`tx`，以及 `lib/core/prompts.js` 中的 `CHARACTER_REALISM_RULES`。
- 不新增 UI，不改生成引擎，不改全局提示词生成逻辑；只做项目 data migration 与必要的脚本级规则抽取。

## 实施策略
- 新增一次性收口脚本 `scripts/finalize-photo-style.mjs`，对原项目的 312 条视觉素材和 740 条视频提示词做单遍规范化，避免多个脚本追加规则块后顺序不一致。
- 规范化逻辑：
  - 从提示词正文尾部剥离已有的 `[CHARACTER REALISM v1]`、`[SONG VISUAL v1]`、`[STYLE ANCHOR v1]` 块，仅保留手改正文。
  - 将正文里残留的 AI 漫剧风格全文替换为照片级 3D 规范风格串。
  - 按固定顺序追加三条块：人物真实感规则、宋代视觉规则、照片级 3D 风格锚。
  - 清空旧图/旧视频路径、`prompt_used`、`video_prompt_used`、`error`，设置 `status=pending`，并删除 `params.prompt_rewrite` 缓存。
- 新增 `scripts/delete-project-hard.mjs`，按现有删除接口的安全顺序处理对照项目：停止活动任务、事务删除数据库行、删除磁盘项目目录。
- 将宋代视觉规则从脚本内常量提取到 `lib/core/prompts.js`，让 `inject-song-visual.mjs` 与收口脚本共享同一份规则文本，避免后续漂移。

## 关键决策与权衡
- 不直接串联运行现有 `inject-*` 脚本：这些脚本会把规则追加在当前末尾，而 `inject-style-into-*` 会从 `[STYLE ANCHOR v1]` 起截断到结尾，两者顺序不当会互相删除规则块。收口脚本可一次性保证顺序、内容和幂等性。
- “所有素材”按视觉素材处理：character、scene、prop、costume、age、other 共 312 条；voice 等 6 条非视觉资产不套用人脸和宋代视觉规则。
- 对照项目当前没有 running/queued 任务，但删除脚本仍实现停止活动任务的完整流程，防止后续重复执行时产生孤儿任务。
- 写入量约 1052 条提示词，时间复杂度 O(n)；用 `tx` 包住主要批量更新，避免部分成功导致状态不一致。

## 目录结构
```text
d:/global/infinite-creation/
├── lib/
│   └── core/
│       └── prompts.js
│           # [MODIFY] 新增并导出 SONG_VISUAL_RULES，内容沿用现有 [SONG VISUAL v1] 规则：宋代 960–1279、低饱和宋代配色、直领对襟褙子/百迭裙/圆领袍/直裰、木构建筑与竹篱格窗、宋代道具、禁止其他朝代和现代元素。
├── scripts/
│   ├── inject-song-visual.mjs
│   │   # [MODIFY] 改为从 prompts.js 导入 SONG_VISUAL_RULES，删除本地重复 BLOCK 定义，保持原有 dry-run、force-locked 行为。
│   ├── finalize-photo-style.mjs
│   │   # [NEW] 收口脚本。接收原项目 ID，规范化所有视觉素材和视频提示词，替换正文中的 AI 漫剧风格全文，统一追加三条规则块，更新 project.style，重写 context/style.md，清空旧产物并标记 pending。
│   └── delete-project-hard.mjs
│       # [NEW] 硬删除脚本。接收对照项目 ID，停止 running/queued 任务，调用 Projects.remove，调用 fs.rmSync 删除 projectDir。
├── data/
│   └── projects/
│       ├── 1b951fb2-062e-4d82-856e-bc20ecacd670/
│       │   # [MODIFY] 原项目数据。更新 assets、shots、projects.style，并重写 context/style.md。
│       │   └── context/
│       │       # [MODIFY] style.md 删除“AI 漫剧，非照片级写实”段落，改为照片级 3D + 宋代视觉 + 人物质感硬规则。
│       └── 32fc0976-6ed8-4ca9-afce-811986868642/
│           # [DELETE] 照片级 3D 对照项目。删除数据库行及磁盘项目目录。
```

## 执行与验证要点
- `finalize-photo-style.mjs` 的块剥离使用“最早规则标记之后整体截断”的方式，前提是当前所有规则块都追加在提示词末尾，这与现有脚本行为一致；必须保留标记前的手改正文。
- 更新 `project.style` 为照片级 3D 规范风格串，与现有 `migrate-project-style.mjs` 中 `NEW_STYLE` 及对照项目当前风格一致。
- `context/style.md` 应包含英文照片级风格锚、宋代视觉说明、人物真实感硬规则，并显式删除“画风校准（AI 漫剧，非照片级写实）”。
- 执行后核验：
  - 原项目 312 条视觉素材、740 条视频提示词均含三条规则块且无重复。
  - `manhuaPhrase` 计数为 0，照片级风格锚计数为 1052。
  - 旧图、旧视频路径为空，`video_prompt_used`、`prompt_used` 为空，相关条目 `status=pending`。
  - 对照项目在 `Projects.get` 与磁盘目录中均不存在。
- 最后运行 `npm test`，确认规则抽取与脚本新增未破坏现有测试。
