// 从 MiniMax H3 Easy 二采模板生成 5 种视频模式 × 2 个执行端 = 10 份工作流 JSON。
// 生成期统一清理示例 prompt / 媒体占位 / 错误基准分辨率 / 固定倍率，并把
// latent 超分改成 target dimensions（VM 网格对齐），解码后加 ImageScale 精确落到目标尺寸。
// 运行期由 spec roles 注入 mode.width / mode.height / ImageScale.width / ImageScale.height。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WF_DIR = path.join(ROOT, 'workflows');

const SOURCES = {
  local: path.join(WF_DIR, 'MiniMax_H3_Easy_hybrid_r2v_Sigma_Latent_Upscale.json'),
  runninghub: path.join(WF_DIR, 'RunningHub', 'MiniMax_H3_Easy_hybrid_r2v_Sigma_Latent_Upscale_rh_api.json'),
};
const OUTPUT_DIR = {
  local: WF_DIR,
  runninghub: path.join(WF_DIR, 'RunningHub'),
};
// 5 种模式：mode 必须是 H3 Easy 节点合法值（image / reference / digital_human）；
// 首尾帧走 image + 两张图 + keyframe_role；数字人走 digital_human + 音频。
const MODES = [
  { id: 't2v', mode: 'image', keyframe: 'first', images: 0, audios: 0, name: '文生视频' },
  { id: 'i2v', mode: 'image', keyframe: 'first', images: 1, audios: 0, name: '图生视频' },
  { id: 'first_last', mode: 'image', keyframe: 'first', images: 2, audios: 0, name: '首尾帧' },
  { id: 'reference', mode: 'reference', keyframe: 'first', images: 1, audios: 1, name: '全能参考' },
  { id: 'digital_human', mode: 'digital_human', keyframe: 'first', images: 1, audios: 1, name: '数字人' },
];
const SCALE_NODE = '210';
const H3_NODE = '256';
const DECODE_NODE = '219';
const SCALE_OUT_NODE = '280'; // 新增 ImageScale；280-289 预留给二采精修节点
const LANE = { local: { after: '217' }, runninghub: { after: '220' } };

function loadJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function fail(msg) {
  throw new Error('[build-upscale-workflows] ' + msg);
}

function assert(wf, cond, msg) {
  if (!cond) fail(msg);
}

