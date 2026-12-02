// 把指定项目的场景素材强制改写成中世纪风格（覆盖原描述里的维多利亚/现代元素）。
// 用法: node scripts/rewrite-scenes-medieval.mjs <projectId> [style]
import { loadConfig, Projects, Assets, buildPipelinePromptCacheKey, optimizeAssetImagePrompt, buildAssetPromptCache, logger } from '../lib/core/index.js';

const [projectId, ...rest] = process.argv.slice(2);
const style = rest.find((s) => !s.startsWith('--'))
  || 'Western European medieval fantasy, 12th-15th century, stone castles and timber halls, period-accurate medieval clothing, parchment and iron, painterly comic-drama illustration style';
if (!projectId) { console.error('用法: node scripts/rewrite-scenes-medieval.mjs <projectId> [style]'); process.exit(1); }

const cfg = loadConfig();
if (!cfg?.llm?.baseUrl) { console.error('未配置 LLM'); process.exit(1); }
const project = Projects.get(projectId);
if (!project) { console.error('项目不存在'); process.exit(1); }

const directive = [
  'The source description may name a Victorian-era house, modern appliances, 20th-century objects, or a gothic modern setting.',
  'You MUST replace ALL of those period-specific details with medieval equivalents while keeping the same scene FUNCTION and composition:',
  '- Victorian/wooden house facade → stone or timber-framed medieval hall/castle wall with iron-bound oak door',
  '- modern appliances (TV, phone, electric fixtures) → period-correct medieval items (hearth, candle sconce, oil lamp, tapestry, wooden furniture)',
  '- modern clothing references → medieval tunics, cloaks, wool gowns',
  '- keep the same camera angle, time of day, light direction, left-right object placement, and the scene purpose (porch / desk / staircase / kitchen / field / roof); only swap the era',
  'Never mention Victorian, 1994, 20th century, television, or modern in the output. The result must read unmistakably 12th-15th century medieval.',
].join('\n');

const scenes = Assets.list(projectId).filter((a) => a.category === 'scene');
console.log('场景强制中世纪化: ' + scenes.length + ' 个');
let ok = 0, fail = 0;
for (const a of scenes) {
  const cacheKey = buildPipelinePromptCacheKey({ asset: { ...a, prompt: '' }, project: { ...project, style } });
  try {
    const r = await optimizeAssetImagePrompt({ llm: cfg.llm, asset: a, project, style, directive });
    const rewrite = buildAssetPromptCache({ asset: a, project, cacheKey, prompt: r.prompt, negative_prompt: r.negative_prompt });
    Assets.update(a.id, {
      prompt: r.prompt,
      negative_prompt: r.negative_prompt,
      prompt_used: '',
      params: { ...(a.params || {}), prompt_rewrite: rewrite },
    });
    ok++;
    console.log('  ✓ ' + a.name + ' → ' + r.prompt.slice(0, 80) + '…');
  } catch (e) {
    fail++;
    logger.warn('场景中世纪化失败', { assetId: a.id, error: e?.message || String(e) });
    console.log('  ✗ ' + a.name + ' — ' + (e?.message || String(e)));
  }
}
console.log('完成：成功 ' + ok + '，失败 ' + fail);
