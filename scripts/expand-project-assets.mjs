// 批量强制扩写某个项目的素材提示词，并可切换统一视觉风格（如中世纪）。
// 用法：
//   node scripts/expand-project-assets.mjs <projectId> <style> [--regen] [--types character,scene,prop] [--directive=...] [--only-missing]
// 说明：
//   - 默认只改提示词，不动已有图；加 --regen 会清掉 image_path/prompt_used/status，
//     让后续「资产图」阶段按新提示词重出图。
//   - --only-missing 只处理尚无 prompt_rewrite 的资产，用于补跑失败项，避免重复烧 LLM。
//   - --directive 会作为 HARD USER DIRECTIVE 注入扩写 prompt，用于按小说内容/新视觉词库覆盖默认画风。
//   - 强制覆盖 prompt_locked：这是用户显式发起的批量改风格，属于有意覆盖。
//   - 扩写失败/缺 LLM 配置时逐项跳过，不中断整批。

import { loadConfig, Projects, Assets, buildPipelinePromptCacheKey, optimizeAssetImagePrompt, buildAssetPromptCache, logger } from '../lib/core/index.js';

const [projectId, ...rest] = process.argv.slice(2);
const regen = rest.includes('--regen');
const onlyMissing = rest.includes('--only-missing');
const typeArg = rest.find((s) => s.startsWith('--types='));
const directiveArg = rest.find((s) => s.startsWith('--directive='));
const directive = directiveArg ? directiveArg.slice('--directive='.length) : '';
const styleArg = rest.find((s) => !s.startsWith('--'));
const types = typeArg ? typeArg.slice('--types='.length).split(',').map((s) => s.trim()).filter(Boolean) : ['character', 'scene', 'prop'];

if (!projectId || !styleArg) {
  console.error('用法: node scripts/expand-project-assets.mjs <projectId> <style> [--regen] [--types=character,scene,prop] [--directive=...] [--only-missing]');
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

let assets = Assets.list(projectId).filter((a) => types.includes(a.category));
if (onlyMissing) assets = assets.filter((a) => !(a.params && a.params.prompt_rewrite));
console.log('项目: ' + project.name + ' | 目标风格: ' + styleArg + ' | 待扩写: ' + assets.length + ' | 重出图: ' + (regen ? '是' : '否'));

let ok = 0;
let fail = 0;
for (const a of assets) {
  const cacheKey = buildPipelinePromptCacheKey({ asset: { ...a, prompt: '' }, project: { ...project, style: styleArg } });
  try {
    const r = await optimizeAssetImagePrompt({ llm: cfg.llm, asset: a, project, style: styleArg, directive });
    const rewrite = buildAssetPromptCache({ asset: a, project, cacheKey, prompt: r.prompt, negative_prompt: r.negative_prompt });
    const patch = {
      prompt: r.prompt,
      negative_prompt: r.negative_prompt,
      params: { ...(a.params || {}), prompt_rewrite: rewrite },
    };
    if (regen) {
      patch.image_path = '';
      patch.prompt_used = '';
      patch.status = 'pending';
      patch.error = '';
    }
    Assets.update(a.id, patch);
    ok++;
    console.log('  ✓ ' + a.category + ' / ' + a.name);
  } catch (e) {
    fail++;
    logger.warn('批量扩写失败', { assetId: a.id, error: e?.message || String(e) });
    console.log('  ✗ ' + a.category + ' / ' + a.name + ' — ' + (e?.message || String(e)));
  }
}

console.log('完成：成功 ' + ok + '，失败 ' + fail + (regen ? '。已清空旧图，运行「资产图」阶段重新生成。' : '。仅提示词已更新，旧图保留。'));
