---
name: style-change-auto-invalidate-assets
overview: 新增项目级开关"画风变更自动重出"：项目设置里默认关闭；开启后，仅当保存时画面风格实际变化，清空该项目生成类角色/场景/道具图与音色样本的 DB 引用和缓存，使下次手动运行资产图/音色阶段时重新生成。
todos:
  - id: verify-field-chain
    content: 使用 [subagent:code-explorer] 复核新项目字段从数据库到设置弹窗的完整调用链
    status: completed
  - id: db-and-whitelist
    content: 在 db.js 与 shot-write.js 增加项目布尔字段及旧库迁移
    status: completed
    dependencies:
      - verify-field-chain
  - id: invalidation-helper
    content: 新增 style-invalidation.js，实现生成图与音色样本失效逻辑
    status: completed
    dependencies:
      - db-and-whitelist
  - id: patch-wiring
    content: 在 PATCH 项目保存流程中按画风变化与开关状态触发失效
    status: completed
    dependencies:
      - invalidation-helper
  - id: settings-switch
    content: 在项目设置弹窗新增默认关闭的自动重出开关
    status: completed
    dependencies:
      - patch-wiring
  - id: tests-verify
    content: 新增测试并运行验证默认关闭、画风变化与数据保护行为
    status: completed
    dependencies:
      - settings-switch
---

## 用户要求
- 在项目设置里新增一个开关：**画风变更自动重出图与音色**，默认关闭。
- 每个项目单独控制，只影响当前项目。
- 当且仅当保存项目设置时画面风格实际发生变化，且该开关开启，才触发失效处理。
- 失效内容：角色、场景、道具的旧图与生成状态；音色的参考音频、样本音频与缓存状态。
- 只清数据库引用和状态，不删除磁盘上的图片或音频文件。
- 不自动启动渲染任务；用户下次手动运行「资产图」「音色」阶段时按新画风重做。

## 产品概览
- 项目设置页多一个布尔开关，用户可明确控制画风切换后是否让已有生成物失效。
- 保存画风后，如果满足条件，资产图与音色样本会被标记为待重做，界面后续阶段统计与生成流程自然识别为缺口。

## 核心功能
- 项目级开关持久化，默认关闭。
- 画风变化检测：仅 `style` 字段实际变化时触发。
- 生成类资产图失效：清空 `image_path`、`prompt_used`、`status`、`error` 与提示词扩写缓存。
- 音色样本失效：清空 `voice_ref`、`audio_path`、`status`、`error`、`voice_desc_used` 与音色扩写缓存。
- 保护用户上传资产与手写提示词：不处理 `source=uploaded`，不覆盖 `prompt_locked` 的文本。


## 技术栈
- 现有项目栈：Next.js API Routes、React 项目设置弹窗、SQLite/PostgreSQL 双驱动 `lib/core/db.js`。
- 新增逻辑全部沿用现有 DB 对象、API 白名单、Stage 扩写链路与 UI 组件模式；不引入新框架或新依赖。

## 实现方式
- 新增项目字段 `auto_regenerate_on_style_change`，默认 `false`。
- 数据库层增加列、迁移、读取布尔化、创建与更新写入。
- API 白名单增加该布尔字段，使 PATCH 能接收。
- PATCH 保存项目时：
  - 读取旧项目。
  - 通过 `pickProjectFields()` 校验并得到 patch。
  - 先保存项目设置。
  - 若 `style` 实际变化，且旧值或本次 patch 中开关为开启，则调用独立 helper 做批量失效。
- 失效 helper 独立成模块，便于测试，避免在 route 里堆 DB 更新逻辑。

### 关键决策
- **默认关闭**：这是破坏性更强的生成物失效行为，默认关能避免误伤存量项目。
- **只清 DB 引用，不删文件**：符合用户选项"只清旧图，下次阶段重出"，降低不可逆风险。
- **不自动启动任务**：ComfyUI 与 LLM 不能同时跑，自动触发会引入任务队列、GPU 占用和并发冲突；手动跑阶段更稳。
- **同时清音色**：用户明确要求画风变化后资产图与音色样本一起失效。
- **保护上传资产与手写提示词**：上传素材不是模型生成物；`prompt_locked` 是用户权威提示词，不能被流水线改写。

