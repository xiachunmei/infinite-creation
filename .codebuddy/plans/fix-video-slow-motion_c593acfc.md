---
name: fix-video-slow-motion
overview: 修复视频"慢动作/时长硬拉长"问题：已确认视频实际时长与 shot.duration 一致、fps 正常，根因是分镜时长与 sub_shots 时间轴被写得过长（平均 7.6s），少量动作摊薄。方案为纠正生成规则 + 迁移项目 1b951fb2 第 1-4 章现有数据并重渲染。
todos:
  - id: audit-duration-rules
    content: 用[subagent:code-explorer]复核时长规则触达点
    status: completed
  - id: tighten-duration-rules
    content: 用[skill:skill-creator]更新h3 skill并收紧agent-loop规则
    status: completed
    dependencies:
      - audit-duration-rules
  - id: build-duration-migration
    content: 新增视频时长迁移脚本的dry-run与备份
    status: completed
    dependencies:
      - audit-duration-rules
  - id: migrate-and-rerender
    content: 应用迁移并重渲染第1-4章视频
    status: completed
    dependencies:
      - tighten-duration-rules
      - build-duration-migration
  - id: verify-duration-tests
    content: 新增测试并运行pnpm test
    status: completed
    dependencies:
      - tighten-duration-rules
      - build-duration-migration
  - id: final-duration-audit
    content: 用[subagent:code-explorer]最终复核残留
    status: completed
    dependencies:
      - migrate-and-rerender
      - verify-duration-tests
---

## User Requirements
把视频里像 0.5 倍速、动作被硬拉长的观感修掉。已确认不是播放器或合成阶段主动慢放，而是镜头时长与提示词时间轴本身写得过长。

## Product Overview
保持现有视频生成流程、H3 参考标记、已加入的 Art style / 宋代视觉 / 风格锚定块不变，只收紧镜头时长规则，并清理当前项目第 1-4 章已保存的过长时长，使视频以自然速度播放，不再把简单动作摊成 7-10 秒。

## Core Features
- 分镜时长按内容自然节奏计算，简单动作压到约 2-4 秒，不再默认用满 4-10 秒。
- 视频提示词时间轴同步缩短，避免 0-3s / 3-6s / 6-10s 这种摊薄式写法。
- 当前项目第 1-4 章 47 个镜头迁移到更合理时长，并触发重渲染。
- 保留 `__MINIMAX_H3_REF_N__` 参考标记、Art style 开头、`[SONG VISUAL v1]` 与 `[STYLE ANCHOR v1]` 末尾块、历史审计记录。
- 迁移前备份，迁移中 dry-run，迁移后校验无超长残留、时间轴一致、参考标记数量不变。


## Tech Stack Selection
- 沿用现有栈：Node.js ESM、SQLite、现有 `Shots` / `withWriteContext` 仓储、Markdown skill、pnpm/node:test。
- 不新增依赖，不改数据库结构，不改 API 路由、工具名、H3 工作流结构。

## Implementation Approach
采用“规则收紧 + 一次性数据迁移 + 重渲染验证”：

1. 规则层：收紧 `lib/agent/agent-loop.js` 里分镜时长硬规则，禁止为了凑满时长而 padding；明确“动作镜头优先取满足内容的最短时长”“简单动作 2-4 秒”“只有对白或连续复杂动作才增加时间”。
2. Skill 层：用 [skill:skill-creator] 更新 `skills/h3-prompt-writing/SKILL.md`，把“4–10 seconds”从建议用满改成“只是允许范围，不鼓励用满”，要求时间轴按动作密度分配。
3. 数据层：新增一次性脚本，对项目 `1b951fb2-062e-4d82-856e-bc20ecacd670` 第 1-4 章 47 个镜头计算更短的自然时长，重建 `sub_shots` 时间轴，并等比改写 `video_prompt` 中的时间区间。
4. 重渲染：清空 `video_prompt_used`，让 dirty 检测识别提示词变化；第 1-4 章需重新生成视频。若自动识别不完整，使用 `generate_chapter_videos(force=true)` 按章强制重跑。
5. 不采用 ffmpeg 直接提速：现有实测 video duration 与设定时长一致、fps=24 正常；直接 ffmpeg 提速会导致对白音高失真、与 `sub_shots` 不一致。

Key trade-off：重渲染 47 个镜头成本高，但这是让现有 4 章真正摆脱慢动作的唯一可靠方式；规则层修改只保证后续生成不再复发。

