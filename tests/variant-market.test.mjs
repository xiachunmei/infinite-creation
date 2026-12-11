import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ic-variant-market-'));
process.env.IC_DATA_DIR = TMP;

const core = await import('../lib/core/index.js');
const { Projects, Assets } = core;
const { enforceVariantMarketRule, EAST_ASIAN_FACE_WARDROBE_RULE } = await import('../lib/core/prompts.js');

test.after(() => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {} });

test('enforceVariantMarketRule：国内项目替换西式服饰/面孔词汇并追加东亚规则锁', () => {
  const west = 'Keep the Western/European-American face unchanged; change the outfit to a denim jacket, leather jacket, jeans and sneakers.';
  const out = enforceVariantMarketRule(west, 'domestic');
  assert.ok(!/denim jacket|leather jacket|jeans|sneakers|Western\/European-American/i.test(out), '西式词汇应被替换');
  assert.match(out, /Chinese indigo cotton jacket/);
  assert.match(out, /\[MARKET LOCK: East Asian/i);
  assert.match(out, /东亚面部结构/);
});

test('enforceVariantMarketRule：幂等，已加锁不重复追加', () => {
  const once = enforceVariantMarketRule('a man in a denim jacket', 'domestic');
  const twice = enforceVariantMarketRule(once, 'domestic');
  assert.equal(twice, once);
  assert.equal((twice.match(/\[MARKET LOCK: East Asian/g) || []).length, 1);
});

test('enforceVariantMarketRule：海外项目原样返回，空值原样返回', () => {
  const west = 'Keep the Western face, denim jacket and jeans unchanged.';
  assert.equal(enforceVariantMarketRule(west, 'overseas'), west);
  assert.equal(enforceVariantMarketRule('', 'domestic'), '');
});

test('change_outfit / change_age：显式西式 prompt 经市场规则函数被强制', () => {
  const explicit = 'A close-up in a business suit with a blazer and blue eyes.';
  const out = enforceVariantMarketRule(explicit, 'domestic');
  assert.ok(!/business suit|blazer/i.test(out), '显式 prompt 的西式服饰也应被替换');
  assert.match(out, /Chinese formal robe|Chinese long gown/);
});
