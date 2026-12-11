import test from 'node:test';
import assert from 'node:assert/strict';

const { buildSystemPrompt } = await import('../lib/agent/agent-loop.js');
const { getSkillRoutingIndex, getSkillRoutingConfig, prefilterSkillCandidates } = await import('../lib/agent/skill-router.js');
const { loadConfig } = await import('../lib/core/config.js');

const anchor = {
  bible: 'BIBLE_UNIQUE_ANCHOR_林晚_左黑衣右木门',
  style: 'STYLE_UNIQUE_ANCHOR_ink_wash_warm_light',
  continuity: 'CONTINUITY_UNIQUE_ANCHOR_上一章钩子',
};

function ctx(contextDedupe) {
  return {
    chapter: '第1章',
    project: {
      id: 'p', name: '去重测试', style: '', drama_market: 'overseas',
      context: { ...anchor },
    },
    cfg: contextDedupe === undefined ? {} : { contextDedupe },
  };
}

test('默认配置开启上下文去重', () => {
  assert.equal(loadConfig().contextDedupe.enabled, true);
});

test('去重模式：锚点只保留一次指针，完整副本由工作集提供', () => {
  const on = buildSystemPrompt({ ctx: ctx({ enabled: true, anchors: true }) });
  const off = buildSystemPrompt({ ctx: ctx({ enabled: false }) });
  assert.match(on, /\[CONTEXT ANCHORS\]/);
  assert.ok(!on.includes(anchor.bible));
  assert.ok(!on.includes(anchor.style));
  assert.ok(!on.includes(anchor.continuity));
  for (const value of Object.values(anchor)) assert.ok(off.includes(value), '关闭去重时必须保留旧行为');
});

test('去重模式仍保留全部质量硬规则', () => {
  const prompt = buildSystemPrompt({ ctx: ctx({ enabled: true, anchors: true, catalog: true, workspace: true }) });
  for (const rule of [
    '[BLOCKING CONSISTENCY IRON RULE]',
    '[WARDROBE IRON RULE]',
    '[AGE/PERIOD IRON RULE]',
    '[SCRIPT BEFORE STORYBOARD]',
    '[CHAPTER WORKSPACE IS AUTHORITATIVE]',
    'Skill → task mapping',
    'COMBAT',
  ]) {
    assert.ok(prompt.includes(rule), '质量规则丢失：' + rule);
  }
  assert.match(prompt, /get_chapter_workspace/);
});

test('去重模式压缩技能目录并显著减小系统提示', () => {
  const on = buildSystemPrompt({ ctx: ctx({ enabled: true, anchors: true, catalog: true, workspace: true }) });
  const off = buildSystemPrompt({ ctx: ctx({ enabled: false }) });
  assert.ok(on.length < off.length - 2000, `去重后应明显变小：on=${on.length} off=${off.length}`);
  assert.match(on, /names only; use route_skills or skill\(name\) to load details/);
  assert.ok(!on.includes('Available skill catalog (summary only'));
});

test('工作集提示不再要求重复 list_assets/list_shots', () => {
  const on = buildSystemPrompt({ ctx: ctx({ enabled: true, workspace: true }) });
  const off = buildSystemPrompt({ ctx: ctx({ enabled: false }) });
  assert.match(on, /Do not immediately re-read the same information/);
  assert.ok(!off.includes('Do not immediately re-read the same information'));
});

test('打戏技能不再作为无关阶段默认项', () => {
  const index = getSkillRoutingIndex();
  const config = getSkillRoutingConfig(ctx().cfg);
  for (const name of ['sd-combat-engine', 'sd-real-engine', 'sd-xuanhuan-engine']) {
    const entry = index.skills.find((s) => s.name === name);
    assert.equal(entry.requireTrigger, true, name + ' 应要求触发词');
    assert.ok(!entry.stages.includes('script'), name + ' 不应出现在 script 阶段');
    assert.ok(!entry.stages.includes('music'), name + ' 不应出现在 music 阶段');
  }
  const comedy = prefilterSkillCandidates({ index, market: 'overseas', stage: 'storyboard', focusText: '第一章 喜剧相遇', config });
  assert.ok(!comedy.skills.some((s) => s.name === 'sd-combat-engine'));
  const combat = prefilterSkillCandidates({ index, market: 'overseas', stage: 'storyboard', focusText: '剑阵对决，狼人扑咬', config });
  assert.ok(combat.skills.some((s) => s.name === 'sd-combat-engine'));
});