## Implementation Notes (Execution Details)
- H3 渲染直接使用 `wfParams.seconds = shot.duration || 5`，因此时长必须从 shot 数据与分镜提示词源头修。
- `SHOT_DURATION_MIN=1`、`SHOT_DURATION_MAX=10`，短时长合法；迁移目标建议 2-5 秒，最高不超过 6 秒。
- 迁移脚本必须：
  - 只读探查并 dry-run 输出每章命中数、旧时长分布、预计新时长分布。
  - 使用 `VACUUM INTO` 做 SQLite 一致性备份。
  - 通过 `Shots.update` 与 `withWriteContext` 写入，不裸写 SQL，保留 change_logs。
  - 保留 `video_prompt` 里的全部 `__MINIMAX_H3_REF_N__` 标记、Art style 开头、`[SONG VISUAL v1]`、`[STYLE ANCHOR v1]`。
  - 幂等：再次执行时不应重复压缩时间轴。
- 时间轴改写需处理整数与小数秒，如 `0-2s`、`2-4.5s`；新区间必须单调递增、终点等于新 duration。
- 校验输出应包括：47/47 duration 不超过阈值、`sub_shots` 总时长一致、`video_prompt` 时间区间一致、参考标记数量未变、`video_prompt_used=''` 触发重渲染。
- 日志复用现有 `logger` 与脚本 stdout 摘要，不打印大段提示词全文，避免日志噪声。

## Architecture Design
当前链路：

- Agent 任务提示词 → 分镜 `duration` 与 `sub_shots`
- `sub_shots` → `h3-prompt-writing` skill 写出 `video_prompt`
- `shot.duration` → `generate_shot_video` 的 `seconds`
- H3 → 分镜视频 → ffmpeg 仅做 24fps 归一化与拼接

修改点集中在链路前端的“时长规划规则”和“已保存的 shot 数据”，不触碰 H3 工作流与 ffmpeg 合成逻辑。

## Directory Structure
```text
d:/global/infinite-creation/
├── lib/
│   └── agent/
│       └── agent-loop.js
│           # [MODIFY] 收紧分镜时长规则：禁止 padding、简单动作 2-4s、按内容自然节奏取最短合理时长；同步修改中英文任务提示词分支。
├── skills/
│   └── h3-prompt-writing/
│       └── SKILL.md
│           # [MODIFY] 用 [skill:skill-creator] 改写时长条款：4-10s 只是边界而非目标；时间轴按动作密度分配；禁止把简单动作摊薄到多秒。
├── scripts/
│   └── fix-video-duration.mjs
│           # [NEW] 一次性迁移脚本：支持 --dry-run/--apply；备份 SQLite；扫描项目 1b951fb2 第1-4章 47 镜头；压缩 duration/sub_shots/video_prompt 时间轴；保留风格块与 H3 参考标记；校验残留。
├── tests/
│   └── video-duration.test.mjs
│           # [NEW] 回归测试：断言 agent-loop 与 h3 skill 不再鼓励用满 4-10s，包含自然速度/禁止 padding 规则；校验迁移脚本纯函数的时间轴压缩逻辑。
├── data/
│   ├── backups/
│   │   └── video-duration-fix-<timestamp>/
│   │       # [NEW] 迁移前 SQLite 一致性快照，由 VACUUM INTO 生成。
│   └── ic.db
│       # [MODIFY via migration] shots 表中项目 1b951fb2 第1-4章 duration/sub_shots/video_prompt/video_prompt_used 更新；不改表结构。
└── data/projects/1b951fb2-062e-4d82-856e-bc20ecacd670/
    └── shots/*.mp4
        # [REGENERATE] 第1-4章视频需按新 prompt 重渲染，旧候选由 change_logs 与备份保留可追溯。
```


## Agent Extensions
### Skill
- **skill-creator**
  - Purpose: 指导更新 `skills/h3-prompt-writing/SKILL.md`，把视频时长与时间轴规则写成明确、可执行、可测试的 skill 指令。
  - Expected outcome: skill 不再鼓励用满 4-10 秒，而是要求按内容自然节奏取最短合理时长，并禁止把简单动作摊薄成慢动作。

### SubAgent
- **code-explorer**
  - Purpose: 执行前复核所有时长规则触达点，执行后只读复核规则文档、项目 shot 数据与迁移残留。
  - Expected outcome: 产出精确文件清单、旧规则残留、47 个镜头时长与时间轴校验结果，确认没有遗漏慢动作诱因。
