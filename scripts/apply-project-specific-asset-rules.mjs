// 项目专项素材修正：林家建筑一致性、宋代碗、人物宋制与独特脸、门槛、道具宋代合规。
// 用法: node scripts/apply-project-specific-asset-rules.mjs <projectId> [--apply]
//   - 幂等：[PROJECT SPECIFIC v1] 块存在时先剥离再按当前规则重写。
//   - 不删正文，不改 [FINAL ASSET RULES v1]，只在它前面插入专项锚。
//   - 写完 prompt_locked=1、清图与 used、status=pending，直接可重跑素材。

import { getDb, Assets } from '../lib/core/index.js';

const MARK = '[PROJECT SPECIFIC v1]';
const FINAL = '[FINAL ASSET RULES v1]';
const VISUAL = new Set(['character', 'scene', 'prop', 'costume', 'age', 'other']);

const LIN_EXTERIOR = 'LIN FAMILY HOUSE (hard, all exterior views): the same modest Northern Song scholar courtyard in every frame — low grey clay-tile pitched roof, dark brown exposed wooden posts and beams, pale lime-washed earthen walls, plain unpainted wooden lattice front door, one low stone step and a single worn wooden threshold at the entrance, low earth boundary wall, thatched chicken coop on the right and simple pig pen on the left after repair. Keep identical building proportions, roofline, wall colour, door position and palette across day/night/season variants; only lighting, weather and props may change. No ornate carved lintel, no grand manor, no different house design.';
const LIN_INTERIOR = 'LIN FAMILY HOUSE (hard, all interior views): the same modest Northern Song scholar home interior — pale lime-washed earthen walls, dark exposed timber posts and beams, small wooden lattice windows, plain octagonal table with stools, blue-grey cloth curtain to the inner room, rough ceramic vessels. Keep identical room proportions, timber colour, wall texture and window pattern across all interiors; only lighting, season and props may change. No ornate mansion, no different room architecture.';
const BOWL = 'SONG BOWL (hard): Song-dynasty utilitarian ceramic bowl — wide slightly flared mouth, shallow rounded body, small low foot ring, matte celadon-grey / dark brown / rice-white glaze, fine kiln cracks, one or two small chips, plain farm-household form. No Japanese matcha bowl shape, no modern perfect porcelain, no gold rim, no printed pattern, no readable text.';
const THRESHOLD = 'INSTALLED GATE THRESHOLD (hard): not a loose plank. A low wooden sill permanently mounted at the base of the Lin family courtyard gate, spanning between the two gate posts and flush with the stone paving; top surface polished and foot-worn by years of stepping, central crack, mud at both ends. Show short segments of the gate jamb and adjacent stone step for context. No people, no hands.';
const CHAR = 'SONG CHARACTER DESIGN (hard): wardrobe, hairstyle and accessories must be Northern Song Chinese and match social class; women in straight-collar duijin beizi with baidie/pleated skirt, plain cloth shoes, simple braids or low buns; men in round-collar robes or zhidui, scholar cap where appropriate, coarse practical cloth for commoners. Every character must have a unique role-specific face and silhouette — never reuse another character\'s facial structure, never identical idol/influencer faces. Protagonist visual priority: Li Daya must read instantly as the towering, broad-shouldered, sun-worn heroine; Lin Shiyin as the refined warm scholarly daughter; Lin Xiucai as the lean weathered poor scholar. No modern styling, no plastic airbrushed skin.';
const PROP = 'SONG PROP (hard): historically plausible Northern Song Chinese rural or market-town object only. Plain wood, bamboo, coarse cloth, rough ceramic, iron, bronze and paper; no post-Song objects, no modern packaging, no plastic, no zippers, no Japanese/Korean/Western forms. No people, no hands.';
const ITEM_FIX = {
  '花生碟': 'SONG CORRECTION: replace peanuts with roasted chestnuts and red dates; peanuts are post-Columbian and forbidden in Song scenes.',
  '窝头': 'SONG CORRECTION: this is a steamed millet/wheat cake, not a corn wotou; corn is post-Columbian and forbidden.',
  '银票': 'SONG CORRECTION: this is Song paper money (jiaozi/huizi), not a later silver certificate.',
  '老字典': 'SONG CORRECTION: this is a thread-bound Song character primer or rhyme book, not a modern dictionary.',
  '青瓷茶杯': 'SONG CORRECTION: use a Song tea bowl (jian zhan) form without a modern teacup-and-saucer set.',
  '粗陶茶杯': 'SONG CORRECTION: use a Song rough ceramic tea bowl form, not a modern cup-and-saucer set.',
};
const DESC_FIX = {
  '花生碟': '宋代待客小碟：炒栗子与红枣，不要花生。',
  '窝头': '宋代蒸粟麦饼，不要玉米窝头。',
  '银票': '宋代交子/会子纸钞，不要明清银票。',
  '老字典': '宋代线装字书/韵书，不要现代字典。',
  '旧门槛': '林家院门门洞底部已安装的旧木门槛，进出踩踏的低矮横槛，连接两侧门柱与石阶。',
  '木门槛': '林家院门门洞底部已安装的旧木门槛，进出踩踏的低矮横槛，连接两侧门柱与石阶。',
};

