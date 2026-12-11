import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Assets, withWriteContext } from '../lib/core/index.js';

const PROJECT = '1b951fb2-062e-4d82-856e-bc20ecacd670';
const APPLY = process.argv.includes('--apply');

// 宋代身份 + 可听说话习惯锚点（直接采用用户示范风格），按资产 id 精确匹配。
const ANCHORS = [
  ['5535b7f1-7528-433e-9050-26ade5144699', '大夫', '宋代乡村老郎中，语速慢条斯理、咬字带旧派乡医的沉稳腔，尾音略拖、温和里透着见多识广的疲惫。'],
  ['5480f302-31dc-46f2-90bc-31be29b4c5bb', '大户门房', '宋代大户门房，平时语速慵懒、尾音下坠，一见生人或主子便语速骤快、咬字碎急，口气世故圆滑。'],
  ['45d24ef5-b19f-4c69-9dba-132349dd665e', '婆娘', '宋代乡下村妇，语速偏快、字句挤在一处，句尾先挑后拖打个弯，透着家长里短的热络。'],
  ['bf1cadd7-4dfa-4405-b3b9-60a9e6eae3cd', '媒婆', '宋代乡间媒婆，语速极快、连珠炮似的，句尾往上挑着拖、黏糊糊地撒娇带俏。'],
  ['06b51177-84ac-4f5c-8652-6163194596dd', '客人', '宋代走街串巷的货郎，语速偏快、句子短碎，尾音像半截吆喝收不住，自来熟的爽利。'],
  ['c6cd2214-a6df-4e41-be58-d528edad355b', '家丁', '宋代大户家丁、市井打手，语速快而冲、开口抢话头，尾音往上挑着拖、阴阳怪气。'],
  ['4703e1d8-d316-4245-aea0-3964c8b4506e', '小伙计', '宋代铺子里的小伙计，语速极快、句子短促利落，句尾带讨好的上扬，机灵殷勤。'],
  ['216e77a9-a5c4-4a2c-8b2e-14f8cacebb10', '府衙厨子', '宋代府衙厨子，语速慢而拖沓、字句往外拖，句尾往下砸又懒懒上挑，暖厚油滑带官厨傲气。'],
  ['907604ba-b49b-4fa6-ae97-8c10bd20768b', '府衙师爷', '宋代县衙书吏师爷，吐字极清楚、四平八稳，句尾轻顿再拖半拍收住，精明客气。'],
  ['a672d47a-cb3d-40be-996a-979c9313f76a', '府衙门房', '宋代府衙门房，语速中等偏快、断句分明，句尾带短促鼻音，公事公办的严厉里透着油滑。'],
  ['acf78cad-df63-467f-b8bb-6a23a105d7c4', '收粮掌柜', '宋代集镇粮栈掌柜，语速偏快、字头有劲，尾音往上挑，热络实在里藏着精明。'],
  ['29c82e56-0d80-43cc-9fb1-ea49c727fdfb', '李大丫', '宋代乡野少女，嗓门亮、说话直来直去，尾音上扬、笑声爽脆，带憨直的自信。'],
  ['20cd05c2-9c3e-4e0c-99be-979e9d91c6e4', '李念诗', '宋代乡野幼女，语速偏快、句子很短，句尾往上扬、末字拖软软鼻音，满是期待。'],
  ['b5dad434-a226-4092-97b5-3157e640ddb3', '村长', '宋代村中里正、乡野老汉，语速偏慢、一顿一顿，句尾往下砸、尾音拖得又重又长，爱摆长辈架子。'],
  ['6fefd44b-0092-4d58-ad08-c46736a194f9', '林秀才', '宋代落魄秀才、乡间私塾老先生，语速舒缓、咬字偏旧派读书人腔、尾音略拖、平和带一点迂腐。'],
  ['813587b4-2b4a-474a-9257-73d183f166e2', '林诗音', '宋代书香门第的闺秀，语速轻缓从容、开口前先顿一顿，尾音收得干净利落，克制疏离里压着倔劲。'],
  ['07cff906-9e14-4cb7-97ad-fe8079ac8904', '王员外', '宋代乡绅员外，语速偏慢、故意拿腔拿调，句尾上扬再自得一收，客气里藏着算计。'],
  ['ba6ee9cd-c120-4c4d-82c4-e467055a903e', '短工甲', '宋代乡下雇农短工，语速偏快、句子短促，句尾重重砸下，憨直而倔。'],
  ['69e19c0f-de0f-4f8c-bd6f-5aba29fb480b', '石头', '宋代乡间少年，语速偏快、气息微喘，句尾往上挑，机灵热心里透着憨实的得意。'],
  ['e2de91ca-cf73-48af-a662-72ae924c41df', '稳婆', '宋代接生稳婆，语速快、一句赶一句，句尾往上挑像在催人，爽利急躁。'],
  ['aa6ae33b-1120-4a83-b8e8-eebfa7f4203b', '粮行掌柜', '宋代粮行东家，语速偏快、句头利索，句尾拖长上扬，带三分笑三分盘算。'],
  ['11da239e-6bc0-4c59-8339-1fbfa82f5580', '街坊大娘', '宋代县城街坊大娘，语速偏快、字头干脆字腹拖松，句尾上扬拖长带笑，咋呼热心。'],
  ['8520f4dc-433d-4b76-8ea8-6455f54d55dc', '衙役头目', '宋代县衙衙役头目，语速偏快、句子短促外砸，尾字上扬拖半拍却发飘，外强中干。'],
  ['0a12df31-5fc5-4a68-9268-bafb9c564b8b', '赵癞子', '宋代乡间泼皮无赖，语速忽快忽慢，耍赖时句尾拖得老长往上滑，嬉皮笑脸、油滑市井。'],
  ['79d49511-31d6-461b-84a5-fb0d222a9939', '赵癞子娘', '宋代乡野老妇，语速极快、字音紧凑像倒豆子，句尾往下垂拖，心虚愧疚、情绪切换极快。'],
  ['1721d0f0-5e71-4d35-b07e-4da36bfed7fd', '车把式甲', '宋代赶车人，语速偏快、碎碎叨叨，尾音往下溜，提心吊胆、爱抱怨又不敢真顶撞。'],
  ['1aa3efd7-7afd-413d-82db-6ccfff1ccf4b', '钱六', '宋代粮行伙计，语速偏慢拖沓、字间黏着尾音，句尾先滑后挑留个钩子，表面客气里藏着讥讽。'],
  ['ad93aace-0da5-45da-92d4-8c6ecc54c9dc', '钱老板', '宋代县城粮行东家，语速不紧不慢、摆足架子，句尾拖长上扬，笑面迎客里暗暗掂量。'],
  ['2beb217a-69a5-4813-a824-990d97bd0bca', '鲁师傅', '宋代县城木匠师傅，语速偏慢、一句一顿，句尾微微下压收得干，精明又倔、透着老手艺人的底气。'],
];

