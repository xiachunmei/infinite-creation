import test from 'node:test';
import assert from 'node:assert';

const { CHARACTER_REALISM_RULES, getVisualAestheticContract } = await import('../lib/core/prompts.js');

test('质感规则覆盖六类实测问题', () => {
  assert.match(CHARACTER_REALISM_RULES, /FACE INDIVIDUALITY/);
  assert.match(CHARACTER_REALISM_RULES, /SKIN MATERIAL/);
  assert.match(CHARACTER_REALISM_RULES, /WARDROBE MATCHES ROLE/);
  assert.match(CHARACTER_REALISM_RULES, /NATURAL PERFORMANCE/);
  assert.match(CHARACTER_REALISM_RULES, /ENVIRONMENTAL GROUNDING/);
  assert.match(CHARACTER_REALISM_RULES, /HAIR AND FACIAL HAIR/);
});

test('视觉审美契约（国内/海外）都带上质感规则', () => {
  for (const market of ['domestic', 'overseas']) {
    const contract = getVisualAestheticContract(market);
    assert.ok(contract.includes('FACE INDIVIDUALITY'), market + ' 契约缺少质感规则');
    assert.ok(contract.includes('SKIN MATERIAL'), market + ' 契约缺少皮肤规则');
  }
});
