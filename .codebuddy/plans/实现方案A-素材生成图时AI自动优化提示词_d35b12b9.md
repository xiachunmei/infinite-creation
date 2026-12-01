---
name: 实现方案A-素材生成图时AI自动优化提示词
overview: 在用户手动点「生成图」时，先用 LLM 按 image-prompt-writing skill 把素材 description 扩写成高质量英文提示词并缓存到 params，再交给 ComfyUI 渲染；不改数据库 schema、不改前端表单，失败自动回退。
todos:
  - id: verify-chain
    content: 使用 [subagent:code-explorer] 复核素材生成提示词链路
    status: completed
  - id: create-asset-prompt
    content: 新建 asset-prompt.js 实现 LLM 改写与缓存签名
    status: completed
    dependencies:
      - verify-chain
  - id: export-core
    content: 在 core/index.js 导出改写模块接口
    status: completed
    dependencies:
      - create-asset-prompt
  - id: modify-generate-route
    content: 改造生成 API，前置调用改写并合并 params
    status: completed
    dependencies:
      - export-core
  - id: consume-rewrite
    content: 调整 tools.js 使用改写后的 negative prompt
    status: completed
    dependencies:
      - modify-generate-route
  - id: frontend-toast
    content: 前端 regenImage 显示 AI 优化提示
    status: completed
    dependencies:
      - modify-generate-route
  - id: tests-verify
    content: 补充测试并运行全量测试验证回退
    status: completed
    dependencies:
      - consume-rewrite
      - frontend-toast
---


## 用户需求
用户认为素材库中人物脸部描述、衣服描述过于简单，导致生成的角色素材图质量低。用户明确选择方案 A：只在用户手动生成素材图片时介入 AI 优化提示词，把简单描述扩写成高质量英文图片提示词；不新增数据库字段，不改素材表单，不改已有存储语义；LLM 失败时回退原流程，不能阻断出图。

## 核心功能
- 手动点素材库「生成图片」时，如果用户没有手填提示词，且素材自身没有已保存提示词，则用素材描述生成高质量英文提示词和 negative_prompt。
- 复用项目已有的 `image-prompt-writing` skill 思路与 `music-caption.js` 的「生成前 LLM 改写 + params 缓存 + 失败回退」模式。
- 改写结果缓存到素材 `params.prompt_rewrite`，源描述未变时复用，避免每次重复调用 LLM。
- 用户显式填写的 prompt 或素材已保存的 prompt 优先，不被 AI 改写覆盖。
- 前端提示本次是否已完成 AI 优化，便于用户确认效果。



## Tech Stack Selection
沿用项目现有技术栈与模块边界：
- 后端：Next.js App Router API + Node.js ES Modules。
- 核心层：`lib/core` 负责 LLM 与 skill 文本处理，`assets.params` JSON 负责缓存，不新增表字段。
- Agent 层：`lib/agent/tools.js` 负责最终提示词优先级选择，继续复用现有 `runWorkflow` 渲染链路。
- 前端：Studio React 页面只做最小 toast 文案提示，不改表单结构。
- 复用能力：`llmChat` / `extractJson`、`buildAssetPromptMessages`、`image-prompt-writing/SKILL.md`、`music-caption.js` 模式。

## Implementation Approach
在生成 API 路由层、提交渲染 Job 之前完成一次 LLM 改写。这样做的原因是渲染 Job 明确设置了 `llmDisabled: true`，不能把 LLM 调用放进渲染过程，否则会和 ComfyUI 抢显存。

数据流：
```mermaid
flowchart LR
  A[AssetsPage 点击生成图] --> B[generate API 路由]
  B --> C{已有显式 prompt 或素材 prompt?}
  C -- 是 --> D[保留原 prompt]
  C -- 否 --> E[读取 description/name/category/style]
  E --> F[asset-prompt.js 调 LLM + skill 扩写]
  F --> G[缓存到 params.prompt_rewrite]
  G --> H[startAssetImageJob]
  D --> H
  H --> I[hGenerateAssetImage / hEditAssetImage]
  I --> J[runWorkflow -> ComfyUI]
```

关键决策：
- 只在「无显式 prompt 且无素材 prompt」时改写，保护 `prompt_locked` 和用户手写内容。
- 改写结果写入 `params.prompt_rewrite`，不改 assets 表结构；源描述/名称/分类/风格变化后自动失效重算。
- 只使用 `image-prompt-writing` 作为事实来源，不引入 `sd-asset-engine` 的中文套装格式，避免与项目实际 Qwen/Krea 工作流冲突。
- LLM 超时、JSON 解析失败、空结果都回退到原 `fallbackAssetPrompt`，并返回 `optimized:false`，保证生成不中断。
- 批量生成和阶段调度路径不在本次改动范围内，用户已接受先验证手动生成入口。