function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join('data', 'backups', 'song-voice-' + stamp);
  fs.mkdirSync(dir, { recursive: true });
  const bdb = new DatabaseSync('data/ic.db');
  const target = path.join(dir, 'ic.db').replace(/'/g, "''");
  bdb.exec(`VACUUM INTO '${target}'`);
  bdb.close();
  return dir;
}

const db = new DatabaseSync('data/ic.db', { readOnly: true });
const rows = db.prepare("SELECT id,name,voice_desc FROM assets WHERE project_id=? AND category='character'").all(PROJECT);
db.close();
const byId = new Map(rows.map((r) => [r.id, r]));

let changed = 0, skipped = 0, missing = 0;
const lines = [];

if (APPLY) lines.push('BACKUP ' + backup());

for (const [id, name, anchor] of ANCHORS) {
  const row = byId.get(id);
  if (!row) { lines.push('MISSING ' + name + ' ' + id); missing++; continue; }
  if (String(row.voice_desc || '').startsWith(anchor)) { lines.push('SKIP ' + name + ' (已注入)'); skipped++; continue; }
  const next = anchor + String(row.voice_desc || '');
  if (APPLY) withWriteContext('migrate-song-voice-desc', () => Assets.update(id, { voice_desc: next }));
  lines.push((APPLY ? 'APPLIED ' : 'DRY ') + name + ' | ' + anchor);
  changed++;
}

// 校验
const chk = new DatabaseSync('data/ic.db', { readOnly: true });
const after = chk.prepare("SELECT id,name,voice_desc FROM assets WHERE project_id=? AND category='character'").all(PROJECT);
chk.close();
const noEra = after.filter((r) => !String(r.voice_desc || '').includes('宋代')).map((r) => r.name);
const dupEra = after.filter((r) => (String(r.voice_desc || '').match(/宋代/g) || []).length > 1 && ANCHORS.some((a) => a[0] === r.id && String(r.voice_desc || '').startsWith(a[2]))).map((r) => r.name);

console.log(lines.join('\n'));
console.log('---');
console.log((APPLY ? 'APPLY' : 'DRY-RUN') + ' changed=' + changed + ' skipped=' + skipped + ' missing=' + missing);
console.log('total chars in project=' + rows.length);
console.log('残留无朝代感=' + noEra.length + (noEra.length ? ' [' + noEra.join(',') + ']' : ''));
console.log('重复注入=' + dupEra.length + (dupEra.length ? ' [' + dupEra.join(',') + ']' : ''));
