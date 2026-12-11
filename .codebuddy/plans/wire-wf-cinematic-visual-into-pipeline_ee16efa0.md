---
name: wire-wf-cinematic-visual-into-pipeline
overview: 把新建的西幻视觉词库 skill 挂进项目默认 Skill Pipeline 映射，使角色/道具/场景/换装/年龄/视频提示词节点在后续自动生成时优先加载并应用它，不改动现有技能与 ComfyUI 工作流。
todos:
  - id: wire-default-skills
    content: 在六个视觉节点 defaultSkills 末尾追加 wf-cinematic-visual
    status: completed
  - id: lock-mapping-test
    content: 补充单测锁定新映射与原主技能顺序
    status: completed
    dependencies:
      - wire-default-skills
  - id: verify-pipeline
    content: 运行测试并验证重启后的 pipeline 映射
    status: completed
    dependencies:
      - lock-mapping-test
---

## User Requirements
- 将 `d:/global/infinite-creation/skills/wf-cinematic-visual/SKILL.md` 加入项目默认 Skill Pipeline 映射。
- 使后续 Agent 在生成角色、道具、场景、换装、年龄变体和逐镜视频提示词时，能优先加载该词库。
- 不替换现有技能，不改变总流水线主技能，不改 ComfyUI 工作流。

## Product Overview
这是一次流水线技能编排配置调整：把西幻电影感视觉词库作为视觉提示词的叠加层接入默认映射，让后续生成自动带上反俗套、材质、布光、运镜、打斗和特效规则。

## Core Features
- 在视觉相关节点默认技能列表末尾追加 `wf-cinematic-visual`。
- 保留原技能顺序和 `fallback: true`，主技能仍为 `image-prompt-writing`、`h3-prompt-writing` 等。
- 补充单测锁定映射，验证重启或重扫后自动生效。
- 已生成素材、分镜和视频不受影响，只有后续重新生成的内容会应用新规则。

## Tech Stack Selection
- 现有项目栈：Node.js、Next.js 自定义服务、SQLite 技能注册表、ComfyUI 渲染工作流。
- 本次只改技能编排默认值和单测，不新增依赖，不改渲染层。

## Implementation Approach
采用项目现有的单一事实来源：`lib/shared/index.js` 中的 `SKILL_PIPELINE_NODES.defaultSkills` 推导 `defaultSkillPipeline()`，再由 `buildSystemPrompt()` 渲染成 Agent 可见的 Skill → task 映射。把新 skill 追加到六个视觉提示词节点末尾即可稳定触发，不需要修改 `novel-to-video` 正文，也不需要改关键词路由。

关键决策：
- 追加而非插入：避免抢占 `image-prompt-writing`、`h3-prompt-writing` 的主技能位置。
- 保持 `fallback: true`：映射语义为 `prefer skill(...)`，风险低；现有技能缺失或不适用时才允许替代。
- 不动 `pipeline` 节点：`pipelinePrimarySkill()` 取该节点第一个可用技能，改动会影响整个会话的主工作模式。
- 不改 ComfyUI JSON：下游只接收模型写出的 prompt 字符串，不读取 skill 文件。

Performance and reliability:
- 影响仅为相关节点的任务提示词阶段多加载一份 skill 全文，属于一次性上下文开销。
- 不会影响渲染并发、显存、工作流结构或已生成文件。
- 变更对后续所有使用默认 pipeline 配置的项目生效；已有自定义 `config.json` 覆盖时需以实际生效配置为准。

## Implementation Notes
- `server.js` 启动时会 `scanSkills()`，新目录已会被注册为 `enabled=true`；本次只需把它加入 pipeline 映射。
- 当前仓库根目录未发现 `config.json`，因此修改默认 `defaultSkills` 后即可作为生效默认配置；若部署环境通过 `IC_CONFIG` 指向外部配置且显式覆盖 `skillPipeline.nodes`，还需在外部配置对应节点追加同一技能名。
- 不修改 `KEYWORD_ROUTES`，避免一个技能被误当作整条流水线的主技能。
- 不修改项目 `style` 字段逻辑；`Custom style` 仍是用户可选的轻量方案。
- 生效提示：修改后重启服务；已有资产和镜头因幂等跳过不会自动重做，需重新写 prompt 并重生成对应素材或镜头。

## Architecture Design
- `SKILL_PIPELINE_NODES.defaultSkills` 提供节点默认技能列表。
- `defaultSkillPipeline()` 生成 `{skills, fallback:true}`。
- `loadConfig()` 合并用户配置与默认值。
- `buildSystemPrompt()` 调用 `renderPipelineSkillMap()`，把节点映射写成 Agent 的路由权威。
- Agent 在对应节点调用 `skill(name="wf-cinematic-visual")` 加载全文。
- 生成出的英文提示词进入 ComfyUI 图像或视频工作流；工作流本身无需感知 skill。

## Directory Structure
```text
d:/global/infinite-creation/
├── lib/
│   └── shared/
│       └── index.js  # [MODIFY] 在 SKILL_PIPELINE_NODES 的 character、prop、scene、costume、age、video_prompt 六个节点 defaultSkills 末尾追加 'wf-cinematic-visual'；保持原数组顺序和 fallback 默认 true。
└── tests/
    └── unit.test.mjs  # [MODIFY] 增加一组轻量断言，验证 defaultSkillPipeline() 的六个视觉节点均包含 'wf-cinematic-visual'，且 'image-prompt-writing'、'h3-prompt-writing' 仍为原有主技能位置。
```

## Verification
- 运行 `pnpm test`，确认新增断言和既有测试通过。
- 检查 `defaultSkillPipeline()` 输出中六个目标节点均包含新技能，且 `pipeline` 节点未变化。
- 重启服务或重新加载配置后，在 Agent 系统提示的 Skill → task mapping 中应看到目标节点 `prefer skill(wf-cinematic-visual)`。
