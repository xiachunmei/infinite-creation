// SwotAtmk/infinite-creation · 开源地址 https://github.com/SwotAtmk/infinite-creation
import { NextResponse } from 'next/server';
import { loadConfig, saveConfig, HW_PRESETS, HW_UPSCALE_PRESETS, hardwareMode } from '@/lib/core/index.js';

export const dynamic = 'force-dynamic';

const PUBLIC_MODE = process.env.IC_PUBLIC === '1';

// 恢复默认工作流：把指定 kind（或全部）的 config.workflows[kind] 重置为当前硬件模式预设。
// body.layer='upscale' 时改的是二采层；未指定则只重置普通层（与旧行为一致）。
export async function POST(req) {
  if (PUBLIC_MODE) return NextResponse.json({ error: '公开模式下不允许修改配置' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const cfg = loadConfig();
  const isUpscale = body?.layer === 'upscale';
  const preset = isUpscale
    ? (cfg?.comfyui?.provider === 'runninghub' ? { ...HW_UPSCALE_PRESETS.nvidia, ...HW_UPSCALE_PRESETS[hardwareMode(cfg)] } : (HW_UPSCALE_PRESETS[hardwareMode(cfg)] || {}))
    : (HW_PRESETS[hardwareMode(cfg)] || {});
  const targets = body?.kind ? [body.kind] : Object.keys(preset);
  const key = isUpscale ? 'workflowsUpscale' : 'workflows';
  const layer = { ...(cfg[key] || {}) };
  for (const k of targets) {
    if (preset[k] !== undefined) layer[k] = preset[k];
  }
  const saved = saveConfig({ ...cfg, [key]: layer });
  return NextResponse.json({ ok: true, [key]: saved[key], workflows: saved.workflows, workflowsUpscale: saved.workflowsUpscale, kind: body?.kind || null, layer: isUpscale ? 'upscale' : 'normal' });
}