function build(backend, modeCfg) {
  const wf = loadJson(SOURCES[backend]);
  assert(wf, !!wf[SCALE_NODE], '缺少 latent 超分节点 ' + SCALE_NODE);
  assert(wf, !!wf[H3_NODE], '缺少 H3 Easy 节点 ' + H3_NODE);
  assert(wf, !!wf[DECODE_NODE], '缺少解码节点 ' + DECODE_NODE);
  const scaleNode = wf[SCALE_NODE];
  const h3 = wf[H3_NODE];

  // 1) latent 超分：固定走 target dimensions，宽高由运行期注入（对齐 32 的 latent 目标尺寸）
  delete scaleNode.inputs['mode.scale'];
  delete scaleNode.inputs['mode.megapixels'];
  scaleNode.inputs.mode = 'target dimensions';
  scaleNode.inputs['mode.width'] = 1920;
  scaleNode.inputs['mode.height'] = 1088;
  scaleNode._meta = { ...(scaleNode._meta || {}), title: 'MiniMax H3 3D Latent Upscale (Target)' };

  // 2) H3 节点：清理示例 prompt / 错误基准分辨率 / 固定宽高 / 媒体占位 / prompt optimizer 资源
  h3.inputs.mode = modeCfg.mode;
  h3.inputs.prompt = '';
  h3.inputs.resolution = '768P';
  h3.inputs.aspect_ratio = '16:9';
  h3.inputs.width = 1344;
  h3.inputs.height = 768;
  h3.inputs.seconds = 5;
  h3.inputs.keyframe_role = modeCfg.keyframe;
  delete h3.inputs.prompt_optimizer_resources;
  delete h3.inputs.prompt_optimizer_marker;
  delete h3.inputs.prompt_optimizer_prompt_connected;

  // media_N / media_type_N 全部删掉：运行期 bindMedia 会按 spec.media 重建，
  // 只保留模板里真实存在的 loader 节点供 reusePool 复用。
  for (const k of Object.keys(h3.inputs)) {
    if (/^media_\d+$/.test(k) || /^media_type_\d+$/.test(k)) delete h3.inputs[k];
  }

  // 3) 模式不需要的 loader 节点直接删掉，避免 ComfyUI 校验占位文件不存在：
  //    reusePool 固定 image=[269,270,271]、audio=[268]；本模式只用前 N 个。
  const keepImages = new Set(['269', '270', '271'].slice(0, modeCfg.images));
  const keepAudios = new Set(['268'].slice(0, modeCfg.audios));
  for (const id of ['268', '269', '270', '271']) {
    const keep = (wf[id]?.class_type === 'LoadAudio' && keepAudios.has(id))
      || (wf[id]?.class_type === 'LoadImage' && keepImages.has(id));
    if (!keep) delete wf[id];
    else {
      // 保留的 loader 也清空示例文件名：运行期 bindMedia 会写入真实文件，
      // 但留着示例名既是占位污染，也会在"没传参考"时误加载示例人物/场景。
      const field = wf[id].class_type === 'LoadAudio' ? 'audio' : 'image';
      wf[id].inputs[field] = '';
    }
  }

  // 4) 解码后插入 ImageScale：把原本 219 -> 下游 的边改为 219 -> ImageScale -> 下游。
  //    本地链路 219 -> 217 RAMCleanup -> 220；云端链路 219 -> 220。
  const after = LANE[backend].after;
  const nextNode = wf[after];
  assert(nextNode, '缺少下游节点 ' + after);
  const nextInputKey = backend === 'local' ? 'anything' : 'images';
  assert(Array.isArray(nextNode.inputs[nextInputKey]), '下游节点缺少输入 ' + nextInputKey);
  nextNode.inputs[nextInputKey] = [SCALE_OUT_NODE, 0];
  wf[SCALE_OUT_NODE] = {
    inputs: {
      image: [DECODE_NODE, 0],
      upscale_method: 'lanczos',
      width: 1920,
      height: 1080,
      crop: 'disabled',
    },
    class_type: 'ImageScale',
    _meta: { title: '最终尺寸精修 (ImageScale)' },
  };

  // 5) 保存节点前缀带模式，便于日志定位
  const save = wf['272'];
  if (save?.inputs?.filename_prefix) save.inputs.filename_prefix = 'video/MiniMaxH3_' + modeCfg.id + '_upscale';

  // 6) 结构自检：所有连线指向存在的节点；保存节点可达
  for (const [id, node] of Object.entries(wf)) {
    for (const [field, v] of Object.entries(node.inputs || {})) {
      if (Array.isArray(v) && typeof v[0] === 'string') {
        assert(wf[v[0]], `节点 ${id}.${field} 指向不存在的节点 ${v[0]}`);
      }
    }
  }
  assert(wf['272']?.class_type === 'SaveVideo', '保存节点 272 缺失');
  assert(wf[SCALE_OUT_NODE].class_type === 'ImageScale', 'ImageScale 节点缺失');

  const outputName = backend === 'local'
    ? `minimax_h3_${modeCfg.id}_upscale.json`
    : `minimax_h3_${modeCfg.id}_upscale_rh_api.json`;
  const outPath = path.join(OUTPUT_DIR[backend], outputName);
  fs.writeFileSync(outPath, JSON.stringify(wf, null, 2) + '\n');
  return outPath;
}

const written = [];
for (const backend of ['local', 'runninghub']) {
  for (const modeCfg of MODES) written.push(build(backend, modeCfg));
}
console.log('[build-upscale-workflows] 已生成 ' + written.length + ' 份工作流：');
for (const p of written) console.log('  - ' + path.relative(ROOT, p));
