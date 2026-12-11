import test from 'node:test';
import assert from 'node:assert';

const { getEraDirective, buildAssetPromptMessages } = await import('../lib/core/prompts.js');

const ERA = '宋朝（Song Dynasty, 960–1279）：宋代市井与乡村生活，低饱和宋式色调；服饰用宋制——女子直领对襟褙子、百迭裙/旋裙，男子圆领袍、直裰；建筑为宋代木构民居、竹篱、木窗、瓦檐；道具含点茶茶盏、粗瓷碗、竹篮、晒谷架、油灯。禁止其他朝代与现代元素';

test('getEraDirective：有朝代时生成硬指令，无朝代时为空', () => {
  const dir = getEraDirective({ context: { era: ERA } });
  assert.match(dir, /HISTORICAL ERA \(hard\):/);
  assert.match(dir, /宋朝/);
  assert.match(dir, /no anachronistic elements/);
  assert.equal(getEraDirective({ context: {} }), '');
});

test('素材扩写提示词带上朝代', () => {
  const msgs = buildAssetPromptMessages({
    type: 'character', name: '李大丫', description: '农家女', market: 'domestic', era: ERA,
  });
  assert.match(msgs[1].content, /历史年代：宋朝/);
});