## Implementation Notes
- 必须在 `startAssetImageJob` 之前调用 LLM；`job-runner.js:272-275` 的渲染 Job 是 `llmDisabled: true`。
- 生成 API 当前会用 `{ mode, prompt, reference_image_path, ratio, resolution }` 整体覆盖 `params`；改动时必须改成 `{ ...(a.params || {}), ... }`，否则会冲掉 `prompt_rewrite` 缓存。
- 如果用户显式传 prompt 或素材已有 prompt，要清理旧的 `params.prompt_rewrite`，避免 `hEditAssetImage` 误用旧的 negative_prompt。
- `hGenerateAssetImage` 与 `hEditAssetImage` 都使用 `asset.prompt || args.prompt || fb.prompt`；本次只需要在二者都补充 `params.prompt_rewrite.negative_prompt` 作为 negative 兜底，prompt 本身通过 API 的 `args.prompt` 传入即可。
- LLM 调用频率：每个素材每次描述变化最多一次；命中缓存时零 LLM 调用。瓶颈是首次改写等待，可用较长 timeout 并在失败时快速回退。
- 日志沿用现有 `logger.warn`，只记录素材 id 与失败原因，不打印完整 LLM 响应或用户描述。

## Architecture Design
- `lib/core/asset-prompt.js`：新增纯服务端改写模块，负责读取 skill、构造 messages、调用 LLM、解析 JSON、返回结果。
- `app/api/projects/[id]/assets/[aid]/generate/route.js`：编排层，判断是否改写、读缓存、调用改写、合并写回 params、启动渲染 Job。
- `lib/agent/tools.js`：消费层，确保改写后的 negative_prompt 能被最终渲染使用，并在完成后记录 `prompt_used`。
- `studio/src/pages/AssetsPage.jsx`：反馈层，读取响应中的 `optimized` 字段，给用户一行 toast 提示。

## Directory Structure
```text
d:/global/infinite-creation/
├── lib/
│   ├── core/
│   │   ├── asset-prompt.js  # [NEW] 素材图片提示词 AI 改写模块。读取 image-prompt-writing skill，调用 llmChat 生成 {prompt, negative_prompt}；包含缓存签名生成、JSON 解析校验、一次重试和失败抛错。
│   │   └── index.js         # [MODIFY] 导出 asset-prompt.js 中的 optimizeAssetImagePrompt / buildAssetPromptCacheKey，供 API 路由使用。
│   └── agent/
│       └── tools.js         # [MODIFY] hGenerateAssetImage 与 hEditAssetImage 在 negative_prompt 选择时读取 asset.params.prompt_rewrite.negative_prompt；确保改写结果进入最终 ComfyUI 参数。
├── app/
│   └── api/projects/[id]/assets/[aid]/generate/
│       └── route.js         # [MODIFY] 生成前判断是否改写；命中缓存或调用 LLM；合并写回 params.prompt_rewrite；传递优化后 prompt 给 startAssetImageJob；响应增加 optimized 标志。
└── studio/src/pages/
    └── AssetsPage.jsx       # [MODIFY] regenImage 读取响应 optimized，toast 中提示「已按 skill 优化提示词」；不改表单、不改字段。
```

## Key Code Structures
```js
// lib/core/asset-prompt.js
export function buildAssetPromptCacheKey({ asset, project }): string;
export async function optimizeAssetImagePrompt({ llm, asset, project }): Promise<{ prompt: string, negative_prompt: string }>;
```

```js
// assets.params.prompt_rewrite 缓存结构
{
  source_description: string,
  source_name: string,
  source_category: string,
  source_style: string,
  prompt: string,
  negative_prompt: string,
  at: string
}
```

## Verification
- 手动生成无 prompt 的人物素材：应调用 LLM，ComfyUI 收到英文结构化 prompt，响应 `optimized:true`。
- 再次原样生成：命中缓存，不重复调用 LLM。
- 修改 description 后生成：缓存签名变化，重新改写。
- 用户已填 prompt 或素材已有 prompt：不改写，不覆盖原 prompt，并清理旧缓存。
- LLM 失败：记录 warn，回退原始 prompt/fallback，不阻断生成。
- 跑 `npm test`，确认新增测试通过，现有 2 个既有 15s 时长相关失败不扩大。



## SubAgent
- **code-explorer**
  - Purpose: 复核素材库描述字段、手动生成图 API、渲染 Job、提示词组装与 skill 机制的真实调用链，避免计划遗漏关键消费点。
  - Expected outcome: 确认改动集中在 `asset-prompt.js`、生成 API、`tools.js` 与最小前端提示，明确 `llmDisabled` 与 `prompt_locked` 约束。

