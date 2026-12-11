---
name: style-anchor-backfill-and-hard-injection
overview: 为项目 1b951fb2 的存量视频提示词与素材库提示词补写画面风格锚并标记待重生成，同时在 update_shot / update_asset 两个写入口实现方案 A：缺锚时自动注入，从源头杜绝风格丢失。
todos:
  - id: anchor-utils
    content: 在 lib/core/prompts.js 实现风格锚提取、核心词组判定与注入工具函数
    status: completed
  - id: wire-write-tools
    content: 在 tools.js 的 update_shot 与 update_asset 落库前接入注入，保留 locked 保护
    status: completed
    dependencies:
      - anchor-utils
  - id: backfill-script
    content: 新增 scripts/backfill-style-anchor.mjs，支持 dry-run 与 apply，只改提示词保留 used
    status: completed
    dependencies:
      - anchor-utils
  - id: run-backfill
    content: 对目标项目先 dry-run 核对，再 apply 补齐存量提示词并核对统计
    status: completed
    dependencies:
      - backfill-script
  - id: style-anchor-tests
    content: 新增 tests/style-anchor.test.mjs 并运行定向测试验证全绿
    status: completed
    dependencies:
      - anchor-utils
      - wire-write-tools
      - backfill-script
---

## User Requirements
用户要求对指定项目 `1b951fb2-062e-4d82-856e-bc20ecacd670` 的存量提示词做一次补齐，并从源头防止再次丢失。已确认三项选择：A 覆盖视频与素材库两个写入口；以核心锚点词组判定缺失；补齐后标记待重生成。

## Product Overview
画面风格锚已存在于项目上下文、资产图提示词与风格指南中，但 `update_shot` 写入 `video_prompt` 时模型未复述该锚，且工具层不校验，导致视频提示词缺风格、全章节运行又因"提示词非空"而跳过，问题无法自愈。本次交付两件事：一次性补齐存量并让系统自动判定需重做；在两个写入口注入缺失的风格锚。

## Core Features
- 存量补齐：扫描该项目所有分镜 `video_prompt` 与视觉类资产 `prompt`，缺锚者按当前画面风格锚补写。
- 待重生成标记：只改提示词正文、保留 `prompt_used` / `video_prompt_used` 旧值，使现有"提示词变更"判定自动生效，不删图不删视频。
- 源头防复发：写入 `update_shot` / `update_asset` 时若缺锚自动追加，已有锚不重复添加。
- 保护边界：用户锁定的手写提示词（`prompt_locked=1`）不覆盖；渲染中的输入不改；空提示词不注入；只处理视觉类资产，`voice_desc` 不涉及风格锚。
- 安全执行：修复脚本默认预览、显式执行，输出视频/资产/跳过三类统计。


## Tech Stack Selection
沿用现有工程，不引入新依赖：Node.js ES modules、SQLite 数据层 `lib/core/db.js`（`Projects / Assets / Shots`）、提示词工具集中在 `lib/core/prompts.js`、领域工具在 `lib/agent/tools.js`、脚本范式参考 `scripts/rewrite-style-deterministic.mjs`、测试用现有 `node:test`（`pnpm test`）。CLI 使用 PowerShell `node scripts/xxx.mjs`。

## Implementation Approach
**总体策略**：抽一个无副作用共享函数承担"锚点提取 + 缺失判定 + 注入"，一次性修复脚本与两个写入口共同复用，避免两处逻辑漂移。

**关键决策与取舍**：
1. 共享函数放 `lib/core/prompts.js`：纯字符串函数、无 DB/IO 依赖，可被工具层与脚本同时导入，符合现有 `fallbackVideoPrompt` 等同文件约定；不新建模块以免碎片化。
2. 判定用"核心锚点词组任一命中"而非全文匹配：项目 `project.style` 带中文括注、与 `style.md` 纯英文锚措辞不完全一致；命中任一标志性片段即视为已有，容忍措辞差异、避免重复整段追加。
3. 标记待重生成采用"只改 prompt、保留 used"：项目已有 `assetImageReady`（`lib/agent/tools.js` 第 537–539 行）与 `generate_chapter_videos`（第 2152 行）、`pendingByStage`（`lib/agent/stages.js` 第 185–189 行）都以 `prompt !== prompt_used` 判定待做。保留 used 即可零破坏地进入待重做队列，优于清空 `status` 或删文件的激进做法，也不触碰用户已生成的视频/图片。
4. 注入纯英文锚：从 `context/style.md`「总体美术」段解析，或从 `project.style` 正则去除中文括注后得到，符合视觉提示词英文契约。
5. 注入格式：`Visual style: <纯英文锚>` 追加到原文末尾、空格分隔、保留 `__MINIMAX_H3_REF_N__` 占位符顺序；空文本不注入以保留"清空即解锁"语义。
6. 脚本默认 `dry-run`，显式 `--apply` 才写库，防止误操作。

**性能与可靠性**：扫描为 O(N) 字符串匹配，无 LLM、无网络调用，万级提示词也仅毫秒级；写入口只多做一次大小写不敏感子串匹配，几乎零开销。修复可重复执行（幂等：已有锚的行跳过）。

