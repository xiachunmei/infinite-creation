// 存量变体市场规则修复：给 costume/age 资产的 prompt 注入/强制市场规则。
// 用法: node scripts/backfill-variant-market.mjs <projectId> [--apply]
//   - 缺省 dry-run，只打印统计；--apply 才写库。
//   - 只改 prompt 正文，保留 prompt_used：现有渲染待办靠 prompt !== prompt_used 判定，
//     保留 used 即自动进入「提示词已变更，需重出图」队列，不删已有图。
//   - 幂等：已含 [MARKET LOCK: East Asian] 的资产跳过，不重复追加。

import { Projects, Assets } from '../lib/core/index.js';
import { enforceVariantMarketRule, getDramaMarket } from '../lib/core/prompts.js';

const [projectId, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!projectId) {
  console.error('用法: node scripts/backfill-variant-market.mjs <projectId> [--apply]');
  process.exit(1);
}
const project = Projects.get(projectId);
if (!project) throw new Error('项目不存在：' + projectId);
const market = getDramaMarket(project);

const stats = { total: 0, changed: 0, skipped: 0, sample: [] };
for (const a of Assets.list(projectId).filter((x) => x.category === 'costume' || x.category === 'age')) {
  stats.total++;
  const old = String(a.prompt || '');
  const next = enforceVariantMarketRule(old, market);
  if (next === old) { stats.skipped++; continue; }
  stats.changed++;
  if (stats.sample.length < 5) stats.sample.push(`${a.category}/${a.name}`);
  if (apply) Assets.update(a.id, { prompt: next });
}

const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 项目: ${project.name} | 市场: ${market}`);
console.log(`${mode} 变体资产 ${stats.total} | 需修复 ${stats.changed} | 已合规 ${stats.skipped}`);
if (stats.sample.length) console.log(`${mode} 样例: ${stats.sample.join('、')}`);
if (!apply) console.log('预览未写库。确认后加 --apply，再去跑「资产图」阶段重做变体。');