## 执行细节
- `styleChanged` 判断使用字符串化后的旧 `style` 与 patch 中的 `style`，避免 `undefined` 与空串误判。
- 若本次 PATCH 同时设置开关和画风，以本次 patch 中的开关值为准；若未传开关，则用旧项目值。
- 跳过 `source === 'uploaded'` 的资产。
- 跳过 `status === 'generating'` 的资产，避免与正在跑的生成任务竞争写状态。
- 视觉资产重置：
  - `image_path: ''`
  - `prompt_used: ''`
  - `status: 'pending'`
  - `error: ''`
  - `params` 中删除 `prompt_rewrite`，保留其他参数。
- 音色资产重置：
  - `voice_ref: ''`
  - `audio_path: ''`
  - `status: 'pending'`
  - `error: ''`
  - `voice_desc_used: ''`
  - `params` 中删除 `voice_prompt_rewrite`，保留其他参数。
- 日志记录失效数量即可，不输出图片路径、音频路径等潜在敏感路径，避免日志噪音。
- 现有 `assetImageReady()` 依赖 `image_path + status + prompt_used`，清空后资产图阶段会识别为未完成。
- 现有 `expandAssetPromptsForStage()` 与 `expandVoicePromptsForStage()` 会在单独运行阶段时执行 LLM 扩写，并基于新画风生成新提示词。

## 架构设计
```text
ProjectSettingsDialog
  -> PATCH /api/projects/:id
    -> pickProjectFields 校验布尔字段
    -> Projects.update 保存 style 与开关
    -> 若 style 变化且开关开启
      -> invalidateStyleDerivedAssets(projectId)
        -> Assets.list
        -> Assets.update 视觉资产为 pending
        -> Assets.update 音色资产为 pending

用户手动运行资产图/音色阶段
  -> stages.js 阶段入口先做 LLM 扩写
  -> 渲染阶段按新 prompt 重出图/音色
```

## 目录结构
```text
project-root/
├── lib/
│   ├── core/
│   │   ├── db.js
│   │   │   # [MODIFY] projects 表新增 auto_regenerate_on_style_change 列；迁移旧库；toProject 布尔化；create/update 写入该字段；保持其他字段兼容。
│   │   ├── shot-write.js
│   │   │   # [MODIFY] PROJECT_BOOL_FIELDS 增加 auto_regenerate_on_style_change，使 PATCH 与创建接口能接受该字段。
│   │   └── style-invalidation.js
│   │       # [NEW] 导出 invalidateStyleDerivedAssets(projectId)。只处理生成类资产图与音色样本，跳过上传资产、生成中任务与手写 prompt，不清磁盘文件。
│   └── agent/
│       └── stages.js
│           # [MODIFY] 无需新增自动任务；只需确保现有单独阶段扩写链路能消费被清空的资产状态。若验证发现音色状态仍被旧 voice_desc_used 卡住，则补最小修正。
├── app/
│   ├── api/projects/[id]/route.js
│   │   # [MODIFY] PATCH 读取旧项目，保存新 patch 后判断画风变化与开关状态，调用失效 helper；失败时返回清晰错误。
│   └── studio/components/ProjectSettingsDialog.jsx
│       # [MODIFY] 新增 autoRegenerateOnStyleChange 状态、初始化、Switch 控件与 PATCH 提交字段。文案说明不会删除文件、不会自动启动任务。
└── tests/
    └── style-invalidation.test.mjs
        # [NEW] 覆盖默认关闭、画风未变不触发、画风变化触发、仅开关变化不触发、上传资产保留、prompt_locked 文本保留、音色字段清空。
```

## 关键接口
```text
invalidateStyleDerivedAssets(projectId: string): { visual: number, voice: number, skipped: number }
```


## SubAgent
- **code-explorer**
  - Purpose: 实施前快速复核项目字段从 DB、API 白名单、PATCH 路由到设置弹窗的完整调用链，并确认没有遗漏的写入口。
  - Expected outcome: 输出精确文件清单与字段命名确认，避免新开关在某一层被白名单或 SQL 写入遗漏。
