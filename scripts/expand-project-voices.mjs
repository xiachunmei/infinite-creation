// 批量按人物性格扩写音色提示词。
// 用法：
//   node scripts/expand-project-voices.mjs <projectId> [--regen] [--names Poppy,Wren]
// 说明：
//   - 从 bible.md 提取每个角色的完整档案（性格/口音/说话习惯），结合 voice_desc 扩写：
//       voice_description（写回 asset.voice_desc，design_voice 直接消费）
//       text（8–15 词英文自我介绍，写入 params.voice_prompt_rewrite.text）
//   - 默认只改提示词；加 --regen 会清掉 voice_ref/voice_desc_used，让「音色」阶段重做样本。
//   - voice_desc_used 会被清空，因此即使不加 --regen，只要跑音色阶段也会识别为需重做。
//   - 扩写失败逐项跳过，不中断整批。

import { loadConfig, Projects, Assets, logger, characterBibleBlock, buildVoiceCacheKey, getCachedVoicePrompt, optimizeCharacterVoice, buildVoiceRewriteCache } from '../lib/core/index.js';

const [projectId, ...rest] = process.argv.slice(2);
const regen = rest.includes('--regen');
const nameArg = rest.find((s) => s.startsWith('--names='));
const names = nameArg ? nameArg.slice('--names='.length).split(',').map((s) => s.trim()).filter(Boolean) : null;

if (!projectId) {
  console.error('用法: node scripts/expand-project-voices.mjs <projectId> [--regen] [--names=Poppy,Wren]');
  process.exit(1);
}

const cfg = loadConfig();
if (!cfg?.llm?.baseUrl) {
  console.error('未配置 LLM（llm.baseUrl），无法扩写');
  process.exit(1);
}

const project = Projects.get(projectId);
if (!project) {
  console.error('项目不存在: ' + projectId);
  process.exit(1);
}

let assets = Assets.list(projectId).filter((a) => a.category === 'character');
if (names) assets = assets.filter((a) => names.some((n) => a.name.includes(n)));
const bible = String(project.context?.bible || '');
console.log('项目: ' + project.name + ' | 待扩写角色: ' + assets.length + ' | 重做样本: ' + (regen ? '是' : '否'));

let ok = 0;
let fail = 0;
for (const a of assets) {
  const cacheKey = buildVoiceCacheKey({ asset: a, project, bibleBlock: characterBibleBlock(bible, a.name) });
  let payload = getCachedVoicePrompt(a, cacheKey);
  if (!payload) {
    try {
      payload = await optimizeCharacterVoice({ llm: cfg.llm, asset: a, project, bible });
      ok++;
    } catch (e) {
      fail++;
      logger.warn('音色扩写失败', { assetId: a.id, error: e?.message || String(e) });
      console.log('  ✗ ' + a.name + ' — ' + (e?.message || String(e)));
      continue;
    }
  }
  const rewrite = buildVoiceRewriteCache({ asset: a, project, cacheKey, text: payload.text, voice_description: payload.voice_description });
  const patch = {
    voice_desc: payload.voice_description,
    // voice_desc_used 清空 → 音色阶段识别为「声音限制已变更」自动重做
    voice_desc_used: '',
    params: { ...(a.params || {}), voice_prompt_rewrite: rewrite },
  };
  if (regen) {
    patch.voice_ref = '';
    patch.audio_path = '';
    patch.status = 'pending';
    patch.error = '';
  }
  Assets.update(a.id, patch);
  console.log('  ✓ ' + a.name + ' → ' + payload.voice_description.slice(0, 70) + '…');
}

console.log('完成：成功 ' + ok + '，失败 ' + fail + '。运行「音色」阶段按新提示词重做样本。');