function anchorsFor(a) {
  const name = String(a.name || '');
  const out = [];
  if (name.includes('林家')) {
    out.push(/堂屋|绣房|灶房|窗|里屋/.test(name) ? LIN_INTERIOR : LIN_EXTERIOR);
  }
  if (name.includes('碗')) out.push(BOWL);
  if (name.includes('门槛')) out.push(THRESHOLD);
  if (a.category === 'character') out.push(CHAR);
  if (a.category === 'prop') {
    out.push(PROP);
    for (const [k, v] of Object.entries(ITEM_FIX)) if (name.includes(k)) out.push(v);
  }
  return out;
}

const [pid, ...rest] = process.argv.slice(2);
const apply = rest.includes('--apply');
if (!pid) {
  console.error('用法: node scripts/apply-project-specific-asset-rules.mjs <projectId> [--apply]');
  process.exit(1);
}
const db = getDb();
const assets = db.prepare('SELECT * FROM assets WHERE project_id=?').all(pid).filter((a) => VISUAL.has(a.category));
const plans = [];
const counts = { lin: 0, bowl: 0, threshold: 0, char: 0, prop: 0, itemFix: 0 };
for (const a of assets) {
  const name = String(a.name || '');
  const newAnchors = anchorsFor(a);
  if (!newAnchors.length) continue;
  if (name.includes('林家')) counts.lin++;
  if (name.includes('碗')) counts.bowl++;
  if (name.includes('门槛')) counts.threshold++;
  if (a.category === 'character') counts.char++;
  if (a.category === 'prop') counts.prop++;
  if (Object.keys(ITEM_FIX).some((k) => name.includes(k))) counts.itemFix++;
  let old = String(a.prompt || '');
  const fi = old.indexOf(FINAL);
  let body = fi >= 0 ? old.slice(0, fi) : old;
  const pi = body.indexOf(MARK);
  if (pi >= 0) body = body.slice(0, pi);
  body = body.replace(/\s+$/, '');
  const block = '\n\n' + MARK + '\n' + newAnchors.join('\n') + (fi >= 0 ? '\n\n' + FINAL + old.slice(fi + FINAL.length) : '');
  const next = body + block;
  const description = DESC_FIX[name] || a.description;
  plans.push([a.id, { prompt: next, description, prompt_locked: 1, prompt_used: '', image_path: '', status: 'pending', error: '' }]);
}
const mode = apply ? '已执行' : '[预览]';
console.log(`${mode} 专项修改 ${plans.length} 条 | 林家 ${counts.lin} | 碗 ${counts.bowl} | 门槛 ${counts.threshold} | 人物 ${counts.char} | 道具 ${counts.prop} | 具体错物 ${counts.itemFix}`);
if (!apply) {
  console.log('预览未写库。确认后加 --apply。');
} else {
  for (const [id, patch] of plans) Assets.update(id, patch);
  const after = db.prepare('SELECT category,prompt,prompt_locked,image_path,status FROM assets WHERE project_id=?').all(pid).filter((a) => VISUAL.has(a.category));
  console.log(JSON.stringify({ total: after.length, withBlock: after.filter((a) => String(a.prompt || '').includes(MARK)).length, locked: after.filter((a) => a.prompt_locked).length, imagesLeft: after.filter((a) => a.image_path).length, pending: after.filter((a) => a.status === 'pending').length }));
}