**避免技术债**：复用现有 `keepsUserPrompt`、`IMAGE_ASSET_CATEGORIES` 与现有测试范式；不修改 `generateShotVideo` fallback、不改 `pendingByStage` 的 B 方案、不改 UI/系统提示。

## Implementation Notes
- 注入位置：`hUpdateAsset` 必须在 `keepsUserPrompt` / `imgBusy` 判定**之后**、`Assets.update` **之前**，否则会干扰 locked 判定或绕过用户手写保护；`hUpdateShot` 在 `Shots.update` 之前对 `patch.video_prompt` 注入。
- 判定短路：`style` 为空或提示词为空时直接返回原值，不注入。
- 视觉资产范围：处理 `character / scene / prop / other / costume / age`（有图片提示词的类别），排除 `voice`；`voice_desc` 不涉及风格锚。
- 锚点提取需处理 `project.style` 中的中文括注（如 `(体积光)`、`(丰富材质纹理: …)`）；纯英文锚以 `style.md` 第 4 行为准。
- 日志约定：脚本输出 dry-run/apply 统计（视频补齐数、资产补齐数、因 locked 跳过数、无需改动数），不打印完整提示词正文，避免刷屏与噪声。
- 影响范围控制：仅目标项目数据 + 两个写入口 + 共享函数；不触发全局重渲染；现有全量测试有 3 个改动前既存失败（`pickShotFields` 白名单、`update_shot` 时长归一化、`tests/unit.test.mjs`），验收以新增定向测试全绿为准。

## Architecture Design
共享工具作为唯一真源，被"在线写入"与"离线修复"两条路径复用；两者都只更新提示词正文，待重生成判定交给已有的 `prompt/used` 比较机制闭环。

```mermaid
flowchart LR
  A[style.md 英文风格锚] --> B[共享工具 ensureStyleAnchor]
  C[project.style 去括注] --> B
  B --> D[update_shot 写入口]
  B --> E[update_asset 写入口 保留 locked 保护]
  B --> F[一次性修复脚本 dry-run/apply]
  D --> G[(shots.video_prompt)]
  E --> H[(assets.prompt)]
  F --> G
  F --> H
  G --> I[保留 used 触发待重生成]
  H --> I
  I --> J[现有渲染阶段统一重跑]
```

## Directory Structure
```
d:/global/infinite-creation/
├── lib/core/prompts.js
│   # [MODIFY] 新增导出：styleAnchorPhrases(style)、extractAnchorFromStyle(style)、ensureStyleAnchor(text, style)。
│   # 职责：从 style.md 解析或 project.style 去中文括注得到纯英文锚；按逗号切片提取高区分度锚点词组；
│   # 命中任一即返回原文，否则在末尾追加 "Visual style: <锚>"；空文本/空 style 原样返回；大小写不敏感。
├── lib/agent/tools.js
│   # [MODIFY] hUpdateShot：Shots.update 前对 patch.video_prompt 调用 ensureStyleAnchor（空串除外）。
│   # [MODIFY] hUpdateAsset：在 imgBusy 延迟与 keepsUserPrompt 锁定判定之后、Assets.update 之前，
│   # 对仍在 patch 中的 prompt 调用 ensureStyleAnchor；被锁定/延迟的 prompt 不注入。
│   # 复用现有 IMAGE_ASSET_CATEGORIES / keepsUserPrompt，不新增状态字段。
├── scripts/backfill-style-anchor.mjs
│   # [NEW] 一次性存量修复脚本。参数：<projectId> [--apply]；缺省 dry-run。
│   # 流程：Projects.get 读项目 → 解析 style.md（回退 project.style 去括注）→ 扫描 Shots.list 与 Assets.list →
│   # 视觉类资产缺锚补 prompt、分镜缺锚补 video_prompt，正文末尾追加 Visual style 段 →
│   # 仅写 prompt / video_prompt，保留 prompt_used / video_prompt_used 与 status 不变 →
│   # locked 资产跳过并计数 → 输出统计。
├── tests/style-anchor.test.mjs
│   # [NEW] node:test 定向测试：纯函数缺锚/有锚/大小写/空值；项目配置化锚点词组；
│   # hUpdateShot 写入自动补锚且不改 used；hUpdateAsset 自动补锚、locked 不注入、空 prompt 不注入；
│   # 脚本 dry-run 不写库、apply 写库且保留 used 字段。沿用现有测试的临时项目 fixture 与清理约定。
└── data/projects/1b951fb2-062e-4d82-856e-bc20ecacd670/
    # [DATA] 由脚本执行产生的数据变更，非代码改动：缺锚分镜/资产提示词被补齐，
    # video_prompt_used / prompt_used 保留旧值，从而在下次渲染阶段被判定需重做。
```

## Key Code Structures
```js
// lib/core/prompts.js —— 供两个写入口与修复脚本共用的纯函数接口
export function extractAnchorFromStyle(style)            // string -> 纯英文风格锚（去中文括注、压缩空格）
export function styleAnchorPhrases(style)                // string -> string[] 核心锚点词组（逗号切片，大小写不敏感匹配用）
export function ensureStyleAnchor(text, style)           // (string, string) -> string；缺锚则在末尾追加 Visual style 段
```

