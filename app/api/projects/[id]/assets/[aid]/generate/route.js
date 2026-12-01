// SwotAtmk/infinite-creation · 开源地址 https://github.com/SwotAtmk/infinite-creation
import { NextResponse } from 'next/server';
import {
  Assets, Projects, Queue, loadConfig, logger, withWriteContext,
  buildAssetPromptCacheKey, getCachedAssetPrompt, optimizeAssetImagePrompt, buildAssetPromptCache,
} from '@/lib/core/index.js';
import { startAssetImageJob } from '@/lib/agent/index.js';
import { broadcast } from '@/lib/ws.js';
import { RATIO_LIST, IMAGE_RESOLUTIONS } from '@/lib/shared/index.js';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  const { id, aid } = await params;
  const body = await req.json().catch(() => ({}));
  const a = Assets.get(aid);
  if (!a || a.project_id !== id) return NextResponse.json({ error: '资产不存在' }, { status: 404 });
  // 同一素材已有排队/执行中的渲染（可能来自流水线）：直接拒绝，避免重复渲染与重复扣费
  const active = Queue.activeByDedupe('asset:' + aid);
  if (active) {
    return NextResponse.json(
      { error: '该素材已有渲染任务在排队或执行中', code: 'ALREADY_RENDERING', jobId: active.jobId, queueId: active.id },
      { status: 409 },
    );
  }
  const mode = body?.mode === 'i2i' ? 'i2i' : 't2i';
  // 用户显式传 prompt 或素材已保存 prompt → 原样使用，不让 AI 改写覆盖（保护 prompt_locked 语义）。
  const explicitPrompt = body?.prompt != null ? String(body.prompt) : '';
  const savedPrompt = String(a.prompt || '');
  let prompt = explicitPrompt || savedPrompt;
  let optimized = false;
  let promptRewrite = null;

  // 只有「既没有显式 prompt 也没有素材 prompt」时才做 AI 扩写，且必须在渲染 job 之前。
  if (!prompt) {
    const project = Projects.get(id);
    const cfg = loadConfig();
    const cacheKey = buildAssetPromptCacheKey({ asset: a, project });
    const cached = getCachedAssetPrompt(a, cacheKey);
    if (cached) {
      prompt = cached.prompt;
      promptRewrite = a.params?.prompt_rewrite || null;
      optimized = true;
    } else if (cfg?.llm?.baseUrl && String(a.description || a.name || '').trim()) {
      try {
        const r = await optimizeAssetImagePrompt({ llm: cfg.llm, asset: a, project });
        prompt = r.prompt;
        promptRewrite = buildAssetPromptCache({ asset: a, project, cacheKey, prompt: r.prompt, negative_prompt: r.negative_prompt });
        optimized = true;
      } catch (e) {
        // 改写失败回退原流程：不阻断出图，只记日志
        logger.warn('素材提示词 AI 优化失败，回退原始描述', { assetId: aid, error: e?.message || String(e) });
      }
    }
  }
  const reference_image_path = body?.reference_image_path ? String(body.reference_image_path) : '';
  const ratio = body?.ratio ? String(body.ratio) : '';
  const resolution = body?.resolution ? String(body.resolution) : '';
  if (ratio && !RATIO_LIST.includes(ratio)) {
    return NextResponse.json({ error: 'ratio 只能是 ' + RATIO_LIST.join('/') + '（当前：' + ratio + '）' }, { status: 400 });
  }
  if (resolution && !IMAGE_RESOLUTIONS.includes(resolution)) {
    return NextResponse.json({ error: 'resolution 只能是 ' + IMAGE_RESOLUTIONS.join('/') + '（当前：' + resolution + '）' }, { status: 400 });
  }
  // 记录本次生成参数（供「重试」复用）并置为生成中。
  // params 必须合并：直接替换会冲掉 prompt_rewrite 等其它字段。
  // 用户显式/已有 prompt 时清理旧改写缓存，避免 hGenerateAssetImage 误用旧的 negative_prompt。
  withWriteContext('POST /api/projects/:id/assets/:aid/generate', () => {
    const params = { ...(a.params || {}), mode, prompt, reference_image_path, ratio, resolution };
    if (promptRewrite) params.prompt_rewrite = promptRewrite;
    else if (explicitPrompt || savedPrompt) delete params.prompt_rewrite;
    Assets.update(aid, { params, status: 'generating' });
  });
  // 去重检查通过后入全局队列，逐个执行
  const job = startAssetImageJob({ projectId: id, assetId: aid, mode, prompt, referenceImagePath: reference_image_path, ratio, resolution, onProgress: (p) => broadcast(p) });
  return NextResponse.json({ ...job, optimized });
}
